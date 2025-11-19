/**
 * Workflow Validation Controller
 * Handles workflow validation, testing, and dry-run operations
 */

import { Request, Response, NextFunction } from 'express';
import { WorkflowService } from '../../services/workflow.service';
import { WorkflowValidationService } from '../../services/workflow-validation.service';
import { WorkflowTestDataService } from '../../services/workflow-test-data.service';
import {
  PreviewConsumptionSchema,
  ValidateResourcesSchema,
  DryRunRequestSchema,
  TestDataRequestSchema,
  ValidateWorkflowRequestSchema,
  ValidationHistoryQuerySchema,
} from '../../schemas/workflow.schema';
import { ValidationError } from '../../utils/errors';
import { logger } from '../../utils/logger';

const workflowService = new WorkflowService();
const validationService = new WorkflowValidationService();
const testDataService = new WorkflowTestDataService();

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
 * Validate resource availability for a workflow (Story 3.3 - AC #1)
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

    const validation = await validationService.validateResources(
      id,
      validationResult.data.parameters
    );

    res.status(200).json(validation);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/dry-run
 * Execute workflow in dry-run mode (Story 3.4 - AC #4)
 */
export async function dryRunWorkflow(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;

    // Validate request body
    const validationResult = DryRunRequestSchema.safeParse(req.body);
    if (!validationResult.success) {
      throw new ValidationError(validationResult.error.errors[0].message);
    }

    const dryRunResult = await validationService.dryRun(id, validationResult.data);

    logger.info(`Dry-run executed for workflow: ID=${id}`);

    res.status(200).json(dryRunResult);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/v1/workflows/:id/generate-test-data
 * Generate realistic test data for workflow execution (Story 3.4 - AC #5)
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

    res.status(200).json(testData);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/v1/workflows/:id/validation-history
 * Get validation history for a workflow (Story 3.4 - AC #3)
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

    const history = await validationService.getValidationHistory(id, validationResult.data);

    res.status(200).json(history);
  } catch (error) {
    next(error);
  }
}
