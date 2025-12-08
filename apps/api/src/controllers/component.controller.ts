/**
 * Component Controller
 *
 * Handles component management requests:
 * - Create component
 * - List components (with filtering, pagination, sorting)
 * - Get single component
 * - Update component
 * - Delete component (soft delete)
 * - Bulk import from CSV
 */

import { Request, Response, NextFunction } from 'express';
import { Component } from '@prisma/client';
import { ComponentService } from '../services/component.service';
import {
  createComponentSchema,
  updateComponentSchema,
  bulkImportSchema,
  componentQuerySchema,
} from '../schemas/component.schema';
import { ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';

const componentService = new ComponentService();

/**
 * Serialize component to ensure Decimal fields are converted to numbers
 */
function serializeComponent(component: Component): any {
  return {
    ...component,
    currentStock: component.currentStock ? Number(component.currentStock) : 0,
    reorderThreshold: component.reorderThreshold ? Number(component.reorderThreshold) : 0,
    unitCost: component.unitCost ? Number(component.unitCost) : null,
  };
}

/**
 * POST /api/v1/components
 * Create a new component
 */
export async function createComponent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = createComponentSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;
    const component = await componentService.create(validationResult.data, username);

    logger.info(`Component created: SKU=${component.sku}, ID=${component.id}`);

    res.status(201).json(serializeComponent(component));
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/components
 * List components with filtering, pagination, and sorting
 */
export async function listComponents(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate query parameters
    const validationResult = componentQuerySchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const { lowStock, ...options } = validationResult.data;

    // If lowStock filter is enabled, use specialized method
    if (lowStock) {
      const components = await componentService.getLowStock();
      res.status(200).json({
        data: components.map(serializeComponent),
        pagination: {
          total: components.length,
          page: 1,
          limit: components.length,
        },
      });
      return;
    }

    // Otherwise use standard listing with pagination
    const result = await componentService.getAll(options);

    res.status(200).json({
      data: result.components.map(serializeComponent),
      pagination: {
        total: result.total,
        page: options.page || 1,
        limit: options.limit || 50,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/components/:id
 * Get a single component by ID
 */
export async function getComponent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const component = await componentService.getById(id);

    res.status(200).json(serializeComponent(component));
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/v1/components/:id
 * Update a component
 */
export async function updateComponent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate request body
    const validationResult = updateComponentSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;
    const component = await componentService.update(id, validationResult.data, username);

    logger.info(`Component updated: SKU=${component.sku}, ID=${component.id}`);

    res.status(200).json(serializeComponent(component));
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/v1/components/:id
 * Soft delete a component (set isActive = false)
 */
export async function deleteComponent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const component = await componentService.delete(id);

    logger.info(`Component soft deleted: SKU=${component.sku}, ID=${component.id}`);

    res.status(200).json({ message: `Component ${component.sku} successfully deleted`, component: serializeComponent(component) });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/components/bulk-import
 * Bulk import components from CSV data
 */
export async function bulkImport(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = bulkImportSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;
    const result = await componentService.bulkImport(validationResult.data, username);

    if (result.success) {
      logger.info(`Bulk import successful: ${result.importedCount} components imported`);
    } else {
      logger.warn(`Bulk import failed: ${result.errors.length} validation errors`);
    }

    res.status(result.success ? 201 : 400).json(result);
  } catch (error) {
    next(error);
  }
}
