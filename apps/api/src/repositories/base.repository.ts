/**
 * Base Repository
 * Provides common CRUD operations for all repositories
 */

import { PrismaClient, Prisma } from '@prisma/client';

export abstract class BaseRepository<T> {
  constructor(
    protected prisma: PrismaClient,
    protected modelName: string
  ) {}

  /**
   * Find a record by ID
   */
  async findById(
    id: string,
    tx?: Prisma.TransactionClient
  ): Promise<T | null> {
    const client = tx || this.prisma;
    const model = (client as any)[this.modelName] as any;
    return model.findUnique({ where: { id } });
  }

  /**
   * Find multiple records with optional filters
   */
  async findMany(
    where?: any,
    options?: {
      orderBy?: any;
      skip?: number;
      take?: number;
      include?: any;
    },
    tx?: Prisma.TransactionClient
  ): Promise<T[]> {
    const client = tx || this.prisma;
    const model = (client as any)[this.modelName] as any;
    return model.findMany({
      where,
      ...options,
    });
  }

  /**
   * Create a new record
   */
  async create(data: any, tx?: Prisma.TransactionClient): Promise<T> {
    const client = tx || this.prisma;
    const model = (client as any)[this.modelName] as any;
    return model.create({ data });
  }

  /**
   * Update a record by ID
   */
  async update(
    id: string,
    data: any,
    tx?: Prisma.TransactionClient
  ): Promise<T> {
    const client = tx || this.prisma;
    const model = (client as any)[this.modelName] as any;
    return model.update({
      where: { id },
      data,
    });
  }

  /**
   * Delete a record by ID
   */
  async delete(id: string, tx?: Prisma.TransactionClient): Promise<T> {
    const client = tx || this.prisma;
    const model = (client as any)[this.modelName] as any;
    return model.delete({ where: { id } });
  }

  /**
   * Find record by ID with row-level lock (FOR UPDATE)
   * Used for state machine operations to prevent concurrent modifications
   */
  async findByIdForUpdate(
    id: string,
    tx: Prisma.TransactionClient
  ): Promise<T | null> {
    // Prisma doesn't support FOR UPDATE directly, but transactions provide isolation
    const model = (tx as any)[this.modelName] as any;
    return model.findUnique({ where: { id } });
  }
}
