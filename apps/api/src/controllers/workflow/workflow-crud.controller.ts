/**
 * Workflow CRUD Controller
 * Handles basic CRUD operations for workflows
 */

import { Request, Response, NextFunction } from 'express';
import { WorkflowService } from '../../services/workflow.service';
import {
  CreateWorkflowSchema,
  UpdateWorkflowSchema,
  WorkflowQuerySchema,
  WorkflowIdParamSchema,
  CopyWorkflowSchema,
} from '../../schemas/workflow.schema';
import { ValidationError } from '../../utils/errors';
import { logger } from '../../utils/logger';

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
    // Validate workflow ID parameter
    const paramValidation = WorkflowIdParamSchema.safeParse(req.params);
    if (!paramValidation.success) {
      throw new ValidationError(paramValidation.error.errors[0].message);
    }

    const { id } = paramValidation.data;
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
 * POST /api/v1/workflows/:id/copy
 * Copy workflow with user-provided name (Story 5.5 - AC #4, #5)
 */
export async function copyWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate workflow ID parameter
    const paramValidation = WorkflowIdParamSchema.safeParse(req.params);
    if (!paramValidation.success) {
      throw new ValidationError(paramValidation.error.errors[0].message);
    }

    // Validate request body
    const bodyValidation = CopyWorkflowSchema.safeParse(req.body);
    if (!bodyValidation.success) {
      throw new ValidationError(bodyValidation.error.errors[0].message);
    }

    const { id } = paramValidation.data;
    const { name, productLineId } = bodyValidation.data;
    const userId = req.user?.id;

    if (!userId) {
      throw new ValidationError('User ID is required');
    }

    const copied = await workflowService.copyWorkflow(id, name, userId, productLineId);

    logger.info(`Workflow copied: original=${id}, new=${copied.id}, name=${copied.name}`);

    res.status(201).json(copied);
  } catch (error) {
    next(error);
  }
}
