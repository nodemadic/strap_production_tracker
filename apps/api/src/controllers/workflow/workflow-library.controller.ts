/**
 * Workflow Library Controller
 * Handles library search, filtering, archiving, publishing operations
 */

import { Request, Response, NextFunction } from 'express';
import { WorkflowService } from '../../services/workflow.service';
import {
  WorkflowLibraryFiltersSchema,
  ComponentSearchSchema,
} from '../../schemas/workflow.schema';
import { ValidationError, ForbiddenError, NotFoundError } from '../../utils/errors';
import { logger } from '../../utils/logger';
import { prisma } from '../../utils/prisma';

const workflowService = new WorkflowService();

/**
 * GET /api/v1/workflows/library
 * Get workflow library with filtering (Story 3.5 - Task 2.1)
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
 * POST /api/v1/workflows/:id/archive
 * Archive a workflow (Story 3.5 - Task 2.2)
 */
export async function archiveWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;

    if (!username) {
      throw new ValidationError('User authentication is required');
    }

    // Check if user is creator or Admin
    const workflow = await prisma.workflow.findUnique({
      where: { id },
    });

    if (!workflow) {
      throw new NotFoundError('Workflow not found');
    }

    // Compare username stored in createdBy
    if (workflow.createdBy !== username && req.user?.role !== 'Admin') {
      throw new ForbiddenError('Only the creator or Admin can archive this workflow');
    }

    const archivedWorkflow = await workflowService.archiveWorkflow(id, username);

    logger.info(`Workflow archived: ID=${id}, user=${username}`);

    res.status(200).json(archivedWorkflow);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/publish
 * Publish a workflow (Story 3.5 - Task 2.3)
 */
export async function publishWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;

    if (!username) {
      throw new ValidationError('User authentication is required');
    }

    // Check if user is creator or Admin
    const workflow = await prisma.workflow.findUnique({
      where: { id },
    });

    if (!workflow) {
      throw new NotFoundError('Workflow not found');
    }

    // Compare username stored in createdBy
    if (workflow.createdBy !== username && req.user?.role !== 'Admin') {
      throw new ForbiddenError('Only the creator or Admin can publish this workflow');
    }

    const publishedWorkflow = await workflowService.publishWorkflow(id, username);

    logger.info(`Workflow published: ID=${id}, user=${username}`);

    res.status(200).json(publishedWorkflow);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/workflows/search-by-component
 * Search workflows by component (Story 3.5 - Task 2.9)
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

    const workflows = await workflowService.searchWorkflowsByComponent(
      validationResult.data.componentId
    );

    res.status(200).json({
      workflows: workflows,
    });
  } catch (error) {
    next(error);
  }
}
