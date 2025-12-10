/**
 * Order Allocation Service
 * Story 5.2: Inventory Allocation to Orders
 *
 * Handles strap allocation, de-allocation, and eligibility matching
 */

import { PrismaClient, Prisma, OrderStatus } from '@prisma/client';
import {
  Order,
  OrderItem,
  AvailableStrap,
  AllocationHistoryEntry,
  AllocationResult,
  AllocationStrategy,
} from '@shared/types';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

export class OrderAllocationService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Normalize order item with default values for optional fields
   * Handles backward compatibility for existing orders
   */
  private normalizeOrderItem(item: Partial<OrderItem>): OrderItem {
    return {
      productType: item.productType!,
      specifications: item.specifications ?? {},
      quantity: item.quantity!,
      allocatedQuantity: item.allocatedQuantity ?? 0,
      workflowVersionMode: item.workflowVersionMode ?? 'inherit',
      workflowVersionRequired: item.workflowVersionRequired ?? null,
    };
  }

  /**
   * Get required workflow version for allocation eligibility
   * Priority: 1. "any" = no constraint, 2. "specific" = line item value, 3. "inherit" = order default
   */
  private getRequiredWorkflowVersion(
    orderWorkflowVersionDefault: string | null,
    lineItem: OrderItem
  ): string | null {
    // Priority 1: Line item explicitly says "any version"
    if (lineItem.workflowVersionMode === 'any') {
      return null; // No constraint
    }

    // Priority 2: Line item specifies a specific version
    if (lineItem.workflowVersionMode === 'specific') {
      return lineItem.workflowVersionRequired;
    }

    // Priority 3: Inherit from order default (may be null)
    return orderWorkflowVersionDefault;
  }

  /**
   * Get available straps matching order item requirements (AC #1)
   */
  async getAvailableStraps(
    orderId: string,
    orderItemIndex: number,
    options: {
      sortBy?: 'completedAt' | 'priority';
      sortOrder?: 'asc' | 'desc';
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<{ straps: AvailableStrap[]; total: number }> {
    const { sortBy = 'completedAt', sortOrder = 'asc', limit = 100, offset = 0 } = options;

    // Fetch order
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }

    // Get order item
    const items = order.items as unknown as Partial<OrderItem>[];
    if (orderItemIndex < 0 || orderItemIndex >= items.length) {
      throw new AppError('Invalid order item index', 400, 'INVALID_ORDER_ITEM_INDEX');
    }

    const lineItem = this.normalizeOrderItem(items[orderItemIndex]);

    // Determine workflow version constraint
    const requiredWorkflowVersion = this.getRequiredWorkflowVersion(
      order.workflowVersionDefault,
      lineItem
    );

    // Build where clause for eligible straps
    // Story 6.6.2: JSON path filter not supported by SQLite, filter productLine after query
    const whereClause: Prisma.StrapWhereInput = {
      status: 'Complete',
      orderId: null, // Not already allocated
      // Story 5.7: Filter via finishedStrap relation to exclude signed-out and quarantined straps
      finishedStrap: {
        isAvailableForOrders: true,
        isSignedOut: false,
        quarantineReason: null,
      },
    };

    // Size match (if specified in specifications)
    if (lineItem.specifications?.size) {
      whereClause.size = lineItem.specifications.size;
    }

    // Workflow version constraint (if applicable)
    if (requiredWorkflowVersion) {
      whereClause.workflowId = requiredWorkflowVersion;
    }

    // Build orderBy clause
    let orderByClause: Prisma.StrapOrderByWithRelationInput;
    if (sortBy === 'priority') {
      orderByClause = { priority: sortOrder };
    } else {
      orderByClause = { completedAt: sortOrder };
    }

    // Execute query and filter by productLine in JavaScript (SQLite compatibility)
    const allStraps = await this.prisma.strap.findMany({
      where: whereClause,
      orderBy: orderByClause,
      include: {
        pcb: {
          select: { serialNumber: true },
        },
      },
    });

    // Filter by productLine (JSON path filter not supported by SQLite)
    const filteredStraps = allStraps.filter((strap) => {
      const workflowSnapshot = strap.workflowSnapshot as { productLine?: string };
      return workflowSnapshot?.productLine === lineItem.productType;
    });

    // Apply pagination after filtering
    const total = filteredStraps.length;
    const straps = filteredStraps.slice(offset, offset + limit);

    // Map to AvailableStrap type
    const availableStraps: AvailableStrap[] = straps.map((strap) => {
      const workflowSnapshot = strap.workflowSnapshot as { productLine: string };
      return {
        uid: strap.uid,
        size: strap.size,
        productLine: workflowSnapshot.productLine,
        workflowId: strap.workflowId,
        workflowVersion: strap.workflowVersion,
        completedAt: strap.completedAt!,
        priority: strap.priority as 'Low' | 'Normal' | 'High' | 'Urgent',
        pcbSerialNumber: strap.pcb?.serialNumber ?? null,
      };
    });

    logger.info('Retrieved available straps for allocation', {
      orderId,
      orderItemIndex,
      productType: lineItem.productType,
      size: lineItem.specifications?.size,
      requiredWorkflowVersion,
      total,
      returned: availableStraps.length,
    });

    return { straps: availableStraps, total };
  }

  /**
   * Allocate straps to an order (AC #1, #2, #3, #4)
   * Uses row-level locking to prevent double-booking
   */
  async allocateStraps(
    orderId: string,
    strapUids: string[],
    orderItemIndex: number,
    userId: string,
    userName: string
  ): Promise<AllocationResult> {
    const failedUids: string[] = [];
    let allocatedCount = 0;

    const result = await this.prisma.$transaction(async (tx) => {
      // Fetch order
      const order = await tx.order.findUnique({
        where: { id: orderId },
      });

      if (!order) {
        throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
      }

      // Validate order status - cannot allocate to shipped/delivered/cancelled orders
      if (['Shipped', 'Delivered', 'Cancelled'].includes(order.status)) {
        throw new AppError(
          `Cannot allocate straps to order with status ${order.status}`,
          400,
          'INVALID_ORDER_STATUS'
        );
      }

      // Get order item
      const items = (order.items as unknown as Partial<OrderItem>[]).map(this.normalizeOrderItem);
      if (orderItemIndex < 0 || orderItemIndex >= items.length) {
        throw new AppError('Invalid order item index', 400, 'INVALID_ORDER_ITEM_INDEX');
      }

      const lineItem = items[orderItemIndex];
      const requiredWorkflowVersion = this.getRequiredWorkflowVersion(
        order.workflowVersionDefault,
        lineItem
      );

      // Lock straps for update to prevent double-booking (AC #4)
      // Story 6.6.2: Updated for SQLite compatibility (no FOR UPDATE or ANY())
      // SQLite uses database-level locking within transactions
      const lockedStraps = await tx.strap.findMany({
        where: { uid: { in: strapUids } },
        select: {
          uid: true,
          status: true,
          orderId: true,
          size: true,
          workflowId: true,
          workflowSnapshot: true,
        },
      });

      // Validate each strap
      const validUids: string[] = [];
      for (const strapUid of strapUids) {
        const strap = lockedStraps.find((s) => s.uid === strapUid);

        if (!strap) {
          logger.warn('Strap not found for allocation', { strapUid, orderId });
          failedUids.push(strapUid);
          continue;
        }

        // Check status is Complete
        if (strap.status !== 'Complete') {
          logger.warn('Strap not Complete for allocation', { strapUid, status: strap.status });
          failedUids.push(strapUid);
          continue;
        }

        // Check not already allocated
        if (strap.orderId !== null) {
          logger.warn('Strap already allocated', { strapUid, existingOrderId: strap.orderId });
          failedUids.push(strapUid);
          continue;
        }

        // Check type match
        const workflowSnapshot = strap.workflowSnapshot as { productLine: string };
        if (workflowSnapshot.productLine !== lineItem.productType) {
          logger.warn('Strap product type mismatch', {
            strapUid,
            strapType: workflowSnapshot.productLine,
            requiredType: lineItem.productType,
          });
          failedUids.push(strapUid);
          continue;
        }

        // Check size match (if specified)
        if (lineItem.specifications?.size && strap.size !== lineItem.specifications.size) {
          logger.warn('Strap size mismatch', {
            strapUid,
            strapSize: strap.size,
            requiredSize: lineItem.specifications.size,
          });
          failedUids.push(strapUid);
          continue;
        }

        // Check workflow version (if required)
        if (requiredWorkflowVersion && strap.workflowId !== requiredWorkflowVersion) {
          logger.warn('Strap workflow version mismatch', {
            strapUid,
            strapWorkflowId: strap.workflowId,
            requiredWorkflowId: requiredWorkflowVersion,
          });
          failedUids.push(strapUid);
          continue;
        }

        validUids.push(strapUid);
      }

      // Allocate valid straps
      if (validUids.length > 0) {
        // Update straps with orderId and set isAllocated flag
        await tx.strap.updateMany({
          where: { uid: { in: validUids } },
          data: { orderId: orderId, isAllocated: true },
        });

        // Update order's allocatedStraps array
        // Story 6.6.2: allocatedStraps is Json type for SQLite compatibility
        const currentAllocated = (order.allocatedStraps as string[] | null) || [];
        const updatedAllocatedStraps = [...currentAllocated, ...validUids];

        // Update order item's allocatedQuantity
        items[orderItemIndex].allocatedQuantity += validUids.length;

        // Create allocation history entries
        const changeHistory = Array.isArray(order.changeHistory) ? order.changeHistory : [];
        const now = new Date();
        const newEntries: AllocationHistoryEntry[] = validUids.map((uid) => ({
          id: `alloc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          timestamp: now,
          action: 'allocate' as const,
          strapUid: uid,
          orderItemIndex,
          performedBy: userId,
          performedByName: userName,
        }));

        // Determine new order status
        const newStatus = this.determineOrderStatus(items, updatedAllocatedStraps.length, order.status);

        // Update order
        await tx.order.update({
          where: { id: orderId },
          data: {
            allocatedStraps: updatedAllocatedStraps,
            items: items as any,
            changeHistory: [...changeHistory, ...newEntries] as any,
            status: newStatus,
            updatedBy: userId,
          },
        });

        allocatedCount = validUids.length;
      }

      // Fetch updated order
      const updatedOrder = await tx.order.findUnique({
        where: { id: orderId },
      });

      logger.info('Straps allocated to order', {
        orderId,
        orderItemIndex,
        requested: strapUids.length,
        allocated: allocatedCount,
        failed: failedUids.length,
      });

      return updatedOrder!;
    });

    return {
      success: allocatedCount > 0,
      allocatedCount,
      failedUids,
      order: this.mapOrderToType(result),
    };
  }

  /**
   * De-allocate straps from an order (AC #5, #6)
   */
  async deallocateStraps(
    orderId: string,
    strapUids: string[],
    reason: string,
    userId: string,
    userName: string
  ): Promise<AllocationResult> {
    const failedUids: string[] = [];
    let deallocatedCount = 0;

    const result = await this.prisma.$transaction(async (tx) => {
      // Fetch order
      const order = await tx.order.findUnique({
        where: { id: orderId },
      });

      if (!order) {
        throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
      }

      // Validate order status - cannot de-allocate from shipped/delivered orders
      if (['Shipped', 'Delivered'].includes(order.status)) {
        throw new AppError(
          `Cannot de-allocate straps from order with status ${order.status}`,
          400,
          'INVALID_ORDER_STATUS'
        );
      }

      const items = (order.items as unknown as Partial<OrderItem>[]).map(this.normalizeOrderItem);

      // Story 6.6.2: allocatedStraps is Json type for SQLite compatibility
      const currentAllocated = (order.allocatedStraps as string[] | null) || [];

      // Validate each strap is allocated to this order
      const validUids: string[] = [];
      for (const strapUid of strapUids) {
        if (!currentAllocated.includes(strapUid)) {
          logger.warn('Strap not allocated to this order', { strapUid, orderId });
          failedUids.push(strapUid);
          continue;
        }
        validUids.push(strapUid);
      }

      // De-allocate valid straps
      if (validUids.length > 0) {
        // Get straps to find their order item indices (via workflowSnapshot.productLine)
        const straps = await tx.strap.findMany({
          where: { uid: { in: validUids } },
          select: { uid: true, workflowSnapshot: true, size: true },
        });

        // Update straps to remove orderId and clear isAllocated flag
        await tx.strap.updateMany({
          where: { uid: { in: validUids } },
          data: { orderId: null, isAllocated: false },
        });

        // Update order's allocatedStraps array
        const updatedAllocatedStraps = currentAllocated.filter(
          (uid: string) => !validUids.includes(uid)
        );

        // Update order items' allocatedQuantity
        // Need to match straps back to their order items by productType
        for (const strap of straps) {
          const workflowSnapshot = strap.workflowSnapshot as { productLine: string };
          const itemIndex = items.findIndex((item) => {
            const typeMatch = item.productType === workflowSnapshot.productLine;
            const sizeMatch = !item.specifications?.size || item.specifications.size === strap.size;
            return typeMatch && sizeMatch && item.allocatedQuantity > 0;
          });

          if (itemIndex >= 0) {
            items[itemIndex].allocatedQuantity = Math.max(0, items[itemIndex].allocatedQuantity - 1);
          }
        }

        // Create de-allocation history entries
        const changeHistory = Array.isArray(order.changeHistory) ? order.changeHistory : [];
        const now = new Date();
        const newEntries: AllocationHistoryEntry[] = validUids.map((uid) => {
          const strap = straps.find((s) => s.uid === uid);
          const workflowSnapshot = strap?.workflowSnapshot as { productLine: string } | undefined;
          const itemIndex = items.findIndex((item) => item.productType === workflowSnapshot?.productLine);

          return {
            id: `dealloc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            timestamp: now,
            action: 'deallocate' as const,
            strapUid: uid,
            orderItemIndex: itemIndex >= 0 ? itemIndex : 0,
            performedBy: userId,
            performedByName: userName,
            reason,
          };
        });

        // Determine new order status
        const newStatus = this.determineOrderStatus(items, updatedAllocatedStraps.length, order.status);

        // Update order
        await tx.order.update({
          where: { id: orderId },
          data: {
            allocatedStraps: updatedAllocatedStraps,
            items: items as any,
            changeHistory: [...changeHistory, ...newEntries] as any,
            status: newStatus,
            updatedBy: userId,
          },
        });

        deallocatedCount = validUids.length;
      }

      // Fetch updated order
      const updatedOrder = await tx.order.findUnique({
        where: { id: orderId },
      });

      logger.info('Straps de-allocated from order', {
        orderId,
        reason,
        requested: strapUids.length,
        deallocated: deallocatedCount,
        failed: failedUids.length,
      });

      return updatedOrder!;
    });

    return {
      success: deallocatedCount > 0,
      allocatedCount: deallocatedCount,
      failedUids,
      order: this.mapOrderToType(result),
    };
  }

  /**
   * Auto-allocate straps to an order using FIFO or priority strategy (AC #2)
   */
  async autoAllocate(
    orderId: string,
    strategy: AllocationStrategy,
    userId: string,
    userName: string,
    orderItemIndex?: number
  ): Promise<AllocationResult> {
    // Fetch order
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }

    const items = (order.items as unknown as Partial<OrderItem>[]).map(this.normalizeOrderItem);

    // Determine which items to allocate
    const itemIndicesToProcess = orderItemIndex !== undefined
      ? [orderItemIndex]
      : items.map((_, idx) => idx);

    let totalAllocated = 0;
    const allFailedUids: string[] = [];

    // Process each order item
    for (const idx of itemIndicesToProcess) {
      if (idx < 0 || idx >= items.length) {
        continue;
      }

      const item = items[idx];
      const needed = item.quantity - item.allocatedQuantity;

      if (needed <= 0) {
        continue; // Already fully allocated
      }

      // Get available straps for this item
      const { straps } = await this.getAvailableStraps(orderId, idx, {
        sortBy: strategy === 'fifo' ? 'completedAt' : 'priority',
        sortOrder: strategy === 'fifo' ? 'asc' : 'desc',
        limit: needed,
      });

      if (straps.length === 0) {
        continue; // No available straps
      }

      // Allocate found straps
      const uidsToAllocate = straps.map((s) => s.uid);
      const result = await this.allocateStraps(orderId, uidsToAllocate, idx, userId, userName);

      totalAllocated += result.allocatedCount;
      allFailedUids.push(...result.failedUids);
    }

    // Fetch final order state
    const finalOrder = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    logger.info('Auto-allocation completed', {
      orderId,
      strategy,
      totalAllocated,
      failedCount: allFailedUids.length,
    });

    return {
      success: totalAllocated > 0,
      allocatedCount: totalAllocated,
      failedUids: allFailedUids,
      order: this.mapOrderToType(finalOrder!),
    };
  }

  /**
   * Get allocation history for an order (AC #6)
   */
  async getAllocationHistory(orderId: string): Promise<AllocationHistoryEntry[]> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
    }

    // Extract allocation/deallocation entries from changeHistory
    const changeHistory = Array.isArray(order.changeHistory) ? order.changeHistory : [];

    const allocationEntries = changeHistory.filter(
      (entry: any) => entry.action === 'allocate' || entry.action === 'deallocate'
    ) as unknown as AllocationHistoryEntry[];

    // Sort by timestamp descending (newest first)
    return allocationEntries.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }

  /**
   * Determine order status based on allocation state
   */
  private determineOrderStatus(
    items: OrderItem[],
    totalAllocated: number,
    currentStatus: OrderStatus
  ): OrderStatus {
    const totalRequested = items.reduce((sum, item) => sum + item.quantity, 0);

    // If cancelled, stay cancelled
    if (currentStatus === OrderStatus.Cancelled) {
      return OrderStatus.Cancelled;
    }

    // If shipped/delivered, stay that way
    if (currentStatus === OrderStatus.Shipped || currentStatus === OrderStatus.Delivered) {
      return currentStatus;
    }

    // Fully allocated
    if (totalAllocated >= totalRequested) {
      return OrderStatus.ReadyToShip;
    }

    // Partially allocated
    if (totalAllocated > 0) {
      return OrderStatus.PartiallyAllocated;
    }

    // No allocations - back to Draft or Confirmed
    if (currentStatus === OrderStatus.Draft) {
      return OrderStatus.Draft;
    }

    return OrderStatus.Confirmed;
  }

  /**
   * Map Prisma Order to shared Order type
   */
  private mapOrderToType(order: any): Order {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      customer: order.customer as any,
      items: (order.items as any[]).map(this.normalizeOrderItem),
      allocatedStraps: order.allocatedStraps,
      status: order.status as any,
      requestedDelivery: order.requestedDelivery,
      shippingInfo: order.shippingInfo as any,
      changeHistory: order.changeHistory as any,
      notes: order.notes,
      workflowVersionDefault: order.workflowVersionDefault,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      createdBy: order.createdBy,
      updatedBy: order.updatedBy,
    };
  }
}
