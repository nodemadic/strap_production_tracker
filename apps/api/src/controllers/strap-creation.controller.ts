/**
 * Strap Creation Controller
 * Story 4.2: Strap Creation and Initialization
 * Handles strap creation operations (single and batch)
 */

import { Request, Response, NextFunction } from 'express';
import {
  StrapCreateSchema,
  StrapCreateBatchSchema,
} from '@shared/schemas/strap.schema';
import {
  createStrap,
  createStrapBatch,
} from '../services/strap.service';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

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
