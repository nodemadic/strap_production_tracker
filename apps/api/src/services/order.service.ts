/**
 * Order Service
 * Story 5.1: Order Entry and Management
 *
 * Business logic for order management, inventory availability checks,
 * and lead time calculations
 */

import { PrismaClient, Order, OrderStatus } from '@prisma/client';
import {
  OrderItem,
  InventoryAvailability,
  LeadTimeCalculation,
  ChangeHistoryEntry,
  Customer,
  ShippingInfo
} from '@shared/types';
import { AppError } from '../utils/errors';

export class OrderService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Check inventory availability for order items
   * AC #3: Inventory availability check during order entry
   */
  async checkOrderInventoryAvailability(items: OrderItem[]): Promise<InventoryAvailability> {
    const missingItems: InventoryAvailability['missingItems'] = [];
    let allAvailable = true;

    for (const item of items) {
      // Build where clause for filtering by specifications
      const strapWhere: any = {
        orderId: null, // Only count unallocated straps
        scrappedAt: null, // Not scrapped
        completedAt: { not: null }, // Must be completed
      };

      // Filter by product line (match workflow productLine to item.productType)
      // const workflowWhere: any = {
      //   productLine: item.productType,
      // };

      // Filter by size if specified
      if (item.specifications?.size) {
        strapWhere.size = item.specifications.size;
      }

      // Count finished straps that match the product specifications
      const finishedCount = await this.prisma.finishedStrap.count({
        where: {
          isAvailableForOrders: true, // Only count available straps
          strap: {
            ...strapWhere,
            workflowSnapshot: {
              path: ['productLine'],
              equals: item.productType,
            },
          },
        },
      });

      const available = finishedCount;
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

    // Calculate estimated lead time if items are missing
    let estimatedLeadTime: number | undefined;
    if (!allAvailable) {
      const leadTimeCalc = await this.calculateLeadTime(items);
      estimatedLeadTime = leadTimeCalc.productionTimeline.estimatedProductionDays;
    }

    return {
      available: allAvailable,
      missingItems,
      estimatedLeadTime,
    };
  }

  /**
   * Calculate lead time for order fulfillment
   * AC #4: Lead time calculation based on current inventory and production
   */
  async calculateLeadTime(items: OrderItem[]): Promise<LeadTimeCalculation> {
    // Calculate total quantity needed
    const totalNeeded = items.reduce((sum, item) => sum + item.quantity, 0);

    // Count finished inventory (unallocated)
    const finishedInventory = await this.prisma.finishedStrap.count({
      where: {
        isAvailableForOrders: true,
        strap: {
          orderId: null,
          scrappedAt: null,
        },
      },
    });

    // Count in-production straps (not completed)
    const inProduction = await this.prisma.strap.count({
      where: {
        completedAt: null, // Not completed
        scrappedAt: null, // Not scrapped
        orderId: null, // Not allocated
      },
    });

    // Calculate how many need to be produced
    const needsProduction = Math.max(0, totalNeeded - finishedInventory - inProduction);

    // Estimate production time
    // Get average production rate from recent metrics (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentCompletions = await this.prisma.strap.count({
      where: {
        completedAt: {
          gte: thirtyDaysAgo,
        },
      },
    });

    // Calculate straps per day (default to 10 if no data)
    const strapsPerDay = recentCompletions > 0 ? recentCompletions / 30 : 10;

    // Calculate production days needed
    const estimatedProductionDays = needsProduction > 0
      ? Math.ceil(needsProduction / strapsPerDay)
      : 0;

    // Add buffer days (e.g., 2 days for quality checks and shipping prep)
    const bufferDays = 2;
    const totalDays = estimatedProductionDays + bufferDays;

    // Calculate estimated delivery date
    const estimatedDeliveryDate = new Date();
    estimatedDeliveryDate.setDate(estimatedDeliveryDate.getDate() + totalDays);

    return {
      estimatedDeliveryDate,
      productionTimeline: {
        finishedInventory,
        inProduction,
        needsProduction,
        estimatedProductionDays,
      },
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
    // Calculate lead time
    const leadTimeCalc = await this.calculateLeadTime(items);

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
        estimatedDelivery: leadTimeCalc.estimatedDeliveryDate,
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
   * AC #5: Order modification with change history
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

      if (updates.items && JSON.stringify(updates.items) !== JSON.stringify(existing.items)) {
        changedFields.push('items');
        oldValues.items = existing.items;
        newValues.items = updates.items;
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

      // Recalculate estimated delivery if items changed
      let estimatedDelivery = existing.estimatedDelivery;
      if (updates.items) {
        const leadTimeCalc = await this.calculateLeadTime(updates.items);
        estimatedDelivery = leadTimeCalc.estimatedDeliveryDate;
      }

      // Update order
      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          ...(updates.customer && { customer: updates.customer as any }),
          ...(updates.items && { items: updates.items as any }),
          ...(updates.requestedDelivery && { requestedDelivery: updates.requestedDelivery }),
          ...(updates.notes !== undefined && { notes: updates.notes }),
          ...(updates.status && { status: updates.status }),
          ...(updates.shippingInfo && { shippingInfo: updates.shippingInfo as any }),
          estimatedDelivery,
          changeHistory: updatedHistory as any,
          updatedBy: userId,
        },
      });

      return updated;
    });
  }

  /**
   * Cancel order and release allocated inventory
   * AC #6: Order cancellation with inventory release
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
      if (order.allocatedStraps && order.allocatedStraps.length > 0) {
        await tx.strap.updateMany({
          where: {
            uid: {
              in: order.allocatedStraps,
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
   * AC #2, #5: Order detail view with change history
   */
  async getOrderById(orderId: string): Promise<Order | null> {
    return await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        updater: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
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
   * AC #7: Order list with filtering and search capabilities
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
        include: {
          creator: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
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
}
