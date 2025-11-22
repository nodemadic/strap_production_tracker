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
      include: {
        performer: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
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
          performer: {
            select: {
              id: true,
              name: true,
              email: true,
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
   * Get low stock components using the materialized view
   */
  async getLowStockComponents(tx?: Prisma.TransactionClient): Promise<any[]> {
    const client = (tx || this.prisma) as PrismaClient;

    return client.$queryRaw`
      SELECT * FROM low_stock_components
      ORDER BY stock_variance ASC
    `;
  }
}
