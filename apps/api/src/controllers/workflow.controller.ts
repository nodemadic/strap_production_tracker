/**
 * Workflow Controller
 *
 * Handles workflow management requests:
 * - Create workflow
 * - List workflows (with filtering)
 * - Get single workflow
 * - Update workflow
 * - Validate workflow structure
 */

import { Request, Response, NextFunction } from 'express';
import { WorkflowService } from '../services/workflow.service';
import { WorkflowValidationService } from '../services/workflow-validation.service';
import { WorkflowTestDataService } from '../services/workflow-test-data.service';
import {
  CreateWorkflowSchema,
  UpdateWorkflowSchema,
  WorkflowQuerySchema,
  PreviewConsumptionSchema,
  ValidateResourcesSchema,
  ConsumptionReportQuerySchema,
  DryRunRequestSchema,
  TestDataRequestSchema,
  ValidateWorkflowRequestSchema,
  ValidationHistoryQuerySchema,
  WorkflowLibraryFiltersSchema,
  WorkflowImportSchema,
  AnalyticsTimeRangeSchema,
  ComponentSearchSchema,
} from '../schemas/workflow.schema';
import { ValidationError, ForbiddenError } from '../utils/errors';
import { logger } from '../utils/logger';
import { prisma } from '../utils/prisma';

const workflowService = new WorkflowService();
const validationService = new WorkflowValidationService();
const testDataService = new WorkflowTestDataService();

/**
 * POST /api/v1/workflows
 * Create a new workflow
 */
export async function createWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = CreateWorkflowSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const userId = req.user?.id;
    if (!userId) {
      throw new ValidationError('User ID is required');
    }

    const workflow = await workflowService.create(validationResult.data, userId);

    logger.info(`Workflow created: name=${workflow.name}, version=${workflow.version}, ID=${workflow.id}`);

    res.status(201).json(workflow);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/workflows
 * List workflows with filtering
 */
export async function listWorkflows(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate query parameters
    const validationResult = WorkflowQuerySchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const workflows = await workflowService.getAll(validationResult.data);

    res.status(200).json({
      data: workflows,
      count: workflows.length,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/workflows/:id
 * Get a single workflow by ID
 */
export async function getWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const workflow = await workflowService.getById(id);

    res.status(200).json(workflow);
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/v1/workflows/:id
 * Update a workflow
 */
export async function updateWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate request body
    const validationResult = UpdateWorkflowSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const userId = req.user?.id;
    if (!userId) {
      throw new ValidationError('User ID is required');
    }

    const workflow = await workflowService.update(id, validationResult.data, userId);

    logger.info(`Workflow updated: name=${workflow.name}, version=${workflow.version}, ID=${workflow.id}`);

    res.status(200).json(workflow);
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/v1/workflows/:id
 * Soft delete a workflow (sets isActive to false)
 */
export async function deleteWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    await workflowService.softDelete(id);

    logger.info(`Workflow soft deleted: ID=${id}`);

    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/duplicate
 * Duplicate an existing workflow
 */
export async function duplicateWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new ValidationError('User ID is required');
    }

    const duplicated = await workflowService.duplicate(id, userId);

    logger.info(`Workflow duplicated: original=${id}, new=${duplicated.id}, name=${duplicated.name}`);

    res.status(201).json(duplicated);
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/v1/workflows/:id/autosave
 * Auto-save workflow draft without validation (Story 3.2 - AC #7)
 */
export async function autosaveWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new ValidationError('User ID is required');
    }

    const workflow = await workflowService.autosave(id, req.body, userId);

    res.status(200).json({
      id: workflow.id,
      name: workflow.name,
      updatedAt: workflow.updatedAt,
      message: 'Auto-save successful',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/test
 * Test workflow execution in dry-run mode (Story 3.2 - AC #5)
 */
export async function testWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const testParams = req.body;

    const testResult = await workflowService.testWorkflowExecution(id, testParams);

    logger.info(`Workflow test executed: ID=${id}`);

    res.status(200).json(testResult);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/validate
 * Validate workflow structure comprehensively (Story 3.2 - AC #4)
 */
export async function validateWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body with Zod schema - will throw ValidationError for invalid step types
    const validatedData = ValidateWorkflowRequestSchema.parse(req.body);

    // Use comprehensive validation service
    // Type cast needed: Zod schema validates structure, service uses Prisma types
    const validationResult = await validationService.validateWorkflow(validatedData.steps as any);

    // Return 400 if validation failed, 200 if valid
    const statusCode = validationResult.valid ? 200 : 400;
    res.status(statusCode).json(validationResult);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/preview-consumption
 * Preview consumption for a workflow (Story 3.3 - AC #3)
 */
export async function previewConsumption(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate request body
    const validationResult = PreviewConsumptionSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const preview = await validationService.previewConsumption(
      id,
      validationResult.data.parameters
    );

    res.status(200).json(preview);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/validate-resources
 * Validate resources for bulk production (Story 3.3 - AC #4)
 */
export async function validateResources(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate request body
    const validationResult = ValidateResourcesSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const result = await validationService.validateResources(
      id,
      validationResult.data.batchSize
    );

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/workflows/:id/consumption-report
 * Get consumption report for a workflow (Story 3.3 - AC #7)
 */
export async function getConsumptionReport(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate query parameters
    const validationResult = ConsumptionReportQuerySchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const filters: any = {};
    if (validationResult.data.dateFrom) {
      filters.dateFrom = new Date(validationResult.data.dateFrom);
    }
    if (validationResult.data.dateTo) {
      filters.dateTo = new Date(validationResult.data.dateTo);
    }
    if (validationResult.data.componentId) {
      filters.componentId = validationResult.data.componentId;
    }
    if (validationResult.data.strapUid) {
      filters.strapUid = validationResult.data.strapUid;
    }

    const report = await workflowService.getConsumptionReport(id, filters);

    res.status(200).json(report);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/dry-run
 * Execute workflow in dry-run mode (Story 3.4 - AC #2, #4)
 */
export async function dryRunWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new ValidationError('User ID is required');
    }

    // Validate request body
    const validationResult = DryRunRequestSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    // Execute dry-run
    const result = await validationService.executeDryRun(id, validationResult.data);

    // Get workflow details for validation result
    const workflow = await prisma.workflow.findUnique({
      where: { id },
      select: { version: true },
    });

    // Store validation result in database
    await prisma.workflowValidation.create({
      data: {
        workflowId: id,
        workflowVersion: workflow?.version || 1,
        validationType: 'dry-run',
        result: result.success ? 'passed' : 'failed',
        errors: result.errors as any,
        warnings: result.warnings as any,
        executionLog: result.executionTrace as any,
        performanceMetrics: result.performanceAnalysis as any,
        performedBy: userId,
      },
    });

    logger.info(`Dry-run executed: workflow=${id}, success=${result.success}`);

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/generate-test-data
 * Generate test data for workflow testing (Story 3.4 - AC #3)
 */
export async function generateTestData(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate request body
    const validationResult = TestDataRequestSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const testData = await testDataService.generateTestData(id, validationResult.data);

    logger.info(`Test data generated: workflow=${id}, scenario=${validationResult.data.scenario}`);

    res.status(200).json(testData);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/workflows/:id/validation-history
 * Get validation history for workflow (Story 3.4 - AC #7)
 */
export async function getValidationHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate query parameters
    const validationResult = ValidationHistoryQuerySchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const { limit = 50, offset = 0, status, validationType } = validationResult.data;

    const where: any = { workflowId: id };
    if (status) {
      where.result = status;
    }
    if (validationType) {
      where.validationType = validationType;
    }

    const validations = await prisma.workflowValidation.findMany({
      where,
      include: {
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        performedAt: 'desc',
      },
      take: limit,
      skip: offset,
    });

    const total = await prisma.workflowValidation.count({ where });

    res.status(200).json({
      data: validations.map((v) => ({
        id: v.id,
        workflowId: v.workflowId,
        workflowVersion: v.workflowVersion,
        validationType: v.validationType,
        result: v.result,
        errorCount: Array.isArray(v.errors) ? v.errors.length : 0,
        warningCount: Array.isArray(v.warnings) ? v.warnings.length : 0,
        performedAt: v.performedAt,
        performedBy: v.performedBy,
        performedByName: v.user?.name,
        errors: v.errors,
        warnings: v.warnings,
        executionLog: v.executionLog,
        performanceMetrics: v.performanceMetrics,
      })),
      total,
      limit,
      offset,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Story 3.5: Workflow Library Management Controller Methods
 */

/**
 * GET /api/v1/workflows/library
 * Get workflow library with filtering (Story 3.5 - Task 3.1: AC #1, #3, #4)
 */
export async function getWorkflowLibrary(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate query parameters
    const validationResult = WorkflowLibraryFiltersSchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const workflows = await workflowService.getWorkflowLibrary(validationResult.data as any);

    res.status(200).json({
      workflows: workflows,
      total: workflows.length,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/v1/workflows/:id/archive
 * Archive workflow (Story 3.5 - Task 3.2: AC #3)
 */
export async function archiveWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new ValidationError('User ID is required');
    }

    // Authorization check: user must be workflow creator or Admin
    const workflow = await workflowService.getById(id);
    if (workflow.createdBy !== userId && req.user?.role !== 'Admin') {
      throw new ForbiddenError('Only workflow creator or Admin can archive workflows');
    }

    const archivedWorkflow = await workflowService.archiveWorkflow(id, userId);

    logger.info(`Workflow archived: ID=${id}, name=${archivedWorkflow.name}`);

    res.status(200).json(archivedWorkflow);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/publish
 * Publish workflow (Story 3.5 - Task 3.3: AC #3)
 */
export async function publishWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new ValidationError('User ID is required');
    }

    // Authorization check: user must be workflow creator or Admin
    const workflow = await workflowService.getById(id);
    if (workflow.createdBy !== userId && req.user?.role !== 'Admin') {
      throw new ForbiddenError('Only workflow creator or Admin can publish workflows');
    }

    const publishedWorkflow = await workflowService.publishWorkflow(id, userId);

    logger.info(`Workflow published: ID=${id}, name=${publishedWorkflow.name}`);

    res.status(200).json(publishedWorkflow);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/workflows/:id/versions
 * Get workflow version history (Story 3.5 - Task 3.4: AC #2)
 */
export async function getWorkflowVersionHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Get workflow to find its name
    const workflow = await workflowService.getById(id);
    const versions = await workflowService.getWorkflowVersionHistory(workflow.name);

    res.status(200).json({
      versions: versions,
      count: versions.length,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/rollback/:version
 * Rollback workflow to specific version (Story 3.5 - Task 3.5: AC #2)
 */
export async function rollbackWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id, version } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new ValidationError('User ID is required');
    }

    // Authorization check: user must be workflow creator or Admin
    const workflow = await workflowService.getById(id);
    if (workflow.createdBy !== userId && req.user?.role !== 'Admin') {
      throw new ForbiddenError('Only workflow creator or Admin can rollback workflows');
    }

    const targetVersion = parseInt(version, 10);
    if (isNaN(targetVersion) || targetVersion < 1) {
      throw new ValidationError('Invalid version number');
    }

    const rolledBackWorkflow = await workflowService.rollbackWorkflow(id, targetVersion, userId);

    logger.info(`Workflow rolled back: ID=${id}, from v${workflow.version} to v${targetVersion}, new ID=${rolledBackWorkflow.id}`);

    res.status(201).json(rolledBackWorkflow);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/workflows/:id/export
 * Export workflow as JSON (Story 3.5 - Task 3.6: AC #6)
 */
export async function exportWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new ValidationError('User ID is required');
    }

    const exportData = await workflowService.exportWorkflow(id, userId);

    logger.info(`Workflow exported: ID=${id}, name=${exportData.workflow.name}`);

    // Set headers for file download
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="workflow-${exportData.workflow.name}-v${exportData.workflow.version}.json"`);

    res.status(200).json(exportData);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/import
 * Import workflow from JSON (Story 3.5 - Task 3.7: AC #6)
 */
export async function importWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user?.id;

    if (!userId) {
      throw new ValidationError('User ID is required');
    }

    // Validate import data
    const validationResult = WorkflowImportSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const importedWorkflow = await workflowService.importWorkflow(validationResult.data as any, userId);

    logger.info(`Workflow imported: name=${importedWorkflow.name}, v${importedWorkflow.version}, ID=${importedWorkflow.id}`);

    res.status(201).json(importedWorkflow);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/workflows/:id/analytics
 * Get workflow analytics (Story 3.5 - Task 3.8: AC #5)
 */
export async function getWorkflowAnalytics(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate query parameters
    const validationResult = AnalyticsTimeRangeSchema.safeParse(req.query);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    let timeRange: { from?: Date; to?: Date } | undefined;

    if (validationResult.data.preset) {
      const now = new Date();
      switch (validationResult.data.preset) {
        case 'last30days':
          timeRange = { from: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) };
          break;
        case 'last60days':
          timeRange = { from: new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000) };
          break;
        case 'last90days':
          timeRange = { from: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000) };
          break;
        case 'alltime':
          timeRange = undefined;
          break;
      }
    } else if (validationResult.data.from || validationResult.data.to) {
      timeRange = {
        from: validationResult.data.from ? new Date(validationResult.data.from) : undefined,
        to: validationResult.data.to ? new Date(validationResult.data.to) : undefined,
      };
    }

    const analytics = await workflowService.getWorkflowAnalytics(id, timeRange);

    res.status(200).json(analytics);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/search
 * Search workflows by component (Story 3.5 - Task 3.9: AC #4)
 */
export async function searchWorkflowsByComponent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate request body
    const validationResult = ComponentSearchSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const workflows = await workflowService.searchWorkflowsByComponent(validationResult.data.componentId);

    res.status(200).json({
      workflows: workflows,
      count: workflows.length,
    });
  } catch (error) {
    next(error);
  }
}
