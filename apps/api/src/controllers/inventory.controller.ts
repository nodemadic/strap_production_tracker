/**
 * Inventory Controller
 *
 * Handles inventory management requests:
 * - Adjust inventory (single component)
 * - Bulk adjust inventory
 * - Create inventory snapshot
 * - Get adjustment history
 * - Get inventory levels
 */

import { Request, Response, NextFunction } from 'express';
import { InventoryService } from '../services/inventory.service';
import {
  adjustInventorySchema,
  bulkAdjustmentSchema,
  createSnapshotSchema,
  adjustmentHistoryQuerySchema,
  inventoryLevelsQuerySchema,
} from '../schemas/inventory.schema';
import { ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';
import { prisma } from '../utils/prisma';
import { InventoryRepository } from '../repositories/inventory.repository';
import { ComponentRepository } from '../repositories/component.repository';
import { SnapshotRepository } from '../repositories/snapshot.repository';

// Initialize repositories and service
const inventoryRepo = new InventoryRepository(prisma);
const componentRepo = new ComponentRepository(prisma);
const snapshotRepo = new SnapshotRepository(prisma);
const inventoryService = new InventoryService(prisma, inventoryRepo, componentRepo, snapshotRepo);

/**
 * POST /api/v1/components/:id/adjust
 * Adjust inventory for a single component
 */
export async function adjustInventory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user!.id;

    // Validate request body
    const validationResult = adjustInventorySchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const updated = await inventoryService.adjustInventory(
      id,
      validationResult.data.adjustmentType,
      validationResult.data.quantity,
      validationResult.data.reason,
      userId
    );

    logger.info(`Inventory adjusted: Component=${id}, Type=${validationResult.data.adjustmentType}, Quantity=${validationResult.data.quantity}`);

    res.json(updated);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/inventory/bulk-adjust
 * Bulk adjust inventory for multiple components
 */
export async function bulkAdjustInventory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;

    // Validate request body
    const validationResult = bulkAdjustmentSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const results = await inventoryService.bulkAdjustInventory(
      validationResult.data.adjustments,
      userId
    );

    const successCount = results.filter(r => r.success).length;
    logger.info(`Bulk inventory adjustment: ${successCount}/${results.length} succeeded`);

    res.json({ results });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/inventory/snapshot
 * Create an inventory snapshot/checkpoint
 */
export async function createSnapshot(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!.id;

    // Validate request body
    const validationResult = createSnapshotSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const snapshot = await inventoryService.createSnapshot(
      validationResult.data.name,
      validationResult.data.description,
      userId
    );

    logger.info(`Inventory snapshot created: Name=${validationResult.data.name}, ID=${snapshot.id}`);

    res.status(201).json(snapshot);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/inventory/adjustments
 * Get adjustment history with filtering
 */
export async function getAdjustmentHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // Validate query parameters
    const validationResult = adjustmentHistoryQuerySchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const filters = {
      componentId: validationResult.data.componentId,
      startDate: validationResult.data.startDate ? new Date(validationResult.data.startDate) : undefined,
      endDate: validationResult.data.endDate ? new Date(validationResult.data.endDate) : undefined,
      userId: validationResult.data.username, // username from query, passed as userId to service
      page: validationResult.data.page,
      limit: validationResult.data.limit,
    };

    const result = await inventoryService.getAdjustmentHistory(filters);

    res.json({
      data: result.adjustments,
      pagination: {
        total: result.total,
        page: filters.page || 1,
        limit: filters.limit || 50,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/inventory/levels
 * Get current inventory levels with filtering
 */
export async function getInventoryLevels(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    // Validate query parameters
    const validationResult = inventoryLevelsQuerySchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const filters = {
      category: validationResult.data.category,
      lowStock: validationResult.data.lowStock,
      includeInactive: validationResult.data.includeInactive,
    };

    const levels = await inventoryService.getInventoryLevels(filters);

    res.json({ data: levels });
  } catch (error) {
    next(error);
  }
}
