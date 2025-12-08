/**
 * Strap Scrap Controller
 * Story 4.6: Scrap Operations
 * Handles strap scrapping, bulk scrap, and unscrap operations
 */

import { Request, Response, NextFunction } from 'express';
import {
  scrapStrap,
  bulkScrapStraps,
  unscrapStrap,
} from '../services/strap.service';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import {
  scrapStrapSchema,
  bulkScrapSchema,
  unscrapStrapSchema
} from '../schemas/strap.schema';

/**
 * Story 4.6: POST /straps/:uid/scrap
 * Scrap a strap with optional salvage operations (AC #1, #2, #3, #4, #5, #7)
 */
export async function scrapStrapHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { uid } = req.params;
    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;

    if (!username) {
      throw new AppError('User authentication required', 401);
    }

    // Validate request body
    const validatedData = scrapStrapSchema.parse(req.body);

    logger.warn(`Scrapping strap ${uid} by user ${username}. Reason: ${validatedData.reason}`);

    // Scrap strap with salvage options
    const strap = await scrapStrap(
      uid,
      validatedData.reason,
      validatedData.salvagePCB,
      username,
      validatedData.salvageComponents,
      validatedData.notes
    );

    logger.info(`Strap ${uid} scrapped successfully by user ${username}`);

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
    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;

    if (!username) {
      throw new AppError('User authentication required', 401);
    }

    // Validate request body
    const validatedData = bulkScrapSchema.parse(req.body);

    logger.warn(`Bulk scrapping ${validatedData.strapUids.length} straps by user ${username}. Reason: ${validatedData.reason}`);

    // Bulk scrap straps
    const result = await bulkScrapStraps(
      validatedData.strapUids,
      validatedData.reason,
      validatedData.salvagePCB,
      username,
      validatedData.notes
    );

    logger.info(`Bulk scrap completed by user ${username}: ${result.successCount} successful, ${result.failureCount} failed`);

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
    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;

    if (!username) {
      throw new AppError('User authentication required', 401);
    }

    // Validate request body
    const validatedData = unscrapStrapSchema.parse(req.body);

    logger.info(`Unscrapping strap ${uid} by user ${username}. Reason: ${validatedData.reason}`);

    // Unscrap strap
    const strap = await unscrapStrap(uid, validatedData.reason, username);

    logger.info(`Strap ${uid} unscrapped successfully by user ${username}`);

    res.status(200).json(strap);
  } catch (error) {
    next(error);
  }
}
