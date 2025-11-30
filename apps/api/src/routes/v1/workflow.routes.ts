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

// CRITICAL: Static routes (without :id parameter) MUST come before parametrized routes
// Otherwise Express will match /:id first and static routes will never be reached

// Story 3.5: Workflow Library Management - Static Routes (must be before /:id routes)

// Get workflow library with filtering (Engineer and Admin only) - Task 3.1: AC #1, #3, #4
router.get(
  '/library',
  authorize(['Engineer', 'Admin']),
  workflowController.getWorkflowLibrary
);

// Import workflow from JSON (Engineer and Admin only) - Task 3.7: AC #6
router.post(
  '/import',
  authorize(['Engineer', 'Admin']),
  workflowController.importWorkflow
);

// Search workflows by component (Engineer and Admin only) - Task 3.9: AC #4
router.post(
  '/search',
  authorize(['Engineer', 'Admin']),
  workflowController.searchWorkflowsByComponent
);

// Stateless workflow validation (Engineer and Admin only) - Story 3.2 AC #4
// MUST come before POST / route to avoid path collision
router.post(
  '/validate',
  authorize(['Engineer', 'Admin']),
  workflowController.validateWorkflow
);

// List all workflows (all authenticated users can view)
router.get('/', workflowController.listWorkflows);

// Create workflow (Engineer and Admin only)
router.post(
  '/',
  authorize(['Engineer', 'Admin']),
  workflowController.createWorkflow
);

// Auto-save workflow endpoint (Engineer and Admin only) - Story 3.2 AC #7
router.patch(
  '/:id/autosave',
  authorize(['Engineer', 'Admin']),
  workflowController.autosaveWorkflow
);

// Archive workflow (Engineer and Admin only, owner or Admin) - Story 3.5 Task 3.2: AC #3
router.patch(
  '/:id/archive',
  authorize(['Engineer', 'Admin']),
  workflowController.archiveWorkflow
);

// Duplicate workflow endpoint (Engineer and Admin only) - Story 3.2 AC #6
router.post(
  '/:id/duplicate',
  authorize(['Engineer', 'Admin']),
  workflowController.duplicateWorkflow
);

// Copy workflow endpoint (Engineer and Admin only) - Story 5.5 AC #4, #5
router.post(
  '/:id/copy',
  authorize(['Engineer', 'Admin']),
  workflowController.copyWorkflow
);

// Publish workflow (Engineer and Admin only, owner or Admin) - Story 3.5 Task 3.3: AC #3
router.post(
  '/:id/publish',
  authorize(['Engineer', 'Admin']),
  workflowController.publishWorkflow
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

// Rollback workflow to version (Engineer and Admin only, owner or Admin) - Story 3.5 Task 3.5: AC #2
router.post(
  '/:id/rollback/:version',
  authorize(['Engineer', 'Admin']),
  workflowController.rollbackWorkflow
);

// Get workflow version history (Engineer and Admin only) - Story 3.5 Task 3.4: AC #2
router.get(
  '/:id/versions',
  authorize(['Engineer', 'Admin']),
  workflowController.getWorkflowVersionHistory
);

// Compare workflow versions (Engineer and Admin only) - Story 5.5: AC #7
router.get(
  '/:id/compare/:otherId',
  authorize(['Engineer', 'Admin']),
  workflowController.compareWorkflowVersions
);

// Consumption report (all authenticated users can view reports)
router.get(
  '/:id/consumption-report',
  workflowController.getConsumptionReport
);

// Validation history (All authenticated users can view) - Story 3.4 AC #7
router.get(
  '/:id/validation-history',
  workflowController.getValidationHistory
);

// Export workflow as JSON (Engineer and Admin only) - Story 3.5 Task 3.6: AC #6
router.get(
  '/:id/export',
  authorize(['Engineer', 'Admin']),
  workflowController.exportWorkflow
);

// Get workflow analytics (Engineer and Admin only) - Story 3.5 Task 3.8: AC #5
router.get(
  '/:id/analytics',
  authorize(['Engineer', 'Admin']),
  workflowController.getWorkflowAnalytics
);

// IMPORTANT: These generic parametrized routes MUST come last
// They will match any path, so all specific routes (like /:id/analytics, /:id/validate, etc.) must be defined first

// Get single workflow by ID (all authenticated users can view)
router.get('/:id', workflowController.getWorkflow);

// Update workflow (Engineer and Admin only)
router.put(
  '/:id',
  authorize(['Engineer', 'Admin']),
  workflowController.updateWorkflow
);

// Delete workflow (Engineer and Admin only)
router.delete(
  '/:id',
  authorize(['Engineer', 'Admin']),
  workflowController.deleteWorkflow
);

export default router;
