/**
 * Product Line Controller
 * Story 5.4: Product Line Management
 *
 * HTTP request handlers for product line endpoints
 */

import { Request, Response, NextFunction } from 'express';
import { ProductLineService } from '../services/productLine.service';
import { prisma } from '../utils/prisma';
import {
  createProductLineSchema,
  updateProductLineSchema,
  listProductLinesQuerySchema,
} from '../schemas/productLine.schema';

const productLineService = new ProductLineService(prisma);

/**
 * GET /api/v1/product-lines
 * List all product lines with optional filtering
 */
export async function listProductLines(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = listProductLinesQuerySchema.parse(req.query);

    const result = await productLineService.getAllProductLines(query);

    res.status(200).json({
      success: true,
      data: result.data,
      total: result.total,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/product-lines/:id
 * Get a specific product line by ID
 */
export async function getProductLineById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const productLine = await productLineService.getProductLineWithWorkflows(id);

    if (!productLine) {
      res.status(404).json({
        success: false,
        error: {
          code: 'PRODUCT_LINE_NOT_FOUND',
          message: 'Product line not found',
        },
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: productLine,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/product-lines
 * Create a new product line
 */
export async function createProductLine(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validatedData = createProductLineSchema.parse(req.body);
    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;

    const productLine = await productLineService.createProductLine(
      validatedData,
      username
    );

    res.status(201).json({
      success: true,
      data: productLine,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/v1/product-lines/:id
 * Update a product line
 */
export async function updateProductLine(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const validatedData = updateProductLineSchema.parse(req.body);

    const productLine = await productLineService.updateProductLine(id, validatedData);

    res.status(200).json({
      success: true,
      data: productLine,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/v1/product-lines/:id
 * Archive (soft delete) a product line
 */
export async function archiveProductLine(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const productLine = await productLineService.archiveProductLine(id);

    res.status(200).json({
      success: true,
      data: productLine,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/product-lines/:id/workflows
 * Get all workflows for a product line
 */
export async function getProductLineWorkflows(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const workflows = await productLineService.getProductLineWorkflows(id);

    res.status(200).json({
      success: true,
      data: workflows,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/product-lines/:id/can-delete
 * Check if a product line can be deleted
 */
export async function checkCanDelete(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    const result = await productLineService.checkDeleteProtection(id);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
