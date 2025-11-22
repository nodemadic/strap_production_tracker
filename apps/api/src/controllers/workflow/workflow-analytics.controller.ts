/**
 * Workflow Analytics Controller
 * Handles analytics and reporting operations
 */

import { Request, Response, NextFunction } from 'express';
import { WorkflowService } from '../../services/workflow.service';
import {
  ConsumptionReportQuerySchema,
  AnalyticsTimeRangeSchema,
} from '../../schemas/workflow.schema';
import { ValidationError } from '../../utils/errors';

const workflowService = new WorkflowService();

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

    const filters = {
      dateFrom: validationResult.data.dateFrom
        ? new Date(validationResult.data.dateFrom)
        : undefined,
      dateTo: validationResult.data.dateTo
        ? new Date(validationResult.data.dateTo)
        : undefined,
      componentId: validationResult.data.componentId,
      strapUid: validationResult.data.strapUid,
    };

    const report = await workflowService.getConsumptionReport(id, filters);

    res.status(200).json(report);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/workflows/:id/analytics
 * Get workflow analytics (Story 3.5 - Task 2.8)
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

    const timeRange = {
      from: validationResult.data.from ? new Date(validationResult.data.from) : undefined,
      to: validationResult.data.to ? new Date(validationResult.data.to) : undefined,
    };

    const analytics = await workflowService.getWorkflowAnalytics(id, timeRange);

    res.status(200).json(analytics);
  } catch (error) {
    next(error);
  }
}
