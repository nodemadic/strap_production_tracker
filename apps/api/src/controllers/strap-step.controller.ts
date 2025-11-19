/**
 * Strap Step Controller
 * Story 4.4: Production Step Execution
 * Handles step operations (complete, block, unblock, skip, undo)
 */

import { Request, Response, NextFunction } from 'express';
import {
  completeStep,
  blockStrap,
  unblockStrap,
  skipStep,
  undoStep,
  getWebSocketServer,
} from '../services/strap.service';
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
