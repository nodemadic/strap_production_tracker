/**
 * Production Controller
 * Story 4.5.2: Dashboard & Production Page Enhancements
 * Handles production metrics and completed inventory endpoints
 */

import { Request, Response, NextFunction } from 'express';
import {
  getProductionMetrics as getProductionMetricsService,
  getCompletedInventory as getCompletedInventoryService,
} from '../services/production-metrics.service';
import { logger } from '../utils/logger';

/**
 * GET /api/v1/production/metrics
 * Get production metrics for all workflows
 * Story 4.5.2 - Phase 1: AC #4, #5, #6, #7, #8
 */
export async function getProductionMetrics(
  _req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    logger.info('Production metrics requested');

    const metrics = await getProductionMetricsService();

    res.status(200).json(metrics);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/production/completed-inventory
 * Get completed inventory with filtering and pagination
 * Story 4.5.2 - Phase 1: AC #1, #2, #3, #9
 */
export async function getCompletedInventory(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const filters = {
      productType: req.query.productType as string | undefined,
      startDate: req.query.startDate
        ? new Date(req.query.startDate as string)
        : undefined,
      endDate: req.query.endDate
        ? new Date(req.query.endDate as string)
        : undefined,
      searchQuery: req.query.searchQuery as string | undefined,
      size: req.query.size as string | undefined,
      page: req.query.page ? parseInt(req.query.page as string) : undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
    };

    logger.info('Completed inventory requested', { filters });

    const result = await getCompletedInventoryService(filters);

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
