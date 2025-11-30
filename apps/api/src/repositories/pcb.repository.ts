import { PrismaClient, PCB, Prisma, PCBStatus } from '@prisma/client';
import { BaseRepository } from './base.repository';

/**
 * Repository for PCB data access
 */
export class PCBRepository extends BaseRepository<PCB> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'pCB' as Prisma.ModelName);
  }

  /**
   * Get next available sequential serial number using database function
   */
  async getNextSerial(tx?: Prisma.TransactionClient): Promise<string> {
    const client = (tx || this.prisma) as PrismaClient;
    const result = await client.$queryRaw<{ get_next_pcb_serial: string }[]>`
      SELECT get_next_pcb_serial()
    `;
    return result[0].get_next_pcb_serial;
  }

  /**
   * Find PCB by serial number (for uniqueness validation)
   */
  async findBySerial(
    serialNumber: string,
    tx?: Prisma.TransactionClient
  ): Promise<PCB | null> {
    const client = (tx || this.prisma) as PrismaClient;
    return client.pCB.findUnique({
      where: { serialNumber },
    });
  }

  /**
   * Create a new PCB record
   */
  async createPCB(
    data: Prisma.PCBCreateInput,
    tx?: Prisma.TransactionClient
  ): Promise<PCB> {
    const client = (tx || this.prisma) as PrismaClient;
    return client.pCB.create({
      data,
      include: {
        component: true,
      },
    });
  }

  /**
   * Create multiple PCBs in bulk within a transaction
   */
  async createBulkPCBs(
    pcbArray: Prisma.PCBCreateManyInput[],
    tx?: Prisma.TransactionClient
  ): Promise<PCB[]> {
    const client = (tx || this.prisma) as PrismaClient;

    // Use createMany for efficient bulk insert
    await client.pCB.createMany({
      data: pcbArray,
      skipDuplicates: false, // Throw error on duplicate serial numbers
    });

    // Fetch the created PCBs with their component relations
    const serialNumbers = pcbArray.map((pcb) => pcb.serialNumber);
    return client.pCB.findMany({
      where: {
        serialNumber: {
          in: serialNumbers,
        },
      },
      include: {
        component: true,
      },
    });
  }

  /**
   * Find PCBs by status
   */
  async findByState(
    state: PCBStatus,
    tx?: Prisma.TransactionClient
  ): Promise<PCB[]> {
    const client = (tx || this.prisma) as PrismaClient;
    return client.pCB.findMany({
      where: { status: state },
      include: {
        component: true,
      },
    });
  }

  /**
   * Find PCBs by multiple statuses
   */
  async findByStates(
    states: PCBStatus[],
    tx?: Prisma.TransactionClient
  ): Promise<PCB[]> {
    const client = (tx || this.prisma) as PrismaClient;
    return client.pCB.findMany({
      where: {
        status: {
          in: states,
        },
      },
      include: {
        component: true,
      },
    });
  }

  /**
   * Find quarantined PCBs with optional search on quarantine reason
   */
  async findQuarantined(
    searchTerm?: string,
    tx?: Prisma.TransactionClient
  ): Promise<PCB[]> {
    const client = (tx || this.prisma) as PrismaClient;
    return client.pCB.findMany({
      where: {
        status: PCBStatus.Quarantined,
        ...(searchTerm && {
          quarantineReason: {
            contains: searchTerm,
            mode: 'insensitive' as Prisma.QueryMode,
          },
        }),
      },
      include: {
        component: true,
      },
    });
  }

  /**
   * Update PCB state with history entry
   */
  async updateState(
    pcbId: string,
    newState: PCBStatus,
    historyEntry: unknown,
    tx?: Prisma.TransactionClient
  ): Promise<PCB> {
    const client = (tx || this.prisma) as PrismaClient;

    // First, fetch current PCB to get existing history
    const pcb = await client.pCB.findUnique({
      where: { id: pcbId },
    });

    if (!pcb) {
      throw new Error(`PCB with id ${pcbId} not found`);
    }

    // Parse existing history array
    const currentHistory = Array.isArray(pcb.history)
      ? pcb.history
      : [];

    // Append new history entry
    const updatedHistory = [...currentHistory, historyEntry];

    // Update PCB with new state and history
    return client.pCB.update({
      where: { id: pcbId },
      data: {
        status: newState,
        history: updatedHistory as unknown as Prisma.InputJsonValue,
      },
      include: {
        component: true,
      },
    });
  }

  /**
   * Bulk update PCB states with history entries
   */
  async bulkUpdateState(
    pcbIds: string[],
    newState: PCBStatus,
    userId: string,
    tx?: Prisma.TransactionClient
  ): Promise<PCB[]> {
    const client = (tx || this.prisma) as PrismaClient;

    // Process each PCB individually to maintain history integrity
    const updatedPCBs: PCB[] = [];

    for (const pcbId of pcbIds) {
      const pcb = await client.pCB.findUnique({
        where: { id: pcbId },
      });

      if (!pcb) {
        throw new Error(`PCB with id ${pcbId} not found`);
      }

      // Parse existing history
      const currentHistory = Array.isArray(pcb.history)
        ? pcb.history
        : [];

      // Create history entry
      const historyEntry = {
        timestamp: new Date().toISOString(),
        fromState: pcb.status,
        toState: newState,
        userId,
      };

      // Append new history entry
      const updatedHistory = [...currentHistory, historyEntry];

      // Update PCB
      const updatedPCB = await client.pCB.update({
        where: { id: pcbId },
        data: {
          status: newState,
          history: updatedHistory as unknown as Prisma.InputJsonValue,
        },
        include: {
          component: true,
        },
      });

      updatedPCBs.push(updatedPCB);
    }

    return updatedPCBs;
  }

  /**
   * Story 4.3: Find available PCBs with compatibility filtering
   * Returns PCBs with status 'Available' or 'Salvaged' and test_status 'Pass'
   * Optionally filtered by compatibility with given component IDs
   */
  async findAvailableWithCompatibility(
    componentIds?: string[],
    limit: number = 100,
    offset: number = 0,
    tx?: Prisma.TransactionClient
  ): Promise<PCB[]> {
    const client = (tx || this.prisma) as PrismaClient;

    // Base query for available PCBs
    const where: Prisma.PCBWhereInput = {
      status: {
        in: [PCBStatus.Available, PCBStatus.Salvaged],
      },
      testStatus: 'Pass',
    };

    // If component IDs provided, filter by component
    if (componentIds && componentIds.length > 0) {
      where.componentId = { in: componentIds };
    }

    return client.pCB.findMany({
      where,
      include: {
        component: true,
      },
      orderBy: {
        serialNumber: 'asc',
      },
      take: limit,
      skip: offset,
    });
  }

  /**
   * Story 4.3: Count available PCBs
   */
  async countAvailable(
    tx?: Prisma.TransactionClient
  ): Promise<number> {
    const client = (tx || this.prisma) as PrismaClient;

    return client.pCB.count({
      where: {
        status: {
          in: [PCBStatus.Available, PCBStatus.Salvaged],
        },
        testStatus: 'Pass',
      },
    });
  }

  /**
   * Find all PCBs with pagination, sorting, and filtering
   */
  async findAllPaginated(
    options: {
      page?: number;
      limit?: number;
      sortBy?: 'createdAt' | 'serialNumber' | 'status' | 'firmwareVersion' | 'testStatus';
      sortOrder?: 'asc' | 'desc';
      status?: PCBStatus;
      statuses?: PCBStatus[];
      search?: string;
      componentId?: string;
      testStatus?: 'Pending' | 'Pass' | 'Fail';
    },
    tx?: Prisma.TransactionClient
  ): Promise<{ pcbs: PCB[]; total: number }> {
    const client = (tx || this.prisma) as PrismaClient;
    const {
      page = 1,
      limit = 25,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      status,
      statuses,
      search,
      componentId,
      testStatus,
    } = options;

    const skip = (page - 1) * limit;

    console.log('PCB findAllPaginated:', { page, limit, skip, sortBy, sortOrder });

    // Build where clause
    const where: Prisma.PCBWhereInput = {};

    // Status filtering
    if (status) {
      where.status = status;
    } else if (statuses && statuses.length > 0) {
      where.status = { in: statuses };
    }

    // Component filtering
    if (componentId) {
      where.componentId = componentId;
    }

    // Test status filtering
    if (testStatus) {
      where.testStatus = testStatus;
    }

    // Search filtering (serial number or firmware version)
    if (search) {
      where.OR = [
        { serialNumber: { contains: search, mode: 'insensitive' } },
        { firmwareVersion: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Execute count and find in parallel
    const [total, pcbs] = await Promise.all([
      client.pCB.count({ where }),
      client.pCB.findMany({
        where,
        include: {
          component: {
            select: {
              id: true,
              sku: true,
              name: true,
              category: true,
            },
          },
          // Include the straps that have this PCB assigned (via Strap.pcbId)
          // strapHistory is the relation from Strap.pcbId -> PCB.id
          strapHistory: {
            select: {
              uid: true,
              status: true,
            },
            take: 1,
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    return { pcbs, total };
  }

  /**
   * Story 4.3: Update PCB history for assignment tracking
   */
  async appendHistory(
    pcbId: string,
    historyEntry: unknown,
    tx?: Prisma.TransactionClient
  ): Promise<PCB> {
    const client = (tx || this.prisma) as PrismaClient;

    // Fetch current PCB
    const pcb = await client.pCB.findUnique({
      where: { id: pcbId },
    });

    if (!pcb) {
      throw new Error(`PCB with id ${pcbId} not found`);
    }

    // Parse existing history
    const currentHistory = Array.isArray(pcb.history) ? pcb.history : [];
    const updatedHistory = [...currentHistory, historyEntry];

    // Update with new history
    return client.pCB.update({
      where: { id: pcbId },
      data: {
        history: updatedHistory as unknown as Prisma.InputJsonValue,
      },
      include: {
        component: true,
      },
    });
  }
}
