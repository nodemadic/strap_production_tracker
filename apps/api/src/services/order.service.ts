/**
 * Order Service
 * Story 5.1: Order Entry and Management
 *
 * Business logic for order management and inventory availability checks
 */

import { PrismaClient, Order, OrderStatus, StrapStatus } from '@prisma/client';
import {
  OrderItem,
  InventoryAvailability,
  ChangeHistoryEntry,
  Customer,
  ShippingInfo,
  UnmetOrderDemand,
  DemandByWorkflow
} from '@shared/types';
import { AppError } from '../utils/errors';

export class OrderService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Check inventory availability for order items
   * AC #3: Inventory availability check during order entry
   *
   * Note: SQLite doesn't support Prisma's JSON path filtering, so we fetch
   * and filter in application code.
   */
  async checkOrderInventoryAvailability(items: OrderItem[]): Promise<InventoryAvailability> {
    const missingItems: InventoryAvailability['missingItems'] = [];
    let allAvailable = true;

    for (const item of items) {
      // Build where clause for filtering by specifications
      const strapWhere: Record<string, unknown> = {
        orderId: null, // Only count unallocated straps
        scrappedAt: null, // Not scrapped
        completedAt: { not: null }, // Must be completed
      };

      // Filter by size if specified
      if (item.specifications?.size) {
        strapWhere.size = item.specifications.size;
      }

      // Fetch finished straps and filter by productLine in application code
      // (SQLite doesn't support Prisma's JSON path filtering)
      const finishedStraps = await this.prisma.finishedStrap.findMany({
        where: {
          isAvailableForOrders: true, // Only count available straps
          strap: strapWhere,
        },
        include: {
          strap: {
            select: {
              workflowSnapshot: true,
            },
          },
        },
      });

      // Filter by productLine in application code
      const matchingStraps = finishedStraps.filter((fs) => {
        const snapshot = fs.strap.workflowSnapshot as Record<string, unknown> | null;
        return snapshot && snapshot.productLine === item.productType;
      });

      const available = matchingStraps.length;
      const requested = item.quantity;

      if (available < requested) {
        allAvailable = false;
        missingItems.push({
          productType: item.productType,
          requested,
          available,
          shortfall: requested - available,
        });
      }
    }

    return {
      available: allAvailable,
      missingItems,
    };
  }

  /**
   * Generate unique order number
   * Format: ORD-{YYYY}-{###}
   * Similar to strap UID generation pattern
   */
  async generateOrderNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `ORD-${year}-`;

    // Find the highest order number for this year
    const latestOrder = await this.prisma.order.findFirst({
      where: {
        orderNumber: {
          startsWith: prefix,
        },
      },
      orderBy: {
        orderNumber: 'desc',
      },
    });

    let nextNumber = 1;
    if (latestOrder) {
      // Extract the number part and increment
      const match = latestOrder.orderNumber.match(/ORD-\d{4}-(\d+)/);
      if (match) {
        nextNumber = parseInt(match[1], 10) + 1;
      }
    }

    // Pad to 3 digits
    const paddedNumber = nextNumber.toString().padStart(3, '0');
    return `${prefix}${paddedNumber}`;
  }

  /**
   * Create new order
   * AC #1: Order entry form captures customer, products, quantities, delivery date
   */
  async createOrder(
    customer: Customer,
    items: OrderItem[],
    requestedDelivery: Date,
    notes: string | undefined,
    userId: string
  ): Promise<Order> {
    // Generate unique order number
    const orderNumber = await this.generateOrderNumber();

    // Create order
    const order = await this.prisma.order.create({
      data: {
        orderNumber,
        customer: customer as any, // JSON field
        items: items as any, // JSON field
        allocatedStraps: [],
        status: OrderStatus.Draft,
        requestedDelivery,
        changeHistory: [], // Empty array initially
        notes: notes || null,
        createdBy: userId,
        updatedBy: userId,
      },
    });

    return order;
  }

  /**
   * Update existing order
   * AC #4: Order modification with change history
   */
  async updateOrder(
    orderId: string,
    updates: {
      customer?: Customer;
      items?: OrderItem[];
      requestedDelivery?: Date;
      notes?: string;
      status?: OrderStatus;
      shippingInfo?: ShippingInfo;
    },
    userId: string,
    userName: string,
    reason?: string
  ): Promise<Order> {
    return await this.prisma.$transaction(async (tx) => {
      // Fetch existing order
      const existing = await tx.order.findUnique({
        where: { id: orderId },
      });

      if (!existing) {
        throw new AppError('Order not found', 404);
      }

      // Build change history entry
      const changedFields: string[] = [];
      const oldValues: Record<string, any> = {};
      const newValues: Record<string, any> = {};

      if (updates.customer && JSON.stringify(updates.customer) !== JSON.stringify(existing.customer)) {
        changedFields.push('customer');
        oldValues.customer = existing.customer;
        newValues.customer = updates.customer;
      }

      // Track if items changed for status recalculation
      let itemsChanged = false;
      if (updates.items && JSON.stringify(updates.items) !== JSON.stringify(existing.items)) {
        changedFields.push('items');
        oldValues.items = existing.items;
        newValues.items = updates.items;
        itemsChanged = true;
      }

      if (updates.requestedDelivery && updates.requestedDelivery.getTime() !== existing.requestedDelivery?.getTime()) {
        changedFields.push('requestedDelivery');
        oldValues.requestedDelivery = existing.requestedDelivery;
        newValues.requestedDelivery = updates.requestedDelivery;
      }

      if (updates.notes !== undefined && updates.notes !== existing.notes) {
        changedFields.push('notes');
        oldValues.notes = existing.notes;
        newValues.notes = updates.notes;
      }

      if (updates.status && updates.status !== existing.status) {
        changedFields.push('status');
        oldValues.status = existing.status;
        newValues.status = updates.status;
      }

      if (updates.shippingInfo && JSON.stringify(updates.shippingInfo) !== JSON.stringify(existing.shippingInfo)) {
        changedFields.push('shippingInfo');
        oldValues.shippingInfo = existing.shippingInfo;
        newValues.shippingInfo = updates.shippingInfo;
      }

      // Recalculate status if items changed (quantities may affect allocation status)
      let calculatedStatus: OrderStatus | undefined;
      if (itemsChanged && !updates.status) {
        const itemsToUse = updates.items || (existing.items as unknown as OrderItem[]);
        const totalRequested = itemsToUse.reduce((sum, item) => sum + item.quantity, 0);
        // Story 6.6.2: allocatedStraps is Json type for SQLite compatibility
        const allocatedArray = (existing.allocatedStraps as string[] | null) || [];
        const totalAllocated = allocatedArray.length;

        // Only recalculate for statuses that are allocation-dependent
        const currentStatus = existing.status;
        if (
          currentStatus !== OrderStatus.Cancelled &&
          currentStatus !== OrderStatus.Shipped &&
          currentStatus !== OrderStatus.Delivered
        ) {
          if (totalAllocated >= totalRequested && totalRequested > 0) {
            calculatedStatus = OrderStatus.ReadyToShip;
          } else if (totalAllocated > 0) {
            calculatedStatus = OrderStatus.PartiallyAllocated;
          } else if (currentStatus === OrderStatus.Draft) {
            calculatedStatus = OrderStatus.Draft;
          } else {
            calculatedStatus = OrderStatus.Confirmed;
          }

          // Track status change if it differs
          if (calculatedStatus !== currentStatus) {
            changedFields.push('status');
            oldValues.status = currentStatus;
            newValues.status = calculatedStatus;
          }
        }
      }

      // Create change history entry if there are changes
      let updatedHistory = existing.changeHistory as any;
      if (changedFields.length > 0) {
        const changeEntry: ChangeHistoryEntry = {
          timestamp: new Date(),
          userId,
          userName,
          changedFields,
          oldValues,
          newValues,
          reason,
        };

        updatedHistory = [...(Array.isArray(existing.changeHistory) ? existing.changeHistory : []), changeEntry];
      }

      // Determine the final status being set
      const finalStatus = updates.status || calculatedStatus || existing.status;

      // Update order
      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          ...(updates.customer && { customer: updates.customer as any }),
          ...(updates.items && { items: updates.items as any }),
          ...(updates.requestedDelivery && { requestedDelivery: updates.requestedDelivery }),
          ...(updates.notes !== undefined && { notes: updates.notes }),
          ...(updates.status && { status: updates.status }),
          ...(calculatedStatus && !updates.status && { status: calculatedStatus }),
          ...(updates.shippingInfo && { shippingInfo: updates.shippingInfo as any }),
          changeHistory: updatedHistory as any,
          updatedBy: userId,
        },
      });

      // When order is marked as Shipped, update all allocated straps to Shipped status
      if (finalStatus === OrderStatus.Shipped && existing.status !== OrderStatus.Shipped) {
        const allocatedStrapUids = existing.allocatedStraps as string[];
        if (allocatedStrapUids && allocatedStrapUids.length > 0) {
          await tx.strap.updateMany({
            where: {
              uid: { in: allocatedStrapUids },
            },
            data: {
              status: StrapStatus.Shipped,
            },
          });
        }
      }

      return updated;
    });
  }

  /**
   * Cancel order and release allocated inventory
   * AC #5: Order cancellation with inventory release
   */
  async cancelOrder(
    orderId: string,
    reason: string,
    userId: string,
    userName: string
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Fetch order
      const order = await tx.order.findUnique({
        where: { id: orderId },
      });

      if (!order) {
        throw new AppError('Order not found', 404);
      }

      if (order.status === OrderStatus.Cancelled) {
        throw new AppError('Order is already cancelled', 400);
      }

      // Release allocated straps (set orderId to null)
      // Story 6.6.2: allocatedStraps is Json type for SQLite compatibility
      const allocatedArray = (order.allocatedStraps as string[] | null) || [];
      if (allocatedArray.length > 0) {
        await tx.strap.updateMany({
          where: {
            uid: {
              in: allocatedArray,
            },
          },
          data: {
            orderId: null,
          },
        });
      }

      // Create change history entry for cancellation
      const changeEntry: ChangeHistoryEntry = {
        timestamp: new Date(),
        userId,
        userName,
        changedFields: ['status'],
        oldValues: { status: order.status },
        newValues: { status: OrderStatus.Cancelled },
        reason,
      };

      const updatedHistory = [...(Array.isArray(order.changeHistory) ? order.changeHistory : []), changeEntry];

      // Update order status to Cancelled
      await tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.Cancelled,
          allocatedStraps: [], // Clear allocated straps array
          changeHistory: updatedHistory as any,
          updatedBy: userId,
        },
      });
    });
  }

  /**
   * Get order by ID
   * AC #2, #4: Order detail view with change history
   */
  async getOrderById(orderId: string): Promise<Order | null> {
    return await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        // Note: creator/updater relations removed - createdBy/updatedBy now store username strings
        straps: {
          select: {
            uid: true,
            status: true,
            workflowId: true,
          },
        },
      },
    });
  }

  /**
   * Get orders with filtering and pagination
   * AC #6: Order list with filtering and search capabilities
   */
  async getOrders(filters: {
    status?: OrderStatus;
    customer?: string;
    fromDate?: Date;
    toDate?: Date;
    page?: number;
    limit?: number;
  }) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const skip = (page - 1) * limit;

    // Build where clause
    const where: any = {};

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.customer) {
      // Search in customer JSON field (name or email)
      // PostgreSQL JSON query
      where.OR = [
        {
          customer: {
            path: ['name'],
            string_contains: filters.customer,
          },
        },
        {
          customer: {
            path: ['email'],
            string_contains: filters.customer,
          },
        },
      ];
    }

    if (filters.fromDate || filters.toDate) {
      where.requestedDelivery = {};
      if (filters.fromDate) {
        where.requestedDelivery.gte = filters.fromDate;
      }
      if (filters.toDate) {
        where.requestedDelivery.lte = filters.toDate;
      }
    }

    // Execute queries
    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: {
          createdAt: 'desc',
        },
        // Note: creator relation removed - createdBy now stores username string
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      orders,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ============================================================================
  // Story 5.6: Kanban Enhancements - AC #9
  // ============================================================================

  /**
   * Get unmet order demand aggregated by workflow
   * Story 5.6 AC #9: Returns quantities needed to meet all pending orders
   *
   * Calculates:
   * 1. Total straps requested across all confirmed/partially allocated orders
   * 2. Currently allocated straps per product type
   * 3. Available finished straps (completed but not allocated)
   * 4. Shortfall = requested - allocated - available
   */
  /**
   * Create a composite key for productType + size grouping
   */
  private getDemandKey(productType: string, size: string | null): string {
    return `${productType}::${size || 'ANY'}`;
  }

  /**
   * Parse a composite demand key back to productType and size
   */
  private parseDemandKey(key: string): { productType: string; size: string | null } {
    const [productType, sizeStr] = key.split('::');
    return { productType, size: sizeStr === 'ANY' ? null : sizeStr };
  }

  async getUnmetDemand(): Promise<UnmetOrderDemand> {
    // Get all orders that need fulfillment (Draft excluded as not committed)
    const pendingOrders = await this.prisma.order.findMany({
      where: {
        status: {
          in: [OrderStatus.Confirmed, OrderStatus.PartiallyAllocated],
        },
      },
      select: {
        id: true,
        items: true,
        allocatedStraps: true,
      },
    });

    // Aggregate demand by product type AND size
    const demandMap = new Map<string, { requested: number; allocated: number }>();

    // Track allocated straps per order to properly count allocations by size
    const orderAllocatedStraps = new Map<string, string[]>();
    for (const order of pendingOrders) {
      orderAllocatedStraps.set(order.id, (order.allocatedStraps as string[] || []));
    }

    // Get all allocated strap details to know their sizes
    const allAllocatedUids = Array.from(orderAllocatedStraps.values()).flat();
    const allocatedStrapDetails = allAllocatedUids.length > 0
      ? await this.prisma.strap.findMany({
          where: { uid: { in: allAllocatedUids } },
          select: { uid: true, size: true, workflowSnapshot: true },
        })
      : [];

    const strapDetailMap = new Map(allocatedStrapDetails.map(s => [s.uid, s]));

    for (const order of pendingOrders) {
      const items = order.items as unknown as OrderItem[];
      const allocatedUids = orderAllocatedStraps.get(order.id) || [];

      // Count allocated straps by productType + size
      const allocatedByKey = new Map<string, number>();
      for (const uid of allocatedUids) {
        const strapDetail = strapDetailMap.get(uid);
        if (strapDetail) {
          const snapshot = strapDetail.workflowSnapshot as any;
          const productLine = snapshot?.productLine || 'Unknown';
          const key = this.getDemandKey(productLine, strapDetail.size);
          allocatedByKey.set(key, (allocatedByKey.get(key) || 0) + 1);
        }
      }

      for (const item of items) {
        // Get size from specifications if present
        const itemSize = item.specifications?.size || null;
        const key = this.getDemandKey(item.productType, itemSize);

        const current = demandMap.get(key) || { requested: 0, allocated: 0 };
        current.requested += item.quantity;

        // Add allocated count for this specific productType + size
        const allocatedForKey = allocatedByKey.get(key) || 0;
        current.allocated += allocatedForKey;
        // Remove from map to avoid double counting across items
        allocatedByKey.delete(key);

        demandMap.set(key, current);
      }
    }

    // Get available finished straps (excluding signed-out and allocated)
    const availableStraps = await this.prisma.strap.findMany({
      where: {
        status: 'Complete',
        isAllocated: false,    // Not allocated to any order
        isSignedOut: false,    // Not signed out to engineer
        finishedStrap: {
          isAvailableForOrders: true,
          quarantineReason: null,
        },
      },
      select: {
        uid: true,
        size: true,
        workflowSnapshot: true,
      },
    });

    // Count available straps by productLine + size
    const availableMap = new Map<string, number>();
    for (const strap of availableStraps) {
      const snapshot = strap.workflowSnapshot as any;
      const productLine = snapshot?.productLine || 'Unknown';
      const key = this.getDemandKey(productLine, strap.size);
      availableMap.set(key, (availableMap.get(key) || 0) + 1);
    }

    // Get active workflows to map to proper names
    const workflows = await this.prisma.workflow.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        productLine: true,
      },
    });

    const workflowByProductLine = new Map<string, { id: string; name: string }>();
    for (const wf of workflows) {
      // Take the first workflow per product line (in case of multiple)
      if (!workflowByProductLine.has(wf.productLine)) {
        workflowByProductLine.set(wf.productLine, { id: wf.id, name: wf.name });
      }
    }

    // Build response
    const demandByWorkflow: DemandByWorkflow[] = [];
    let totalShortfall = 0;

    for (const [key, { requested, allocated }] of demandMap) {
      const { productType, size } = this.parseDemandKey(key);
      const available = availableMap.get(key) || 0;
      const shortfall = Math.max(0, requested - allocated - available);
      totalShortfall += shortfall;

      const wfInfo = workflowByProductLine.get(productType);

      demandByWorkflow.push({
        workflowId: wfInfo?.id || '',
        workflowName: wfInfo?.name || productType,
        productLine: productType,
        size,
        totalRequested: requested,
        currentlyAllocated: allocated,
        availableFinished: available,
        shortfall,
      });
    }

    // Sort by shortfall descending, then by productLine
    demandByWorkflow.sort((a, b) => {
      if (b.shortfall !== a.shortfall) return b.shortfall - a.shortfall;
      return a.productLine.localeCompare(b.productLine);
    });

    return {
      demandByWorkflow,
      totalShortfall,
      generatedAt: new Date(),
    };
  }
}
