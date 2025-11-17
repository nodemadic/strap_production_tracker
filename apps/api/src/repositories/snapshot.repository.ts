import { PrismaClient, InventorySnapshot, Prisma } from '@prisma/client';
import { BaseRepository } from './base.repository';
import { SnapshotData } from '@shared/types';

/**
 * Repository for InventorySnapshot data access
 */
export class SnapshotRepository extends BaseRepository<InventorySnapshot> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'inventorySnapshot' as any);
  }

  /**
   * Create a new inventory snapshot
   */
  async createSnapshot(
    name: string,
    description: string | undefined,
    snapshotData: SnapshotData,
    userId: string,
    tx?: Prisma.TransactionClient
  ): Promise<InventorySnapshot> {
    const client = (tx || this.prisma) as PrismaClient;

    return client.inventorySnapshot.create({
      data: {
        name,
        description,
        snapshotData: snapshotData as any, // Prisma will handle JSONB
        createdBy: userId,
      },
    });
  }

  /**
   * Find snapshots by date range
   */
  async findByDateRange(
    startDate?: Date,
    endDate?: Date,
    tx?: Prisma.TransactionClient
  ): Promise<InventorySnapshot[]> {
    const client = (tx || this.prisma) as PrismaClient;

    const where: Prisma.InventorySnapshotWhereInput = {};

    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        where.createdAt.gte = startDate;
      }
      if (endDate) {
        where.createdAt.lte = endDate;
      }
    }

    return client.inventorySnapshot.findMany({
      where,
      include: {
        creator: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
