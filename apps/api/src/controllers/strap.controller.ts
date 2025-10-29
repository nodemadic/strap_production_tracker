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
  StrapCreateBatchSchema
} from '@strap-tracker/shared';
import {
  getKanbanData,
  moveStrapToStep,
  createStrap,
  createStrapBatch
} from '../services/strap.service';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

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
        `Validation failed: ${validationResult.error.errors.map((e) => e.message).join(', ')}`,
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
        `Validation failed: ${validationResult.error.errors.map((e) => e.message).join(', ')}`,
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
