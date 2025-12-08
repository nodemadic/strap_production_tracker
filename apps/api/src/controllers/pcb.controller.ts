/**
 * PCB Controller
 *
 * Handles PCB serial number assignment requests:
 * - Get next available serial number
 * - Register single PCB after DFU flashing
 * - Register bulk PCBs for batch flashing operations
 */

import { Request, Response, NextFunction } from 'express';
import { PCBService } from '../services/pcb.service';
import { createPCBSchema, bulkCreatePCBSchema } from '../schemas/pcb.schema';
import { ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import { prisma } from '../utils/prisma';

const pcbService = new PCBService(prisma);

/**
 * GET /api/v1/pcbs/next-serial
 * Get the next available PCB serial number
 */
export async function getNextSerial(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const serialNumber = await pcbService.getNextSerial();
    res.status(200).json({ serialNumber });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/pcbs
 * Register a new PCB after DFU flashing
 */
export async function createPCB(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = createPCBSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const username = req.user!.username || req.user!.email;
    const pcb = await pcbService.registerPCB(validationResult.data, username);

    logger.info(`PCB registered: serial=${pcb.serialNumber}, id=${pcb.id}`);

    res.status(201).json(pcb);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/pcbs/bulk
 * Register multiple PCBs in a batch operation
 */
export async function createBulkPCBs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body (must be array)
    const validationResult = bulkCreatePCBSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const username = req.user!.username || req.user!.email;
    const pcbs = await pcbService.registerBulkPCBs(validationResult.data, username);

    logger.info(`Bulk PCB registration: ${pcbs.length} PCBs registered`);

    res.status(201).json(pcbs);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/pcbs/available
 * Story 4.3: Get available PCBs filtered by compatibility
 */
export async function getAvailablePCBs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const componentIds = req.query.componentIds
      ? Array.isArray(req.query.componentIds)
        ? req.query.componentIds as string[]
        : [req.query.componentIds as string]
      : undefined;

    const limit = req.query.limit
      ? parseInt(req.query.limit as string, 10)
      : 100;

    const offset = req.query.offset
      ? parseInt(req.query.offset as string, 10)
      : 0;

    const result = await pcbService.getAvailable(componentIds, limit, offset);

    logger.info('Available PCBs retrieved', {
      count: result.data.length,
      total: result.total,
      componentIds,
    });

    res.status(200).json({
      success: true,
      data: result.data,
      total: result.total,
      hasMore: result.hasMore,
      error: null,
    });
  } catch (error) {
    next(error);
  }
}
