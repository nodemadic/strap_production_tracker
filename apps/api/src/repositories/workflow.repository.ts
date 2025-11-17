/**
 * Workflow Repository
 * Story 3.1: Workflow Data Model and Engine
 * AC #1, #3 - Workflow CRUD and versioning
 */

import { PrismaClient, Prisma, Workflow } from '@prisma/client';
import { BaseRepository } from './base.repository';

export class WorkflowRepository extends BaseRepository<Workflow> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'workflow' as any);
  }

  /**
   * Find workflows by product line with optional active filter (AC #1)
   */
  async findByProductLine(
    productLine: string,
    activeOnly: boolean = true,
    tx?: Prisma.TransactionClient
  ): Promise<Workflow[]> {
    return this.findMany(
      {
        productLine,
        ...(activeOnly && { isActive: true }),
      },
      {
        orderBy: { version: 'desc' },
      },
      tx
    );
  }

  /**
   * Get latest version of a workflow by name (AC #3)
   * Returns workflow with highest version number
   */
  async getLatestVersion(
    name: string,
    tx?: Prisma.TransactionClient
  ): Promise<Workflow | null> {
    const client = tx || this.prisma;
    return client.workflow.findFirst({
      where: { name },
      orderBy: { version: 'desc' },
    });
  }

  /**
   * Find all active workflows
   */
  async findActive(tx?: Prisma.TransactionClient): Promise<Workflow[]> {
    return this.findMany(
      { isActive: true },
      { orderBy: { name: 'asc' } },
      tx
    );
  }

  /**
   * Find default workflow for a product line
   */
  async findDefault(
    productLine: string,
    tx?: Prisma.TransactionClient
  ): Promise<Workflow | null> {
    const client = tx || this.prisma;
    return client.workflow.findFirst({
      where: {
        productLine,
        isDefault: true,
        isActive: true,
      },
    });
  }
}
