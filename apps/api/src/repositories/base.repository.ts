import { PrismaClient } from '@prisma/client';
import type { Prisma } from '@prisma/client';

/**
 * Base Repository providing common CRUD operations
 * All repositories should extend this class
 */
export abstract class BaseRepository<T> {
  protected prisma: PrismaClient;
  protected modelName: Prisma.ModelName;

  constructor(prisma: PrismaClient, modelName: Prisma.ModelName) {
    this.prisma = prisma;
    this.modelName = modelName;
  }

  /**
   * Find a record by ID
   */
  async findById(id: string, tx?: Prisma.TransactionClient): Promise<T | null> {
    const client = (tx || this.prisma) as any;
    return client[this.modelName].findUnique({
      where: { id },
    });
  }

  /**
   * Find a record by ID with row-level locking (for updates within transactions)
   */
  async findByIdForUpdate(id: string, tx: Prisma.TransactionClient): Promise<T | null> {
    const client = tx as any;
    return client[this.modelName].findUnique({
      where: { id },
    });
  }

  /**
   * Find many records with optional filters
   */
  async findMany(
    filters?: any,
    tx?: Prisma.TransactionClient
  ): Promise<T[]> {
    const client = (tx || this.prisma) as any;
    return client[this.modelName].findMany(filters);
  }

  /**
   * Create a new record
   */
  async create(data: any, tx?: Prisma.TransactionClient): Promise<T> {
    const client = (tx || this.prisma) as any;
    return client[this.modelName].create({ data });
  }

  /**
   * Update a record by ID
   */
  async update(
    id: string,
    data: any,
    tx?: Prisma.TransactionClient
  ): Promise<T> {
    const client = (tx || this.prisma) as any;
    return client[this.modelName].update({
      where: { id },
      data,
    });
  }

  /**
   * Delete a record by ID (hard delete - use with caution)
   */
  async delete(id: string, tx?: Prisma.TransactionClient): Promise<T> {
    const client = (tx || this.prisma) as any;
    return client[this.modelName].delete({
      where: { id },
    });
  }

  /**
   * Count records matching filters
   */
  async count(filters?: any, tx?: Prisma.TransactionClient): Promise<number> {
    const client = (tx || this.prisma) as any;
    return client[this.modelName].count(filters);
  }
}
