import { PrismaClient, PCB, PCBStatus } from '@prisma/client';
import { PCBRepository } from '../repositories/pcb.repository';
import { PCBHistoryEntry, PCBWarning } from '@shared/types/pcb';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * Valid state transitions for PCB lifecycle
 */
type StateTransitionMap = {
  [K in PCBStatus]: PCBStatus[];
};

const VALID_TRANSITIONS: StateTransitionMap = {
  Unflashed: [PCBStatus.Flashed],
  Flashed: [PCBStatus.Available, PCBStatus.Failed],
  Available: [PCBStatus.Assigned],
  Assigned: [PCBStatus.InUse],
  InUse: [PCBStatus.Salvaged, PCBStatus.Quarantined],
  Salvaged: [PCBStatus.Assigned], // Can be reassigned with warning
  Failed: [], // Terminal state
  Quarantined: [], // Terminal state
};

/**
 * Service for PCB lifecycle state management and history tracking
 */
export class PCBLifecycleService {
  private pcbRepository: PCBRepository;
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
    this.pcbRepository = new PCBRepository(prisma);
  }

  /**
   * Validate if a state transition is allowed
   */
  validateTransition(currentState: PCBStatus, newState: PCBStatus): boolean {
    const allowedTransitions = VALID_TRANSITIONS[currentState];
    return allowedTransitions.includes(newState);
  }

  /**
   * Get display name for a username
   *
   * Since username is now the primary identifier, this either returns the
   * user's display name (if they have one set) or just the username itself.
   */
  private async getUserName(username: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { username },
      select: { name: true },
    });

    // Return display name if set, otherwise return the username
    return user?.name || username;
  }

  /**
   * Transition a PCB to a new state with validation and history tracking
   */
  async transitionPCBState(
    pcbId: string,
    newState: PCBStatus,
    userId: string,
    notes?: string,
    quarantineReason?: string,
    strapId?: string
  ): Promise<PCB> {
    try {
      // Fetch current PCB
      const pcb = await this.prisma.pCB.findUnique({
        where: { id: pcbId },
      });

      if (!pcb) {
        throw new AppError(`PCB with id ${pcbId} not found`, 404);
      }

      // Validate transition
      if (!this.validateTransition(pcb.status, newState)) {
        throw new AppError(
          `Invalid state transition: ${pcb.status} → ${newState}`,
          400
        );
      }

      // Validate quarantine reason if transitioning to Quarantined
      if (newState === PCBStatus.Quarantined && !quarantineReason) {
        throw new AppError('Quarantine reason is required', 400);
      }

      // Get user name for history
      const userName = await this.getUserName(userId);

      // Create history entry
      const historyEntry: PCBHistoryEntry = {
        timestamp: new Date().toISOString(),
        fromState: pcb.status,
        toState: newState,
        userId,
        userName,
        ...(strapId && { strapId }),
        ...(notes && { notes }),
      };

      // Use transaction to ensure atomicity of state + quarantine reason update
      const updatedPCB = await this.prisma.$transaction(async (tx) => {
        const pcbWithNewState = await this.pcbRepository.updateState(
          pcbId,
          newState,
          historyEntry,
          tx
        );

        // Update quarantine reason if applicable (within same transaction)
        if (newState === PCBStatus.Quarantined && quarantineReason) {
          return tx.pCB.update({
            where: { id: pcbId },
            data: { quarantineReason },
            include: { component: true },
          });
        }

        return pcbWithNewState;
      });

      logger.info('PCB state transitioned successfully', {
        pcbId,
        serialNumber: pcb.serialNumber,
        fromState: pcb.status,
        toState: newState,
        userId,
      });

      return updatedPCB;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Error transitioning PCB state', { error, pcbId, newState });
      throw new AppError('Failed to transition PCB state', 500);
    }
  }

  /**
   * Transition multiple PCBs to a new state
   * Returns successful and failed transitions
   */
  async bulkTransitionPCBState(
    pcbIds: string[],
    newState: PCBStatus,
    userId: string,
    notes?: string
  ): Promise<{
    successful: string[];
    failed: Array<{ id: string; reason: string }>;
  }> {
    const successful: string[] = [];
    const failed: Array<{ id: string; reason: string }> = [];

    // Fetch userName once before transaction (performance optimization)
    const userName = await this.getUserName(userId);

    // Use transaction to ensure atomicity
    try {
      await this.prisma.$transaction(async (tx) => {
        for (const pcbId of pcbIds) {
          try {
            // Fetch PCB
            const pcb = await tx.pCB.findUnique({
              where: { id: pcbId },
            });

            if (!pcb) {
              failed.push({ id: pcbId, reason: 'PCB not found' });
              continue;
            }

            // Validate transition
            if (!this.validateTransition(pcb.status, newState)) {
              failed.push({
                id: pcbId,
                reason: `Invalid transition: ${pcb.status} → ${newState}`,
              });
              continue;
            }

            // User name already fetched above (no redundant lookup)

            // Create history entry
            const historyEntry: PCBHistoryEntry = {
              timestamp: new Date().toISOString(),
              fromState: pcb.status,
              toState: newState,
              userId,
              userName,
              ...(notes && { notes }),
            };

            // Update PCB
            await this.pcbRepository.updateState(pcbId, newState, historyEntry, tx);
            successful.push(pcbId);
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            failed.push({ id: pcbId, reason: errorMessage });
          }
        }

        // If any failed, rollback transaction
        if (failed.length > 0) {
          throw new AppError('Some PCB transitions failed', 400);
        }
      });

      logger.info('Bulk PCB state transition completed', {
        successful: successful.length,
        failed: failed.length,
        newState,
        userId,
      });

      return { successful, failed };
    } catch (error) {
      // If transaction rolled back due to failures, return the results
      if (failed.length > 0) {
        logger.warn('Bulk PCB transition partially failed', {
          successful: successful.length,
          failed: failed.length,
        });
        return { successful: [], failed }; // All-or-nothing: return empty successful array
      }

      logger.error('Error in bulk PCB state transition', { error });
      throw new AppError('Failed to perform bulk state transition', 500);
    }
  }

  /**
   * Get PCB history
   */
  async getPCBHistory(pcbId: string): Promise<PCBHistoryEntry[]> {
    const pcb = await this.prisma.pCB.findUnique({
      where: { id: pcbId },
      select: { history: true },
    });

    if (!pcb) {
      throw new AppError(`PCB with id ${pcbId} not found`, 404);
    }

    return (pcb.history as unknown as PCBHistoryEntry[]) || [];
  }

  /**
   * Get warnings for PCB reuse (checks if PCB is salvaged and has previous strap assignments)
   */
  async getPCBWarnings(pcbId: string): Promise<PCBWarning> {
    const pcb = await this.prisma.pCB.findUnique({
      where: { id: pcbId },
      select: {
        status: true,
        history: true,
      },
    });

    if (!pcb) {
      throw new AppError(`PCB with id ${pcbId} not found`, 404);
    }

    // Check if PCB is salvaged
    if (pcb.status !== PCBStatus.Salvaged) {
      return {
        hasWarning: false,
        previousStraps: [],
        message: '',
      };
    }

    // Extract previous strap assignments from history
    const history = (pcb.history as unknown as PCBHistoryEntry[]) || [];
    const previousStraps = history
      .filter((entry) => entry.strapId)
      .map((entry) => entry.strapId!)
      .filter((strapId, index, self) => self.indexOf(strapId) === index); // Remove duplicates

    if (previousStraps.length === 0) {
      return {
        hasWarning: true,
        previousStraps: [],
        message: 'This PCB has been salvaged but has no previous strap assignments.',
      };
    }

    return {
      hasWarning: true,
      previousStraps,
      message: `This PCB was previously used in ${previousStraps.length} strap(s). Review history before reassignment.`,
    };
  }

  /**
   * Quarantine a PCB with a reason
   */
  async quarantinePCB(
    pcbId: string,
    reason: string,
    userId: string
  ): Promise<PCB> {
    if (!reason || reason.trim().length === 0) {
      throw new AppError('Quarantine reason is required', 400);
    }

    return this.transitionPCBState(
      pcbId,
      PCBStatus.Quarantined,
      userId,
      `Quarantined: ${reason}`,
      reason
    );
  }

  /**
   * Query PCBs by state
   */
  async getPCBsByState(state: PCBStatus): Promise<PCB[]> {
    return this.pcbRepository.findByState(state);
  }

  /**
   * Query PCBs by multiple states
   */
  async getPCBsByStates(states: PCBStatus[]): Promise<PCB[]> {
    return this.pcbRepository.findByStates(states);
  }

  /**
   * Search quarantined PCBs by reason
   */
  async searchQuarantinedPCBs(searchTerm?: string): Promise<PCB[]> {
    return this.pcbRepository.findQuarantined(searchTerm);
  }

  /**
   * Story 2.6: Record PCB test result
   * - Validates PCB is in Flashed state with Pending testStatus
   * - Sets testStatus to Pass or Fail
   * - Transitions status to Available (Pass) or Failed (Fail)
   * - Sets testedAt and testedBy
   * - Records in PCB history
   */
  async recordTestResult(
    pcbId: string,
    result: 'Pass' | 'Fail',
    userId: string,
    notes?: string
  ): Promise<PCB> {
    try {
      // Fetch current PCB
      const pcb = await this.prisma.pCB.findUnique({
        where: { id: pcbId },
        include: { component: true },
      });

      if (!pcb) {
        throw new AppError(`PCB with id ${pcbId} not found`, 404);
      }

      // Validate PCB is in Flashed state
      if (pcb.status !== PCBStatus.Flashed) {
        throw new AppError(
          `PCB must be in Flashed state to record test result. Current state: ${pcb.status}`,
          400
        );
      }

      // Validate testStatus is Pending
      if (pcb.testStatus !== 'Pending') {
        throw new AppError(
          `PCB test status must be Pending to record test result. Current testStatus: ${pcb.testStatus}`,
          400
        );
      }

      // Determine new status based on test result
      const newStatus = result === 'Pass' ? PCBStatus.Available : PCBStatus.Failed;

      // Get user name for history
      const userName = await this.getUserName(userId);

      // Create history entry with test result info
      const historyEntry: PCBHistoryEntry = {
        timestamp: new Date().toISOString(),
        fromState: pcb.status,
        toState: newStatus,
        userId,
        userName,
        notes: notes ? `Test ${result}: ${notes}` : `Test ${result}`,
      };

      // Update PCB in a transaction
      const updatedPCB = await this.prisma.$transaction(async (tx) => {
        // Parse existing history
        const currentHistory = Array.isArray(pcb.history) ? pcb.history : [];
        const updatedHistory = [...currentHistory, historyEntry];

        // Update PCB with new status, testStatus, testedAt, testedBy, and history
        return tx.pCB.update({
          where: { id: pcbId },
          data: {
            status: newStatus,
            testStatus: result,
            testedAt: new Date(),
            testedBy: userName, // Store username for display
            history: updatedHistory as any,
          },
          include: { component: true },
        });
      });

      logger.info('PCB test result recorded successfully', {
        pcbId,
        serialNumber: pcb.serialNumber,
        result,
        newStatus,
        userName,
      });

      return updatedPCB;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Error recording PCB test result', { error, pcbId, result });
      throw new AppError('Failed to record PCB test result', 500);
    }
  }

  /**
   * Get all PCBs with pagination, sorting, and filtering
   */
  async getAllPCBsPaginated(options: {
    page?: number;
    limit?: number;
    sortBy?: 'createdAt' | 'serialNumber' | 'status' | 'firmwareVersion' | 'testStatus';
    sortOrder?: 'asc' | 'desc';
    status?: PCBStatus;
    statuses?: PCBStatus[];
    search?: string;
    componentId?: string;
    testStatus?: 'Pending' | 'Pass' | 'Fail';
  }): Promise<{ pcbs: PCB[]; total: number; page: number; limit: number; totalPages: number }> {
    const { page = 1, limit = 25 } = options;
    const { pcbs, total } = await this.pcbRepository.findAllPaginated(options);

    return {
      pcbs,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
