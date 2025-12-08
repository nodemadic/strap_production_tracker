import { PrismaClient, InventoryAdjustment, Prisma } from '@prisma/client';
import { BaseRepository } from './base.repository';

export interface AdjustmentFilters {
  componentId?: string;
  startDate?: Date;
  endDate?: Date;
  userId?: string;
  page?: number;
  limit?: number;
}

/**
 * Repository for InventoryAdjustment data access
 */
export class InventoryRepository extends BaseRepository<InventoryAdjustment> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'inventoryAdjustment' as any);
  }

  /**
   * Find adjustments by component ID
   */
  async findByComponent(
    componentId: string,
    options?: { startDate?: Date; endDate?: Date },
    tx?: Prisma.TransactionClient
  ): Promise<InventoryAdjustment[]> {
    const client = (tx || this.prisma) as PrismaClient;

    const where: Prisma.InventoryAdjustmentWhereInput = {
      componentId,
    };

    if (options?.startDate && options?.endDate) {
      where.performedAt = {
        gte: options.startDate,
        lte: options.endDate,
      };
    } else if (options?.startDate) {
      where.performedAt = { gte: options.startDate };
    } else if (options?.endDate) {
      where.performedAt = { lte: options.endDate };
    }

    return client.inventoryAdjustment.findMany({
      where,
      orderBy: { performedAt: 'desc' },
    });
  }

  /**
   * Find adjustments by date range with pagination and filtering
   */
  async findAdjustments(
    filters: AdjustmentFilters = {},
    tx?: Prisma.TransactionClient
  ): Promise<{ adjustments: InventoryAdjustment[]; total: number }> {
    const {
      componentId,
      startDate,
      endDate,
      userId,
      page = 1,
      limit = 50,
    } = filters;

    const client = (tx || this.prisma) as PrismaClient;

    const where: Prisma.InventoryAdjustmentWhereInput = {};

    if (componentId) {
      where.componentId = componentId;
    }

    if (userId) {
      where.performedBy = userId;
    }

    if (startDate || endDate) {
      where.performedAt = {};
      if (startDate) {
        where.performedAt.gte = startDate;
      }
      if (endDate) {
        where.performedAt.lte = endDate;
      }
    }

    const [adjustments, total] = await Promise.all([
      client.inventoryAdjustment.findMany({
        where,
        include: {
          component: {
            select: {
              id: true,
              sku: true,
              name: true,
            },
          },
        },
        orderBy: { performedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      client.inventoryAdjustment.count({ where }),
    ]);

    return { adjustments, total };
  }

  /**
   * Get low stock components
   * Story 6.6.2: Replaced materialized view with Prisma query for SQLite compatibility
   */
  async getLowStockComponents(tx?: Prisma.TransactionClient): Promise<any[]> {
    const client = (tx || this.prisma) as PrismaClient;

    // Fetch components where currentStock <= reorderThreshold
    const components = await client.component.findMany({
      where: {
        isActive: true,
      },
      select: {
        id: true,
        sku: true,
        name: true,
        category: true,
        currentStock: true,
        reorderThreshold: true,
      },
    });

    // Filter and calculate stock variance in JavaScript
    // SQLite doesn't support field-to-field comparison in WHERE clause via Prisma
    return components
      .filter((c) => Number(c.currentStock) <= Number(c.reorderThreshold))
      .map((c) => ({
        ...c,
        stock_variance: Number(c.currentStock) - Number(c.reorderThreshold),
      }))
      .sort((a, b) => a.stock_variance - b.stock_variance);
  }
}
