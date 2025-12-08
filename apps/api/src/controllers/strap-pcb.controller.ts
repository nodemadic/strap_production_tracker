/**
 * Strap PCB Controller
 * Story 4.3: PCB Assignment Operations
 * Handles PCB assignment to straps (single and bulk)
 *
 * Story 6.5.1: Updated to use WebSocketBroadcaster abstraction
 */

import { Request, Response, NextFunction } from 'express';
import {
  PCBAssignmentSchema,
  BulkPCBAssignmentSchema,
} from '@shared/schemas/strap.schema';
import {
  assignPCB as assignPCBService,
  scrapStrap,
  getByIdForUpdate,
} from '../services/strap.service';
import { PCBService } from '../services/pcb.service';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { prisma } from '../utils/prisma';
import { getBroadcaster } from '../websocket/broadcaster-factory';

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
    const userId = (req as any).user?.username || (req as any).user?.email;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Initialize PCB service
    const pcbService = new PCBService(prisma);

    // Use transaction for atomic operation
    const result = await prisma.$transaction(async (tx) => {
      // Get strap with lock
      const strap = await getByIdForUpdate(uid, tx);

      // Validate workflowSnapshot structure
      if (!strap.workflowSnapshot || typeof strap.workflowSnapshot !== 'object') {
        throw new AppError('Invalid strap workflow snapshot', 500);
      }

      const workflowSnapshot = strap.workflowSnapshot as any;
      if (!Array.isArray(workflowSnapshot.steps) || workflowSnapshot.steps.length === 0) {
        throw new AppError('Invalid workflow snapshot: missing steps', 500);
      }

      // Validate strap is at PCBAssignment step
      const currentStep = workflowSnapshot.steps[strap.currentStepIndex];
      if (!currentStep) {
        throw new AppError(`Invalid step index: ${strap.currentStepIndex}`, 500);
      }

      if (currentStep.type !== 'PCBAssignment') {
        throw new AppError('Current step does not require PCB assignment', 400);
      }

      // Get PCB and check availability
      const pcb = await pcbService.findBySerial(pcbSerialNumber, tx);
      if (!pcb) {
        throw new AppError(`PCB ${pcbSerialNumber} not found`, 404);
      }

      // Check conflict first (before general availability check)
      let handledForceScrap = false;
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
          handledForceScrap = true;
          // After scrapping, the PCB will be made available by the scrapStrap function
        }
      }

      // Check if PCB is available (skip if we just handled a force scrap)
      if (!handledForceScrap && !['Available', 'Salvaged'].includes(pcb.status)) {
        throw new AppError(
          `PCB ${pcbSerialNumber} not available (status: ${pcb.status})`,
          400
        );
      }

      if (pcb.testStatus !== 'Pass') {
        throw new AppError(`PCB ${pcbSerialNumber} has not passed testing`, 400);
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

    // Broadcast WebSocket event (uses global broadcaster)
    const broadcaster = getBroadcaster();
    if (broadcaster) {
      await broadcaster.broadcastToRoom(`workflow:${result.strap.workflowId}`, 'strap.pcb_assigned', {
        type: 'strap.pcb_assigned',
        strapUid: result.strap.uid,
        pcbSerialNumber: result.pcb.serialNumber,
        workflowId: result.strap.workflowId,
        pcb: result.pcb, // Include full PCB data for UI update
        userId,
      });
    }

    logger.info(`PCB ${result.pcb.serialNumber} assigned to strap ${uid} by user ${userId}`);

    res.status(200).json({
      success: true,
      data: result,
      error: null,
    });
  } catch (error: any) {
    // Handle conflict error specially to preserve details
    if (error.message === 'PCB_CONFLICT') {
      res.status(409).json({
        success: false,
        data: null,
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

    // Validate no duplicate PCB serial numbers in the request
    const serialNumbers = assignments.map((a: any) => a.pcbSerialNumber);
    const uniqueSerials = new Set(serialNumbers);
    if (uniqueSerials.size !== serialNumbers.length) {
      throw new AppError('Duplicate PCB serial numbers detected in request', 400);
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
        continue;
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

          // Broadcast WebSocket event (uses global broadcaster)
          const broadcaster = getBroadcaster();
          if (broadcaster) {
            await broadcaster.broadcastToRoom(`workflow:${strap.workflowId}`, 'strap.pcb_assigned', {
              type: 'strap.pcb_assigned',
              strapUid: strap.uid,
              pcbSerialNumber,
              workflowId: strap.workflowId,
              userId,
            });
          }
        }
      });
    }

    logger.info(`Bulk PCB assignment completed: ${successful.length} successful, ${failed.length} failed`);

    // Determine status code based on results
    const statusCode = failed.length > 0 && successful.length > 0 ? 207 : 200;

    res.status(statusCode).json({
      success: true,
      data: {
        successful,
        failed,
        totalProcessed: successful.length + failed.length,
      },
      error: null,
    });
  } catch (error) {
    next(error);
  }
}
