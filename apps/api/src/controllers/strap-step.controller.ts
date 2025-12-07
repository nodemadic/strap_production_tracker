/**
 * Strap Step Controller
 * Story 4.4: Production Step Execution
 * Handles step operations (complete, block, unblock, skip, undo)
 *
 * Story 6.5.1: Updated to use WebSocketBroadcaster abstraction
 */

import { Request, Response, NextFunction } from 'express';
import {
  completeStep,
  blockStrap,
  unblockStrap,
  skipStep,
  undoStep,
} from '../services/strap.service';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { prisma } from '../utils/prisma';
import { getBroadcaster } from '../websocket/broadcaster-factory';
import {
  completeStepSchema,
  blockStrapSchema,
  unblockStrapSchema,
  skipStepSchema,
  undoStepSchema,
} from '../schemas/strap.schema';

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

    // Broadcast WebSocket event (uses global broadcaster)
    const broadcaster = getBroadcaster();
    if (broadcaster) {
      const stepHistory = strap.stepHistory as any[];
      const lastEntry = stepHistory[stepHistory.length - 1];

      await broadcaster.broadcastToRoom(`workflow:${strap.workflowId}`, 'strap.step.completed', {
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

    // Broadcast WebSocket event (uses global broadcaster)
    const broadcaster = getBroadcaster();
    if (broadcaster) {
      await broadcaster.broadcastToRoom(`workflow:${strap.workflowId}`, 'strap.blocked', {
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

    // Broadcast WebSocket event (uses global broadcaster)
    const broadcaster = getBroadcaster();
    if (broadcaster) {
      await broadcaster.broadcastToRoom(`workflow:${strap.workflowId}`, 'strap.unblocked', {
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

    // Broadcast WebSocket event (uses global broadcaster)
    const broadcaster = getBroadcaster();
    if (broadcaster) {
      await broadcaster.broadcastToRoom(`workflow:${strap.workflowId}`, 'strap.step.skipped', {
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

    // Broadcast WebSocket event (uses global broadcaster)
    const broadcaster = getBroadcaster();
    if (broadcaster) {
      await broadcaster.broadcastToRoom(`workflow:${strap.workflowId}`, 'strap.step.undone', {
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
 * POST /straps/:uid/change-status
 * Story 4.5.3 Dev Note ISSUE 1: Direct Status Change
 * Allows direct modification of strap status with audit logging
 */
export async function changeStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { uid } = req.params;
    const { newStatus, reason } = req.body;
    const userId = (req as any).user?.id;

    if (!userId) {
      throw new AppError('User not authenticated', 401);
    }

    // Validate status value
    const validStatuses = ['Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped'];
    if (!validStatuses.includes(newStatus)) {
      throw new AppError(`Invalid status: ${newStatus}. Must be one of: ${validStatuses.join(', ')}`, 400);
    }

    // Reason is optional, provide default if not given
    const changeReason = reason && typeof reason === 'string' && reason.trim().length > 0
      ? reason.trim()
      : 'Status manually changed';

    // Get current strap state
    const strapBefore = await prisma.strap.findUnique({
      where: { uid },
      select: { status: true, workflowId: true, workflowSnapshot: true }
    });

    if (!strapBefore) {
      throw new AppError(`Strap ${uid} not found`, 404);
    }

    const previousStatus = strapBefore.status;

    // Build the audit log entry
    const auditEntry = `[Status Change] ${changeReason} (Changed from ${previousStatus} to ${newStatus} by user ${userId} at ${new Date().toISOString()})`;

    // Get current notes
    const currentStrap = await prisma.strap.findUnique({
      where: { uid },
      select: { productionNotes: true }
    });

    // Append to existing notes or create new
    const updatedNotes = currentStrap?.productionNotes
      ? `${currentStrap.productionNotes}\n${auditEntry}`
      : auditEntry;

    // Update strap status
    const updatedStrap = await prisma.strap.update({
      where: { uid },
      data: {
        status: newStatus,
        productionNotes: updatedNotes,
        updatedAt: new Date()
      }
    });

    // Format response with workflow snapshot
    const formattedStrap = {
      ...updatedStrap,
      workflowSnapshot: strapBefore.workflowSnapshot
    };

    // Broadcast WebSocket event (uses global broadcaster)
    const broadcaster = getBroadcaster();
    if (broadcaster) {
      await broadcaster.broadcastToRoom(`workflow:${strapBefore.workflowId}`, 'strap.status.changed', {
        type: 'strap.status.changed',
        strapUid: uid,
        previousStatus,
        newStatus,
        reason: changeReason,
        changedBy: userId,
        timestamp: new Date()
      });
    }

    // Audit log
    logger.info(`Status changed for strap ${uid} from ${previousStatus} to ${newStatus} by user ${userId}. Reason: ${changeReason}`);

    res.status(200).json(formattedStrap);
  } catch (error) {
    next(error);
  }
}
