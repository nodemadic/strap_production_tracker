/**
 * Workflow Routes
 *
 * Defines API endpoints for workflow management:
 * GET    /api/v1/workflows          - List workflows (with filtering)
 * POST   /api/v1/workflows          - Create workflow (Engineer, Admin only)
 * GET    /api/v1/workflows/:id      - Get single workflow
 * PUT    /api/v1/workflows/:id      - Update workflow (Engineer, Admin only)
 * DELETE /api/v1/workflows/:id      - Soft delete workflow (Engineer, Admin only)
 * POST   /api/v1/workflows/:id/duplicate - Duplicate workflow (Engineer, Admin only)
 * POST   /api/v1/workflows/:id/validate - Validate workflow structure
 */

import { Router } from 'express';
import * as workflowController from '../../controllers/workflow.controller';
import { authenticate, authorize } from '../../middleware/auth.middleware';

const router = Router();

// All workflow routes require authentication
router.use(authenticate);

// Public read routes (all authenticated users can view workflows)
router.get('/', workflowController.listWorkflows);
router.get('/:id', workflowController.getWorkflow);

// Write routes (Engineer and Admin only)
router.post(
  '/',
  authorize(['Engineer', 'Admin']),
  workflowController.createWorkflow
);

router.put(
  '/:id',
  authorize(['Engineer', 'Admin']),
  workflowController.updateWorkflow
);

router.delete(
  '/:id',
  authorize(['Engineer', 'Admin']),
  workflowController.deleteWorkflow
);

// Auto-save workflow endpoint (Engineer and Admin only) - Story 3.2 AC #7
router.patch(
  '/:id/autosave',
  authorize(['Engineer', 'Admin']),
  workflowController.autosaveWorkflow
);

// Duplicate workflow endpoint (Engineer and Admin only) - Story 3.2 AC #6
router.post(
  '/:id/duplicate',
  authorize(['Engineer', 'Admin']),
  workflowController.duplicateWorkflow
);

// Test workflow endpoint (Engineer and Admin only) - Story 3.2 AC #5
router.post(
  '/:id/test',
  authorize(['Engineer', 'Admin']),
  workflowController.testWorkflow
);

// Validation endpoint (Engineer and Admin only - useful for workflow builder UI)
router.post(
  '/:id/validate',
  authorize(['Engineer', 'Admin']),
  workflowController.validateWorkflow
);

// Story 3.3: Resource Consumption Endpoints
// Preview consumption (all authenticated users can preview)
router.post(
  '/:id/preview-consumption',
  workflowController.previewConsumption
);

// Validate resources for bulk production (all authenticated users)
router.post(
  '/:id/validate-resources',
  workflowController.validateResources
);

// Consumption report (all authenticated users can view reports)
router.get(
  '/:id/consumption-report',
  workflowController.getConsumptionReport
);

// Story 3.4: Workflow Validation and Testing Endpoints
// Dry-run execution (Engineer and Admin only) - AC #2, #4
router.post(
  '/:id/dry-run',
  authorize(['Engineer', 'Admin']),
  workflowController.dryRunWorkflow
);

// Generate test data (Engineer and Admin only) - AC #3
router.post(
  '/:id/generate-test-data',
  authorize(['Engineer', 'Admin']),
  workflowController.generateTestData
);

// Validation history (All authenticated users can view) - AC #7
router.get(
  '/:id/validation-history',
  workflowController.getValidationHistory
);

export default router;
