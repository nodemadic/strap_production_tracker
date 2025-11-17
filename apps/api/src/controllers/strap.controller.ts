/**
 * Strap Controller
 * Story 4.1: Kanban Board Interface - Task 2
 * Story 4.2: Strap Creation and Initialization
 */

import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { kanbanFiltersSchema, moveStrapSchema } from '../schemas/strap.schema';
import {
  StrapCreateSchema,
  StrapCreateBatchSchema,
  PCBAssignmentSchema,
  BulkPCBAssignmentSchema,
} from '@shared/schemas/strap.schema';
import {
  getKanbanData,
  moveStrapToStep,
  createStrap,
  createStrapBatch,
  assignPCB as assignPCBService,
  scrapStrap,
  bulkScrapStraps,
  unscrapStrap,
  getByIdForUpdate,
  getWebSocketServer,
  completeStep,
  blockStrap,
  unblockStrap,
  skipStep,
  undoStep,
  completeStrap as completeStrapService,
  quarantineStrap as quarantineStrapService,
  getFinishedInventory as getFinishedInventoryService
} from '../services/strap.service';
import { PCBService } from '../services/pcb.service';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { prisma } from '../utils/prisma';
import {
  broadcastStepCompleted,
  broadcastStrapBlocked,
  broadcastStrapUnblocked,
  broadcastStepSkipped,
  broadcastStepUndone
} from '../websocket/handlers';
import {
  completeStepSchema,
  blockStrapSchema,
  unblockStrapSchema,
  skipStepSchema,
  undoStepSchema,
  completeStrapSchema,
  quarantineStrapSchema,
  scrapStrapSchema,
  bulkScrapSchema,
  unscrapStrapSchema
} from '../schemas/strap.schema';

/**
 * GET /straps/kanban/:workflowId
 * Task 2: AC #1, #2, #6
 * Retrieve kanban board data with filtering
 */
export async function getKanbanDataHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { workflowId } = req.params;

    // Validate UUID format
    if (!workflowId.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      throw new AppError('Invalid workflow ID format', 400);
    }

    // Validate query parameters
    const parsedFilters = kanbanFiltersSchema.parse(req.query);

    const kanbanData = await getKanbanData(workflowId, parsedFilters as any);

    res.json(kanbanData);
  } catch (error) {
    if (error instanceof z.ZodError) {
      logger.error('Kanban filters validation error:', error.errors);
      next(new AppError('Invalid filter parameters', 400));
    } else {
      next(error);
    }
  }
}

/**
 * POST /straps/:uid/move
 * Task 3: AC #3
 * Move strap to different workflow step
 */
export async function moveStrapHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { uid } = req.params;
    const userId = (req as any).user?.id;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Validate request body
    const { toStep, notes } = moveStrapSchema.parse(req.body);

    const result = await moveStrapToStep(uid, toStep, notes, userId);

    res.json(result);
  } catch (error) {
    if (error instanceof z.ZodError) {
      logger.error('Move strap validation error:', error.errors);
      next(new AppError('Invalid move request', 400));
    } else {
      next(error);
    }
  }
}

/**
 * POST /straps
 * Story 4.2 - AC #1, #2, #3, #5, #6, #7
 * Create a new strap
 */
export async function create(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = StrapCreateSchema.safeParse(req.body);

    if (!validationResult.success) {
      throw new AppError(
        `Validation failed: ${validationResult.error.errors.map((e: any) => e.message).join(', ')}`,
        400
      );
    }

    const data = validationResult.data;
    const userId = (req as any).user?.id;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Create strap
    const strap = await createStrap(data, userId);

    logger.info(`Strap ${strap.uid} created via API by user ${userId}`);

    res.status(201).json(strap);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /straps/batch
 * Story 4.2 - AC #4, #5
 * Create multiple straps in a batch
 */
export async function createBatchHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = StrapCreateBatchSchema.safeParse(req.body);

    if (!validationResult.success) {
      throw new AppError(
        `Validation failed: ${validationResult.error.errors.map((e: any) => e.message).join(', ')}`,
        400
      );
    }

    const data = validationResult.data;
    const userId = (req as any).user?.id;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Create strap batch
    const result = await createStrapBatch(data, userId);

    logger.info(`Batch created ${result.totalCreated} straps via API by user ${userId}`);

    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /straps/:uid/assign-pcb
 * Story 4.3: Assign PCB to strap with conflict detection
 */
export async function assignPCBHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { uid } = req.params;

    // Validate request body
    const validationResult = PCBAssignmentSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        `Validation failed: ${validationResult.error.errors.map((e: any) => e.message).join(', ')}`,
        400
      );
    }

    const { pcbSerialNumber, notes, forceScrap, scrapReason } = validationResult.data;
    const userId = (req as any).user?.id;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Initialize PCB service
    const pcbService = new PCBService(prisma);

    // Use transaction for atomic operation
    const result = await prisma.$transaction(async (tx) => {
      // Get strap with lock
      const strap = await getByIdForUpdate(uid, tx);

      // Validate strap is at PCBAssignment step
      const currentStep = strap.workflowSnapshot.steps[strap.currentStepIndex];
      if (currentStep.stepType !== 'PCBAssignment') {
        throw new AppError('Current step does not require PCB assignment', 400);
      }

      // Get PCB and check availability
      const pcb = await pcbService.findBySerial(pcbSerialNumber, tx);
      if (!pcb) {
        throw new AppError(`PCB ${pcbSerialNumber} not found`, 404);
      }

      // Check if PCB is available
      if (!['Available', 'Salvaged'].includes(pcb.status)) {
        throw new AppError(
          `PCB ${pcbSerialNumber} not available (status: ${pcb.status})`,
          400
        );
      }

      if (pcb.testStatus !== 'Pass') {
        throw new AppError(`PCB ${pcbSerialNumber} has not passed testing`, 400);
      }

      // Check conflict
      if (pcb.currentStrapId && pcb.status === 'Assigned') {
        if (!forceScrap) {
          // Return conflict for frontend to handle
          const conflictStrap = await tx.strap.findUnique({
            where: { uid: pcb.currentStrapId },
          });

          const error: any = new AppError('PCB_CONFLICT', 409);
          error.details = {
            pcbSerialNumber,
            conflictingStrapUid: conflictStrap?.uid,
            conflictingStrapStatus: conflictStrap?.status,
          };
          throw error;
        } else {
          // Auto-scrap conflicting strap
          if (!scrapReason) {
            throw new AppError('Scrap reason required when force scrap is true', 400);
          }
          await scrapStrap(pcb.currentStrapId, scrapReason, true, userId, undefined, undefined, tx);
        }
      }

      // Check compatibility
      const strapComponentIds = strap.components.map((c: any) => c.componentId);
      const compatible = await pcbService.checkCompatibility(
        pcb.componentId,
        strapComponentIds,
        tx
      );

      if (!compatible) {
        throw new AppError('PCB incompatible with strap components', 400);
      }

      // Assign PCB
      const result = await assignPCBService(
        uid,
        {
          pcbSerialNumber: pcbSerialNumber,
          notes,
          forceScrap
        },
        userId,
        tx
      );

      return result;
    });

    // Broadcast WebSocket event
    const io = getWebSocketServer();
    if (io) {
      const room = `workflow:${result.strap.workflowId}`;
      io.to(room).emit('strap.pcb_assigned', {
        type: 'strap.pcb_assigned',
        strapUid: result.strap.uid,
        pcbSerialNumber: result.pcb.serialNumber,
        pcb: result.pcb, // Include full PCB data for UI update
        userId,
      });
    }

    logger.info(`PCB ${result.pcb.serialNumber} assigned to strap ${uid} by user ${userId}`);

    res.status(200).json(result);
  } catch (error: any) {
    // Handle conflict error specially to preserve details
    if (error.message === 'PCB_CONFLICT') {
      res.status(409).json({
        error: {
          code: 'PCB_CONFLICT',
          message: `PCB is already assigned to another strap`,
          details: error.details,
        },
      });
      return;
    }
    next(error);
  }
}

/**
 * POST /straps/batch/assign-pcbs
 * Story 4.3: Bulk assign PCBs to multiple straps
 */
export async function bulkAssignPCBsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = BulkPCBAssignmentSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        `Validation failed: ${validationResult.error.errors.map((e: any) => e.message).join(', ')}`,
        400
      );
    }

    const { assignments } = validationResult.data;
    const userId = (req as any).user?.id;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    const pcbService = new PCBService(prisma);
    const successful: Array<{ strapUid: string; pcbSerialNumber: string }> = [];
    const failed: Array<{ strapUid: string; pcbSerialNumber: string; reason: string }> = [];

    // Validate all PCBs exist and are available BEFORE transaction
    for (const assignment of assignments) {
      const pcb = await pcbService.findBySerial(assignment.pcbSerialNumber);
      if (!pcb) {
        failed.push({
          ...assignment,
          reason: `PCB ${assignment.pcbSerialNumber} not found`,
        });
        continue;
      }

      if (!['Available', 'Salvaged'].includes(pcb.status)) {
        failed.push({
          ...assignment,
          reason: `PCB ${assignment.pcbSerialNumber} not available (status: ${pcb.status})`,
        });
        continue;
      }

      if (pcb.testStatus !== 'Pass') {
        failed.push({
          ...assignment,
          reason: `PCB ${assignment.pcbSerialNumber} has not passed testing`,
        });
      }
    }

    // Filter to only process assignments that passed validation
    const validAssignments = assignments.filter(
      (a: any) => !failed.some((f: any) => f.strapUid === a.strapUid)
    );

    // Process valid assignments - validate first, then execute atomically
    if (validAssignments.length > 0) {
      // Additional validation pass within transaction context
      const finalValidAssignments: Array<{
        strapUid: string;
        pcbSerialNumber: string;
        pcbId: string;
        strap: any;
      }> = [];

      await prisma.$transaction(async (tx) => {
        // First pass: validate all assignments can proceed
        for (const assignment of validAssignments) {
          try {
            // Get strap with lock
            const strap = await getByIdForUpdate(assignment.strapUid, tx);

            // Validate step type
            const currentStep = strap.workflowSnapshot.steps[strap.currentStepIndex];
            if (currentStep.type !== 'PCBAssignment') {
              failed.push({
                ...assignment,
                reason: 'Current step does not require PCB assignment',
              });
              continue;
            }

            // Get PCB
            const pcb = await pcbService.findBySerial(assignment.pcbSerialNumber, tx);
            if (!pcb) {
              failed.push({
                ...assignment,
                reason: `PCB ${assignment.pcbSerialNumber} not found`,
              });
              continue;
            }

            // Check if PCB is still available (could have changed since pre-validation)
            if (!['Available', 'Salvaged'].includes(pcb.status)) {
              failed.push({
                ...assignment,
                reason: `PCB ${assignment.pcbSerialNumber} no longer available`,
              });
              continue;
            }

            finalValidAssignments.push({ ...assignment, pcbId: pcb.id, strap });
          } catch (error: any) {
            failed.push({
              ...assignment,
              reason: error.message || 'Validation failed',
            });
          }
        }

        // Second pass: execute all valid assignments atomically
        // If any assignment fails here, entire transaction rolls back
        for (const assignment of finalValidAssignments) {
          const { strapUid, pcbSerialNumber, strap } = assignment as any;

          // Assign PCB (will throw on error, causing rollback)
          await assignPCBService(strapUid, { pcbSerialNumber, notes: undefined }, userId, tx);

          successful.push({ strapUid, pcbSerialNumber });

          // Broadcast WebSocket event (after successful assignment)
          const io = getWebSocketServer();
          if (io) {
            const room = `workflow:${strap.workflowId}`;
            io.to(room).emit('strap.pcb_assigned', {
              type: 'strap.pcb_assigned',
              strapUid: strap.uid,
              pcbSerialNumber,
              userId,
            });
          }
        }
      });
    }

    logger.info(`Bulk PCB assignment completed: ${successful.length} successful, ${failed.length} failed`);

    res.status(200).json({
      successful,
      failed,
      totalProcessed: successful.length + failed.length,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /straps/:uid/complete-step
 * Story 4.4: Production Step Execution - AC #1, #2, #3
 * Complete current step with automatic resource consumption
 */
export async function completeStepHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { uid } = req.params;

    // Validate request body
    const validationResult = completeStepSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        `Validation failed: ${validationResult.error.errors.map((e: any) => e.message).join(', ')}`,
        400
      );
    }

    const { notes, consumptionOverrides } = validationResult.data;
    const userId = (req as any).user?.id;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Complete step
    const strap = await completeStep(uid, notes, consumptionOverrides, userId);

    // Broadcast WebSocket event
    const io = getWebSocketServer();
    if (io) {
      const stepHistory = strap.stepHistory as any[];
      const lastEntry = stepHistory[stepHistory.length - 1];

      broadcastStepCompleted(io, strap.workflowId, {
        type: 'strap.step.completed',
        strapUid: strap.uid,
        stepIndex: lastEntry?.stepIndex || 0,
        duration: lastEntry?.duration || 0,
        notes: notes,
        completedBy: userId,
        timestamp: new Date()
      });
    }

    logger.info(`Step completed for strap ${uid} by user ${userId}`);

    res.status(200).json(strap);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /straps/:uid/block
 * Story 4.4: Production Step Execution - AC #4
 * Block strap with reason
 */
export async function blockStrapHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { uid } = req.params;

    // Validate request body
    const validationResult = blockStrapSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        `Validation failed: ${validationResult.error.errors.map((e: any) => e.message).join(', ')}`,
        400
      );
    }

    const { reason } = validationResult.data;
    const userId = (req as any).user?.id;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Block strap
    const strap = await blockStrap(uid, reason, userId);

    // Broadcast WebSocket event
    const io = getWebSocketServer();
    if (io) {
      broadcastStrapBlocked(io, strap.workflowId, {
        type: 'strap.blocked',
        strapUid: strap.uid,
        reason,
        blockedBy: userId,
        timestamp: new Date()
      });
    }

    logger.info(`Strap ${uid} blocked by user ${userId}. Reason: ${reason}`);

    res.status(200).json(strap);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /straps/:uid/unblock
 * Story 4.4: Production Step Execution - AC #4
 * Unblock strap
 */
export async function unblockStrapHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { uid } = req.params;

    // Validate request body
    const validationResult = unblockStrapSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        `Validation failed: ${validationResult.error.errors.map((e: any) => e.message).join(', ')}`,
        400
      );
    }

    const { notes } = validationResult.data;
    const userId = (req as any).user?.id;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Unblock strap
    const strap = await unblockStrap(uid, notes, userId);

    // Broadcast WebSocket event
    const io = getWebSocketServer();
    if (io) {
      broadcastStrapUnblocked(io, strap.workflowId, {
        type: 'strap.unblocked',
        strapUid: strap.uid,
        notes,
        unblockedBy: userId,
        timestamp: new Date()
      });
    }

    logger.info(`Strap ${uid} unblocked by user ${userId}`);

    res.status(200).json(strap);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /straps/:uid/skip-step
 * Story 4.4: Production Step Execution - AC #5
 * Skip step (Engineer/Admin only)
 */
export async function skipStepHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { uid } = req.params;

    // Validate request body
    const validationResult = skipStepSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        `Validation failed: ${validationResult.error.errors.map((e: any) => e.message).join(', ')}`,
        400
      );
    }

    const { reason } = validationResult.data;
    const userId = (req as any).user?.id;
    const userRole = (req as any).user?.role;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Authorization check (Engineer or Admin only)
    if (!['Engineer', 'Admin'].includes(userRole)) {
      throw new AppError('Skip step operation requires Engineer or Admin role', 403);
    }

    // Skip step
    const strap = await skipStep(uid, reason, userId, userRole);

    // Broadcast WebSocket event
    const io = getWebSocketServer();
    if (io) {
      broadcastStepSkipped(io, strap.workflowId, {
        type: 'strap.step.skipped',
        strapUid: strap.uid,
        stepIndex: strap.currentStepIndex - 1, // Step was already advanced
        reason,
        skippedBy: userId,
        timestamp: new Date()
      });
    }

    logger.info(`Step skipped for strap ${uid} by user ${userId}. Reason: ${reason}`);

    res.status(200).json(strap);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /straps/:uid/undo-step
 * Story 4.4: Production Step Execution - AC #6
 * Undo last step within time window
 */
export async function undoStepHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { uid } = req.params;

    // Validate request body
    const validationResult = undoStepSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new AppError(
        `Validation failed: ${validationResult.error.errors.map((e: any) => e.message).join(', ')}`,
        400
      );
    }

    const { reason } = validationResult.data;
    const userId = (req as any).user?.id;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Get strap current state for event
    const strapBefore = await prisma.strap.findUnique({
      where: { uid },
      select: { currentStepIndex: true, workflowId: true }
    });

    if (!strapBefore) {
      throw new AppError(`Strap ${uid} not found`, 404);
    }

    const fromStepIndex = strapBefore.currentStepIndex;

    // Undo step
    const strap = await undoStep(uid, reason, userId);

    // Broadcast WebSocket event
    const io = getWebSocketServer();
    if (io) {
      broadcastStepUndone(io, strap.workflowId, {
        type: 'strap.step.undone',
        strapUid: strap.uid,
        fromStepIndex,
        toStepIndex: strap.currentStepIndex,
        reason,
        undoneBy: userId,
        timestamp: new Date()
      });
    }

    logger.info(`Step undone for strap ${uid} by user ${userId}. Reason: ${reason}`);

    res.status(200).json(strap);
  } catch (error) {
    next(error);
  }
}

/**
 * Story 4.5: Strap Completion and Inventory Entry - Task 6
 * POST /straps/:uid/complete
 * Complete strap production and add to finished inventory (AC #1, #2, #3, #4)
 */
export async function completeStrap(req: Request, res: Response, next: NextFunction) {
  try {
    const { uid } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new AppError('User authentication required', 401);
    }

    // Validate request body
    const validatedData = completeStrapSchema.parse(req.body);

    logger.info(`Completing strap ${uid} by user ${userId}`);

    // Complete strap
    const strap = await completeStrapService(
      uid,
      validatedData.qualityCheckConfirmed,
      validatedData.verifiedBy || userId,
      validatedData.notes
    );

    logger.info(`Strap ${uid} completed successfully by user ${userId}`);

    res.status(200).json(strap);
  } catch (error) {
    next(error);
  }
}

/**
 * Story 4.5: POST /straps/:uid/quarantine
 * Quarantine strap due to quality issues (AC #7)
 */
export async function quarantineStrap(req: Request, res: Response, next: NextFunction) {
  try {
    const { uid } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new AppError('User authentication required', 401);
    }

    // Validate request body
    const validatedData = quarantineStrapSchema.parse(req.body);

    logger.warn(`Quarantining strap ${uid} by user ${userId}. Reason: ${validatedData.reason}`);

    // Quarantine strap
    const strap = await quarantineStrapService(
      uid,
      validatedData.reason,
      validatedData.issueDescription,
      validatedData.quarantinedBy || userId,
      validatedData.salvagedPcb
    );

    logger.warn(`Strap ${uid} quarantined successfully by user ${userId}`);

    res.status(200).json(strap);
  } catch (error) {
    next(error);
  }
}

/**
 * Story 4.5: GET /straps/finished
 * Get finished inventory with filtering (AC #3, #5)
 */
export async function getFinishedInventory(req: Request, res: Response, next: NextFunction) {
  try {
    const filters = {
      startDate: req.query.startDate ? new Date(req.query.startDate as string) : undefined,
      endDate: req.query.endDate ? new Date(req.query.endDate as string) : undefined,
      productLine: req.query.productLine as string | undefined,
      availableForOrders: req.query.availableForOrders === 'true' ? true : req.query.availableForOrders === 'false' ? false : undefined,
      page: req.query.page ? parseInt(req.query.page as string) : undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
    };

    logger.info('Retrieving finished inventory with filters', filters);

    const result = await getFinishedInventoryService(filters);

    logger.info(`Finished inventory retrieved: ${result.total} items`);

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * Story 4.6: POST /straps/:uid/scrap
 * Scrap a strap with optional salvage operations (AC #1, #2, #3, #4, #5, #7)
 */
export async function scrapStrapHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { uid } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new AppError('User authentication required', 401);
    }

    // Validate request body
    const validatedData = scrapStrapSchema.parse(req.body);

    logger.warn(`Scrapping strap ${uid} by user ${userId}. Reason: ${validatedData.reason}`);

    // Scrap strap with salvage options
    const strap = await scrapStrap(
      uid,
      validatedData.reason,
      validatedData.salvagePCB,
      userId,
      validatedData.salvageComponents,
      validatedData.notes
    );

    logger.info(`Strap ${uid} scrapped successfully by user ${userId}`);

    res.status(200).json(strap);
  } catch (error) {
    next(error);
  }
}

/**
 * Story 4.6: POST /straps/bulk-scrap
 * Bulk scrap multiple straps (AC #6)
 */
export async function bulkScrapHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.id;

    if (!userId) {
      throw new AppError('User authentication required', 401);
    }

    // Validate request body
    const validatedData = bulkScrapSchema.parse(req.body);

    logger.warn(`Bulk scrapping ${validatedData.strapUids.length} straps by user ${userId}. Reason: ${validatedData.reason}`);

    // Bulk scrap straps
    const result = await bulkScrapStraps(
      validatedData.strapUids,
      validatedData.reason,
      validatedData.salvagePCB,
      userId,
      validatedData.notes
    );

    logger.info(`Bulk scrap completed by user ${userId}: ${result.successCount} successful, ${result.failureCount} failed`);

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * Story 4.6: POST /straps/:uid/unscrap
 * Reverse a scrap operation within time window (AC #7)
 */
export async function unscrapStrapHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { uid } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new AppError('User authentication required', 401);
    }

    // Validate request body
    const validatedData = unscrapStrapSchema.parse(req.body);

    logger.info(`Unscrapping strap ${uid} by user ${userId}. Reason: ${validatedData.reason}`);

    // Unscrap strap
    const strap = await unscrapStrap(uid, validatedData.reason, userId);

    logger.info(`Strap ${uid} unscrapped successfully by user ${userId}`);

    res.status(200).json(strap);
  } catch (error) {
    next(error);
  }
}
