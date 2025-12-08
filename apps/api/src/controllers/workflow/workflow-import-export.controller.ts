/**
 * Workflow Import/Export Controller
 * Handles workflow import and export as JSON
 */

import { Request, Response, NextFunction } from 'express';
import { WorkflowService } from '../../services/workflow.service';
import { WorkflowImportSchema } from '../../schemas/workflow.schema';
import { ValidationError } from '../../utils/errors';
import { logger } from '../../utils/logger';

const workflowService = new WorkflowService();

/**
 * GET /api/v1/workflows/:id/export
 * Export workflow as JSON (Story 3.5 - Task 2.6)
 */
export async function exportWorkflow(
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

    const exportData = await workflowService.exportWorkflow(id, username);

    logger.info(`Workflow exported: ID=${id}, user=${username}`);

    // Set headers for file download
    res.setHeader('Content-Type', 'application/json');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="workflow-${exportData.workflow.name}-v${exportData.workflow.version}.json"`
    );

    res.status(200).json(exportData);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/import
 * Import workflow from JSON (Story 3.5 - Task 2.7)
 */
export async function importWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Use username for audit field (not userId) - supports both Cognito and Mock auth
    const username = req.user?.username || req.user?.email;

    if (!username) {
      throw new ValidationError('User authentication is required');
    }

    // Validate request body
    const validationResult = WorkflowImportSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const importedWorkflow = await workflowService.importWorkflow(
      validationResult.data as any,
      username
    );

    logger.info(
      `Workflow imported: name=${importedWorkflow.name}, version=${importedWorkflow.version}, ID=${importedWorkflow.id}, user=${username}`
    );

    res.status(201).json(importedWorkflow);
  } catch (error) {
    next(error);
  }
}
