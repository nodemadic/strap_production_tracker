/**
 * Strap Completion Controller
 * Story 4.5: Strap Completion and Inventory Entry
 * Handles strap completion, quarantine, and finished inventory queries
 */

import { Request, Response, NextFunction } from 'express';
import {
  completeStrap as completeStrapService,
  quarantineStrap as quarantineStrapService,
  getFinishedInventory as getFinishedInventoryService
} from '../services/strap.service';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import {
  completeStrapSchema,
  quarantineStrapSchema,
} from '../schemas/strap.schema';

/**
 * Story 4.5: Strap Completion and Inventory Entry - Task 6
 * POST /straps/:uid/complete
 * Complete strap production and add to finished inventory (AC #1, #2, #3, #4)
 */
export async function completeStrap(req: Request, res: Response, next: NextFunction) {
  try {
    const { uid } = req.params;
    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;

    if (!username) {
      throw new AppError('User authentication required', 401);
    }

    // Validate request body
    const validatedData = completeStrapSchema.parse(req.body);

    logger.info(`Completing strap ${uid} by user ${username}`);

    // Complete strap
    const strap = await completeStrapService(
      uid,
      validatedData.qualityCheckConfirmed,
      validatedData.verifiedBy || username,
      validatedData.notes
    );

    logger.info(`Strap ${uid} completed successfully by user ${username}`);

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
    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;

    if (!username) {
      throw new AppError('User authentication required', 401);
    }

    // Validate request body
    const validatedData = quarantineStrapSchema.parse(req.body);

    logger.warn(`Quarantining strap ${uid} by user ${username}. Reason: ${validatedData.reason}`);

    // Quarantine strap
    const strap = await quarantineStrapService(
      uid,
      validatedData.reason,
      validatedData.issueDescription,
      validatedData.quarantinedBy || username,
      validatedData.salvagedPcb
    );

    logger.warn(`Strap ${uid} quarantined successfully by user ${username}`);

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
