/**
 * Strap Completion Service
 * Story 4.5: Handles strap completion, quarantine, and finished inventory
 */

import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { Strap } from '@strap-tracker/shared/types';
import { formatStrapResponse } from './helpers/strap-formatting.helper';
import {
  broadcastStrapCompleted,
  broadcastStrapQuarantined,
} from './helpers/strap-websocket.helper';
import { deallocateComponents } from './helpers/strap-inventory.helper';
import {
  validateStrapNotCompleted,
  validateQualityCheck,
} from './helpers/strap-validation.helper';
import standingInventoryService from './standing-inventory.service';

/**
 * Story 4.5: Strap Completion and Inventory Entry - Task 4
 * Complete strap production and add to finished inventory (AC #1, #2, #3, #4, #5, #6)
 *
 * ENHANCED: Allows completion from any step position when QC is confirmed.
 * Component consumption happens during step moves (moveStrapToStep), not here.
 * When a card is moved from step 2 to step 9, all intermediate steps (2-8)
 * have their components consumed automatically. This provides flexibility
 * for technicians who may not move cards every single step.
 */
export async function completeStrap(
  uid: string,
  qualityCheckConfirmed: boolean,
  verifiedBy: string,
  notes?: string
): Promise<Strap> {
  try {
    // Validate quality check confirmation (AC #2)
    validateQualityCheck(qualityCheckConfirmed);

    // Use transaction for atomic operations
    const result = await prisma.$transaction(async (tx) => {
      // Fetch strap with workflow
      const strap = await tx.strap.findUnique({
        where: { uid },
        include: {
          workflow: true,
          pcb: true,
        },
      });

      if (!strap) {
        throw new AppError(`Strap with UID ${uid} not found`, 404, 'STRAP_NOT_FOUND');
      }

      // Validate strap can be completed
      validateStrapNotCompleted(strap);
      // NOTE: We no longer require the strap to be on the final step.
      // QC confirmation is sufficient. Component consumption happens during
      // moveStrapToStep - all skipped steps' components are consumed when moving.

      // Mark strap as Complete and set completedAt timestamp (AC #1)
      const now = new Date();
      const updatedStrap = await tx.strap.update({
        where: { uid },
        data: {
          status: 'Complete',
          completedAt: now,
          completedBy: verifiedBy,
          productionNotes: notes ? `${strap.productionNotes || ''}\n[COMPLETION] ${notes}`.trim() : strap.productionNotes,
        },
        include: {
          workflow: true,
          pcb: true,
        },
      });

      // Calculate completion metrics (AC #6)
      let completionMetrics;
      try {
        const { metricsService } = await import('./metrics.service');
        completionMetrics = await metricsService.calculateCompletionMetrics(updatedStrap);
      } catch (metricsError) {
        logger.warn('Failed to calculate completion metrics, using fallback', {
          strapUid: uid,
          error: metricsError instanceof Error ? metricsError.message : 'Unknown error',
        });
        // Fallback metrics if calculation fails
        completionMetrics = {
          totalDurationMs: updatedStrap.completedAt && updatedStrap.startedAt
            ? new Date(updatedStrap.completedAt).getTime() - new Date(updatedStrap.startedAt).getTime()
            : 0,
          stepDurations: [],
          resourcesConsumed: [],
          bottleneckSteps: [],
        };
      }

      // Create FinishedStrap record (AC #3, #4)
      await tx.finishedStrap.create({
        data: {
          strapUid: uid,
          completedAt: now,
          qualityVerifiedBy: verifiedBy,
          completionMetrics: completionMetrics as any, // JSON field
          componentSnapshot: updatedStrap.components as any, // Copy components at completion (AC #4)
          isAvailableForOrders: true, // Set availability (AC #5)
        },
      });

      // Update PCB status to 'InUse' if assigned
      if (updatedStrap.pcbId) {
        await tx.pCB.update({
          where: { id: updatedStrap.pcbId },
          data: {
            status: 'InUse',
            notes: `${updatedStrap.pcb?.notes || ''}\nCompleted in strap ${uid} at ${now.toISOString()}`.trim(),
          },
        });
      }

      // Story 4.5.3 ISSUE 3: Deallocate remaining unconsumed components
      // Get workflow and calculate unconsumed components
      const workflowSnapshot = strap.workflowSnapshot as any;
      // Handle both direct steps array and nested {steps: [...]} structure
      const stepsData = workflowSnapshot?.steps;
      const steps = Array.isArray(stepsData) ? stepsData : (stepsData?.steps || []);

      if (steps.length > 0) {
        const unconsumedComponents: { componentId: string; quantity: number }[] = [];
        const stepHistory = (strap.stepHistory as any[]) || [];

        // Check each step to find unconsumed components
        for (const step of steps) {
          const stepIndex = steps.indexOf(step);

          // Find this step in the history to check if it was actually completed
          const stepHistoryEntry = stepHistory.find((h: any) => h.stepIndex === stepIndex);
          const stepWasCompleted = stepHistoryEntry && stepHistoryEntry.completedAt && !stepHistoryEntry.skipped;

          // Deallocate components if:
          // 1. Step was never reached (stepIndex > currentStepIndex), OR
          // 2. Step was reached but not completed (skipped or bypassed), OR
          // 3. Step was completed but component set to not consume
          if (stepIndex > strap.currentStepIndex || !stepWasCompleted) {
            // Step was never executed or was skipped, deallocate all its components
            for (const req of step.requiredComponents || []) {
              if (req.componentId) {
                unconsumedComponents.push({
                  componentId: req.componentId,
                  quantity: req.quantity || 0,
                });
              }
            }
          } else {
            // Step was completed, but check for non-consumed components
            for (const req of step.requiredComponents || []) {
              if (req.componentId && !req.consumeOnComplete) {
                // Component was allocated but not consumed
                unconsumedComponents.push({
                  componentId: req.componentId,
                  quantity: req.quantity || 0,
                });
              }
            }
          }
        }

        // Deallocate unconsumed components
        if (unconsumedComponents.length > 0) {
          await deallocateComponents(unconsumedComponents, tx);
          logger.info('Deallocated unconsumed components on strap completion', {
            strapUid: uid,
            componentsCount: unconsumedComponents.length,
            components: unconsumedComponents,
          });
        }
      }

      logger.info('Strap completed successfully', {
        strapUid: uid,
        verifiedBy,
        completedAt: now,
        totalDuration: completionMetrics.totalDurationMs,
      });

      // Story 4.5.4: Auto-increment standing inventory for Published workflows (AC #7)
      // This happens after transaction commit to avoid blocking completion
      if (updatedStrap.workflow?.status === 'Published') {
        // Run async without awaiting to avoid blocking the completion response
        standingInventoryService.autoIncrementOnCompletion(
          updatedStrap.workflowId,
          updatedStrap.size,
          verifiedBy
        ).catch(error => {
          // Error is logged in the service, just log warning here
          logger.warn('Failed to auto-increment standing inventory after strap completion', {
            strapUid: uid,
            workflowId: updatedStrap.workflowId,
            error: error instanceof Error ? error.message : 'Unknown error'
          });
        });
      }

      return { updatedStrap, completionMetrics };
    });

    // Broadcast WebSocket event for completion (uses global broadcaster)
    await broadcastStrapCompleted(
      result.updatedStrap.workflowId,
      uid,
      verifiedBy,
      result.completionMetrics
    );

    // Return formatted strap
    return formatStrapResponse(result.updatedStrap);
  } catch (error) {
    logger.error('Error completing strap:', { uid, error });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to complete strap', 500, 'COMPLETION_TRANSACTION_FAILED');
  }
}

/**
 * Story 4.5: Quarantine strap due to quality issues (AC #7)
 */
export async function quarantineStrap(
  uid: string,
  reason: string,
  issueDescription: string,
  quarantinedBy: string,
  salvagedPcb?: boolean
): Promise<Strap> {
  try {
    // Use transaction for atomic operations
    const result = await prisma.$transaction(async (tx) => {
      // Fetch strap
      const strap = await tx.strap.findUnique({
        where: { uid },
        include: {
          pcb: true,
        },
      });

      if (!strap) {
        throw new AppError(`Strap with UID ${uid} not found`, 404, 'STRAP_NOT_FOUND');
      }

      // Check if already completed
      validateStrapNotCompleted(strap);

      // Mark strap as Complete with quarantine reason (AC #7)
      const now = new Date();
      const updatedStrap = await tx.strap.update({
        where: { uid },
        data: {
          status: 'Complete',
          completedAt: now,
          completedBy: quarantinedBy,
          scrapReason: `[QUARANTINED] ${reason}: ${issueDescription}`,
        },
        include: {
          pcb: true,
        },
      });

      // Calculate metrics even for quarantined straps
      const { metricsService } = await import('./metrics.service');
      const completionMetrics = await metricsService.calculateCompletionMetrics(updatedStrap);

      // Create FinishedStrap record with quarantine details (AC #7)
      await tx.finishedStrap.create({
        data: {
          strapUid: uid,
          completedAt: now,
          qualityVerifiedBy: quarantinedBy,
          completionMetrics: completionMetrics as any,
          componentSnapshot: updatedStrap.components as any,
          isAvailableForOrders: false, // Quarantined straps not available (AC #7)
          quarantineReason: `${reason}: ${issueDescription}`,
          quarantinedAt: now,
        },
      });

      // Update PCB status to 'Quarantined' if assigned
      if (updatedStrap.pcbId) {
        const pcbStatus = salvagedPcb ? 'Salvaged' : 'Quarantined';
        await tx.pCB.update({
          where: { id: updatedStrap.pcbId },
          data: {
            status: pcbStatus,
            quarantineReason: `${reason}: ${issueDescription}`,
            notes: `${updatedStrap.pcb?.notes || ''}\nQuarantined from strap ${uid} at ${now.toISOString()}`.trim(),
          },
        });
      }

      logger.warn('Strap quarantined', {
        strapUid: uid,
        reason,
        quarantinedBy,
        pcbSalvaged: salvagedPcb,
      });

      return updatedStrap;
    });

    // Broadcast WebSocket event for quarantine (uses global broadcaster)
    await broadcastStrapQuarantined(result.workflowId, uid, reason, issueDescription, quarantinedBy);

    // Return formatted strap
    return formatStrapResponse(result);
  } catch (error) {
    logger.error('Error quarantining strap:', { uid, error });
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Failed to quarantine strap', 500);
  }
}

/**
 * Story 4.5: Get finished inventory (AC #3, #5)
 * Note: Excludes straps with Shipped status (shipped straps are no longer in completed inventory)
 */
export async function getFinishedInventory(filters?: {
  startDate?: Date;
  endDate?: Date;
  productLine?: string;
  availableForOrders?: boolean;
  page?: number;
  limit?: number;
}): Promise<{
  items: any[];
  total: number;
  page: number;
  limit: number;
}> {
  try {
    const page = filters?.page || 1;
    const limit = filters?.limit || 50;
    const skip = (page - 1) * limit;

    // Build where clause
    const whereClause: any = {
      // Always exclude shipped straps from finished inventory
      strap: {
        status: { not: 'Shipped' },
      },
    };

    if (filters?.startDate || filters?.endDate) {
      whereClause.completedAt = {};
      if (filters.startDate) whereClause.completedAt.gte = filters.startDate;
      if (filters.endDate) whereClause.completedAt.lte = filters.endDate;
    }

    if (filters?.availableForOrders !== undefined) {
      whereClause.isAvailableForOrders = filters.availableForOrders;
    }

    if (filters?.productLine) {
      // Merge with existing strap filter
      whereClause.strap = {
        ...whereClause.strap,
        workflow: {
          productLine: filters.productLine,
        },
      };
    }

    // Fetch finished straps with pagination
    const [items, total] = await Promise.all([
      prisma.finishedStrap.findMany({
        where: whereClause,
        include: {
          strap: {
            include: {
              workflow: true,
            },
          },
        },
        orderBy: {
          completedAt: 'desc',
        },
        skip,
        take: limit,
      }),
      prisma.finishedStrap.count({ where: whereClause }),
    ]);

    logger.info('Finished inventory retrieved', {
      total,
      page,
      limit,
      filters,
    });

    return {
      items,
      total,
      page,
      limit,
    };
  } catch (error) {
    logger.error('Error retrieving finished inventory:', error);
    throw new AppError('Failed to retrieve finished inventory', 500);
  }
}
