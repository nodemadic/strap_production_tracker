/**
 * Workflow Version Controller
 * Handles version history and rollback operations
 */

import { Request, Response, NextFunction } from 'express';
import { WorkflowService } from '../../services/workflow.service';
import { WorkflowIdParamSchema } from '../../schemas/workflow.schema';
import { ValidationError } from '../../utils/errors';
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
    const { name } = req.params;
    const versions = await workflowService.getWorkflowVersionHistory(name);

    res.status(200).json({
      data: versions,
      count: versions.length,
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
    const userId = req.user?.id;

    if (!userId) {
      throw new ValidationError('User ID is required');
    }

    // Parse and validate version from route parameter
    const targetVersion = parseInt(version, 10);
    if (isNaN(targetVersion) || targetVersion < 1) {
      throw new ValidationError('Version must be a positive integer');
    }

    const rolledBackWorkflow = await workflowService.rollbackWorkflow(
      id,
      targetVersion,
      userId
    );

    logger.info(
      `Workflow rolled back: ID=${id}, targetVersion=${targetVersion}, newVersion=${rolledBackWorkflow.version}, user=${userId}`
    );

    res.status(201).json(rolledBackWorkflow);
  } catch (error) {
    next(error);
  }
}
