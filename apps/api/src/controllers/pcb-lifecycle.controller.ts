/**
 * PCB Lifecycle Controller
 *
 * Handles PCB state management and lifecycle operations:
 * - Transition PCB state (single and bulk)
 * - Retrieve PCB history
 * - Query PCBs by state
 * - Quarantine management
 * - PCB reuse warnings
 */

import { Request, Response, NextFunction } from 'express';
import { PCBLifecycleService } from '../services/pcb-lifecycle.service';
import {
  transitionStateSchema,
  bulkTransitionSchema,
  quarantineSchema,
  pcbStateQuerySchema,
  quarantinedSearchSchema,
  testResultSchema,
} from '../schemas/pcb-lifecycle.schema';
import { ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import { prisma } from '../utils/prisma';
import { PCBStatus } from '@prisma/client';

const lifecycleService = new PCBLifecycleService(prisma);

/**
 * POST /api/v1/pcbs/:id/transition
 * Transition a PCB to a new state
 */
export async function transitionState(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    // Validate request body
    const validationResult = transitionStateSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const { newState, notes } = validationResult.data;

    const pcb = await lifecycleService.transitionPCBState(
      id,
      newState,
      userId,
      notes
    );

    logger.info(`PCB state transitioned: id=${id}, newState=${newState}`);
    res.status(200).json(pcb);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/pcbs/bulk-transition
 * Transition multiple PCBs to a new state
 */
export async function bulkTransition(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!.id;

    // Validate request body
    const validationResult = bulkTransitionSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const { pcbIds, newState, notes } = validationResult.data;

    const result = await lifecycleService.bulkTransitionPCBState(
      pcbIds,
      newState,
      userId,
      notes
    );

    logger.info(
      `Bulk PCB transition: ${result.successful.length} succeeded, ${result.failed.length} failed`
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/pcbs/:id/history
 * Retrieve PCB state change history
 */
export async function getPCBHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const history = await lifecycleService.getPCBHistory(id);

    res.status(200).json(history);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/pcbs?status=Available
 * Query PCBs by state with pagination
 */
export async function queryPCBsByState(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate query parameters
    const validationResult = pcbStateQuerySchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const {
      status,
      statuses,
      page,
      limit,
      sortBy,
      sortOrder,
      search,
      componentId,
      testStatus,
    } = validationResult.data;

    // Parse statuses string to array if provided
    const statusArray = statuses
      ? (statuses.split(',') as PCBStatus[])
      : undefined;

    const result = await lifecycleService.getAllPCBsPaginated({
      page,
      limit,
      sortBy,
      sortOrder,
      status: status as PCBStatus | undefined,
      statuses: statusArray,
      search,
      componentId,
      testStatus,
    });

    res.status(200).json({
      success: true,
      data: result.pcbs,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
      error: null,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/pcbs/:id/quarantine
 * Quarantine a PCB with a reason
 */
export async function quarantinePCB(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    // Validate request body
    const validationResult = quarantineSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const { reason } = validationResult.data;

    const pcb = await lifecycleService.quarantinePCB(id, reason, userId);

    logger.info(`PCB quarantined: id=${id}, reason=${reason}`);
    res.status(200).json(pcb);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/pcbs/quarantined?search=<term>
 * Search quarantined PCBs by reason
 */
export async function searchQuarantined(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate query parameters
    const validationResult = quarantinedSearchSchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const { search } = validationResult.data;

    const pcbs = await lifecycleService.searchQuarantinedPCBs(search);

    res.status(200).json(pcbs);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/pcbs/:id/warnings
 * Get reuse warnings for a PCB
 */
export async function getPCBWarnings(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const warnings = await lifecycleService.getPCBWarnings(id);

    res.status(200).json(warnings);
  } catch (error) {
    next(error);
  }
}

/**
 * Story 2.6: POST /api/v1/pcbs/:id/test-result
 * Record PCB test result (Pass or Fail)
 */
export async function recordTestResult(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    // Validate request body
    const validationResult = testResultSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const { result, notes } = validationResult.data;

    const pcb = await lifecycleService.recordTestResult(
      id,
      result,
      userId,
      notes
    );

    logger.info(`PCB test result recorded: id=${id}, result=${result}`);
    res.status(200).json(pcb);
  } catch (error) {
    next(error);
  }
}
