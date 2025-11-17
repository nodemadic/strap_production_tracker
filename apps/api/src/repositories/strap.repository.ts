/**
 * Strap Repository
 * Story 3.1: Workflow Data Model and Engine
 * AC #3, #4 - Strap CRUD and state machine support
 */

import { PrismaClient, Prisma, Strap, StrapStatus } from '@prisma/client';
import { BaseRepository } from './base.repository';

export class StrapRepository extends BaseRepository<Strap> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'strap' as any);
  }

  /**
   * Find straps by workflow with optional status filter (AC #4)
   */
  async findByWorkflow(
    workflowId: string,
    status?: StrapStatus[],
    tx?: Prisma.TransactionClient
  ): Promise<Strap[]> {
    return this.findMany(
      {
        workflowId,
        ...(status && { status: { in: status } }),
      },
      {
        orderBy: [{ priority: 'desc' }, { startedAt: 'asc' }],
      },
      tx
    );
  }

  /**
   * Find straps by status (for production queue queries)
   */
  async findByStatus(
    status: StrapStatus[],
    tx?: Prisma.TransactionClient
  ): Promise<Strap[]> {
    return this.findMany(
      { status: { in: status } },
      {
        orderBy: [{ priority: 'desc' }, { startedAt: 'asc' }],
      },
      tx
    );
  }

  /**
   * Get kanban data grouped by step index
   * Returns Map of stepIndex -> Strap[]
   */
  async getKanbanData(
    workflowId: string,
    tx?: Prisma.TransactionClient
  ): Promise<Map<number, Strap[]>> {
    const straps = await this.findByWorkflow(workflowId, undefined, tx);
    
    const kanbanMap = new Map<number, Strap[]>();
    
    for (const strap of straps) {
      const stepIndex = strap.currentStepIndex;
      if (!kanbanMap.has(stepIndex)) {
        kanbanMap.set(stepIndex, []);
      }
      kanbanMap.get(stepIndex)!.push(strap);
    }
    
    return kanbanMap;
  }

  /**
   * Find strap by UID for update (row-level locking for state machine)
   * AC #4 - State machine operations require locking
   */
  async findByUidForUpdate(
    uid: string,
    tx: Prisma.TransactionClient
  ): Promise<Strap | null> {
    return tx.strap.findUnique({
      where: { uid },
    });
  }

  /**
   * Override base findById to use uid instead of id
   */
  async findByUid(
    uid: string,
    tx?: Prisma.TransactionClient
  ): Promise<Strap | null> {
    const client = tx || this.prisma;
    return client.strap.findUnique({
      where: { uid },
    });
  }

  /**
   * Get maximum UID for a given year (Story 4.2 - AC #2)
   * Used for UID generation in format "STR-{YYYY}-{###}"
   */
  async getMaxUid(
    year: number,
    tx?: Prisma.TransactionClient
  ): Promise<string | null> {
    const client = tx || this.prisma;
    const prefix = `STR-${year}-`;

    const result = await client.strap.findFirst({
      where: {
        uid: {
          startsWith: prefix,
        },
      },
      orderBy: {
        uid: 'desc',
      },
      select: {
        uid: true,
      },
    });

    return result?.uid || null;
  }

  /**
   * Create strap with transaction support (Story 4.2 - AC #1, #2, #3)
   */
  async createWithTransaction(
    data: Prisma.StrapCreateInput,
    tx?: Prisma.TransactionClient
  ): Promise<Strap> {
    const client = tx || this.prisma;
    return client.strap.create({
      data,
    });
  }
}
