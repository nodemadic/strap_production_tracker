/**
 * Compatibility Controller
 *
 * Handles component compatibility management requests:
 * - Create single compatibility rule
 * - Bulk create rules for categories (AC #3)
 * - Check compatibility of component sets (AC #4)
 * - List compatibility rules with filters
 * - Get compatibility matrix data (AC #5)
 * - Update compatibility rule
 * - Delete compatibility rule
 * - Export compatibility rules (AC #7)
 * - Import compatibility rules (AC #7)
 *
 * Story 2.4: Component Compatibility Matrix
 */

import { Request, Response, NextFunction } from 'express';
import { CompatibilityService } from '../services/compatibility.service';
import {
  CompatibilityRuleCreateSchema,
  CompatibilityBulkCreateSchema,
  CompatibilityCheckSchema,
  CompatibilityQuerySchema,
  CompatibilityMatrixQuerySchema,
  CompatibilityUpdateSchema,
  CompatibilityExportSchema,
  CompatibilityImportSchema,
} from '../schemas/compatibility.schema';
import { ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';

const compatibilityService = new CompatibilityService();

/**
 * POST /api/v1/compatibility
 * Create a new compatibility rule
 * AC #2: Defaults to incompatible (fail-safe)
 */
export async function createRule(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = CompatibilityRuleCreateSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;
    const rule = await compatibilityService.createRule(validationResult.data, username);

    logger.info(
      `Compatibility rule created: ID=${rule.id}, ComponentA=${rule.componentAId}, ComponentB=${rule.componentBId}, Compatible=${rule.isCompatible}`
    );

    res.status(201).json(rule);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/compatibility/bulk
 * Bulk create compatibility rules for component categories
 * AC #3: Category-based bulk rule creation
 */
export async function bulkCreateRules(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = CompatibilityBulkCreateSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;
    const result = await compatibilityService.bulkCreateRules(validationResult.data, username);

    logger.info(
      `Bulk compatibility rules created: Count=${result.createdCount}, Category=${validationResult.data.categoryFilter.category}, Compatible=${validationResult.data.isCompatible}`
    );

    res.status(201).json({
      message: `Successfully created ${result.createdCount} compatibility rules`,
      count: result.createdCount,
      rules: result.rules,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/compatibility/check
 * Validate compatibility of a component set
 * AC #4: Compatibility check API endpoint
 */
export async function checkCompatibility(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = CompatibilityCheckSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const result = await compatibilityService.checkCompatibility(validationResult.data);

    logger.info(
      `Compatibility check performed: ComponentCount=${validationResult.data.componentIds.length}, Compatible=${result.isCompatible}, IncompatiblePairs=${result.incompatiblePairs.length}`
    );

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/compatibility
 * List all compatibility rules with filtering and pagination
 */
export async function listRules(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate query parameters
    const validationResult = CompatibilityQuerySchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const result = await compatibilityService.getAllRules(validationResult.data);

    res.status(200).json({
      data: result.rules,
      pagination: {
        total: result.total,
        page: validationResult.data.page,
        limit: validationResult.data.limit,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/compatibility/matrix
 * Get compatibility matrix data for UI grid visualization
 * AC #5: Visual matrix view
 */
export async function getMatrix(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate query parameters
    const validationResult = CompatibilityMatrixQuerySchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const matrix = await compatibilityService.getMatrix(validationResult.data);

    logger.info(
      `Matrix data retrieved: ComponentCount=${matrix.components.length}, RuleCount=${matrix.rules.length}`
    );

    res.status(200).json(matrix);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/compatibility/:id
 * Get a single compatibility rule by ID
 */
export async function getRule(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const rule = await compatibilityService.getRuleById(id);

    res.status(200).json(rule);
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/v1/compatibility/:id
 * Update an existing compatibility rule
 * AC #6: Compatibility rules with effective dates
 */
export async function updateRule(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate request body
    const validationResult = CompatibilityUpdateSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const rule = await compatibilityService.updateRule(id, validationResult.data);

    logger.info(
      `Compatibility rule updated: ID=${rule.id}, ComponentA=${rule.componentAId}, ComponentB=${rule.componentBId}`
    );

    res.status(200).json(rule);
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/v1/compatibility/:id
 * Delete a compatibility rule
 */
export async function deleteRule(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    await compatibilityService.deleteRule(id);

    logger.info(`Compatibility rule deleted: ID=${id}`);

    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/compatibility/export
 * Export compatibility rules to JSON or CSV format
 * AC #7: Export rules for backup and sharing
 */
export async function exportRules(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate query parameters
    const validationResult = CompatibilityExportSchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const { format, category, includeExpired } = validationResult.data;
    const exportData = await compatibilityService.exportRules({
      format,
      category,
      includeExpired,
    });

    const filename = `compatibility-rules-${new Date().toISOString().split('T')[0]}.${format}`;
    const contentType = format === 'json' ? 'application/json' : 'text/csv';

    logger.info(
      `Compatibility rules exported: Format=${format}, Category=${category || 'all'}, Size=${exportData.length} bytes`
    );

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(exportData);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/compatibility/import
 * Import compatibility rules from JSON or CSV format
 * AC #7: Import rules for backup and sharing
 */
export async function importRules(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = CompatibilityImportSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;
    const result = await compatibilityService.importRules(validationResult.data, username);

    if (result.success) {
      logger.info(
        `Compatibility rules imported successfully: Imported=${result.importedCount}, Skipped=${result.skippedCount}, Errors=${result.errorCount}`
      );
    } else {
      logger.warn(
        `Compatibility rules import completed with errors: Imported=${result.importedCount}, Errors=${result.errorCount}`
      );
    }

    res.status(result.success ? 200 : 400).json(result);
  } catch (error) {
    next(error);
  }
}
