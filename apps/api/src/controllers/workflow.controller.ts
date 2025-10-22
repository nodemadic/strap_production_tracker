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
import {
  CreateWorkflowSchema,
  UpdateWorkflowSchema,
  WorkflowQuerySchema,
} from '../schemas/workflow.schema';
import { ValidationError } from '../utils/errors';
import { logger } from '../utils/logger';

const workflowService = new WorkflowService();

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
 * POST /api/v1/workflows/:id/validate
 * Validate workflow structure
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

    // Validation is performed inside the service method
    // If validation passes, it returns true; if it fails, it throws an error
    await workflowService.validateWorkflowSteps(steps);

    res.status(200).json({
      valid: true,
      message: 'Workflow structure is valid',
    });
  } catch (error) {
    next(error);
  }
}
