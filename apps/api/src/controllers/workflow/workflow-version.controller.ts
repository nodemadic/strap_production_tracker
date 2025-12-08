/**
 * Workflow Version Controller
 * Handles version history and rollback operations
 */

import { Request, Response, NextFunction } from 'express';
import { WorkflowService } from '../../services/workflow.service';
import { WorkflowIdParamSchema, CompareVersionsParamsSchema } from '../../schemas/workflow.schema';
import { ValidationError, NotFoundError, ForbiddenError } from '../../utils/errors';
import { prisma } from '../../utils/prisma';
import { logger } from '../../utils/logger';

const workflowService = new WorkflowService();

/**
 * GET /api/v1/workflows/:name/versions
 * Get version history for a workflow (Story 3.5 - Task 2.4)
 */
export async function getWorkflowVersionHistory(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // First check if the workflow exists
    const workflow = await prisma.workflow.findUnique({
      where: { id },
    });

    if (!workflow) {
      throw new NotFoundError('Workflow', id);
    }

    // Get versions by workflow name
    const versions = await workflowService.getWorkflowVersionHistory(workflow.name);

    res.status(200).json({
      versions: versions,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/rollback/:version
 * Rollback workflow to previous version (Story 3.5 - Task 2.5)
 */
export async function rollbackWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate workflow ID parameter
    const paramValidation = WorkflowIdParamSchema.safeParse({ id: req.params.id });
    if (!paramValidation.success) {
      throw new ValidationError(paramValidation.error.errors[0].message);
    }

    const { id } = paramValidation.data;
    const { version } = req.params;
    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;

    if (!username) {
      throw new ValidationError('User authentication is required');
    }

    // Parse and validate version from route parameter
    const targetVersion = parseInt(version, 10);
    if (isNaN(targetVersion) || targetVersion < 1) {
      throw new ValidationError('Version must be a positive integer');
    }

    // Check if workflow exists and user has permission
    const workflow = await prisma.workflow.findUnique({
      where: { id },
    });

    if (!workflow) {
      throw new NotFoundError('Workflow', id);
    }

    // Check if user is the creator or Admin (compare username stored in createdBy)
    if (workflow.createdBy !== username && req.user?.role !== 'Admin') {
      throw new ForbiddenError('Only the creator or Admin can rollback this workflow');
    }

    const rolledBackWorkflow = await workflowService.rollbackWorkflow(
      id,
      targetVersion,
      username
    );

    logger.info(
      `Workflow rolled back: ID=${id}, targetVersion=${targetVersion}, newVersion=${rolledBackWorkflow.version}, user=${username}`
    );

    res.status(201).json(rolledBackWorkflow);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/workflows/:id/compare/:otherId
 * Compare two workflow versions (Story 5.5 - AC #7)
 */
export async function compareWorkflowVersions(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate parameters
    const paramValidation = CompareVersionsParamsSchema.safeParse(req.params);
    if (!paramValidation.success) {
      throw new ValidationError(paramValidation.error.errors[0].message);
    }

    const { id, otherId } = paramValidation.data;

    const comparison = await workflowService.compareWorkflowVersions(id, otherId);

    logger.info(
      `Workflow versions compared: ${id} vs ${otherId}, differences=${comparison.differences.length}`
    );

    res.status(200).json(comparison);
  } catch (error) {
    next(error);
  }
}
