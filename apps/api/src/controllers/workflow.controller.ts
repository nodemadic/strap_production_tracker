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
import {
  CreateWorkflowSchema,
  UpdateWorkflowSchema,
  WorkflowQuerySchema,
  PreviewConsumptionSchema,
  ValidateResourcesSchema,
  ConsumptionReportQuerySchema,
} from '../schemas/workflow.schema';
import { ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';

const workflowService = new WorkflowService();
const validationService = new WorkflowValidationService();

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
    const { steps } = req.body;

    if (!Array.isArray(steps)) {
      throw new ValidationError('Steps must be an array');
    }

    // Use comprehensive validation service
    const validationResult = await validationService.validateWorkflow(steps);

    res.status(200).json(validationResult);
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
