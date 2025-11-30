/**
 * Workflow Controller (Refactored)
 * Re-exports all workflow controller functions from modular controllers
 *
 * This controller composes modular workflow controllers:
 * - workflow-crud.controller: Basic CRUD operations
 * - workflow-validation.controller: Validation, testing, dry-run
 * - workflow-library.controller: Library search, archive, publish
 * - workflow-version.controller: Version history and rollback
 * - workflow-import-export.controller: JSON import/export
 * - workflow-analytics.controller: Analytics and reporting
 */

// CRUD Operations
export {
  createWorkflow,
  listWorkflows,
  getWorkflow,
  updateWorkflow,
  deleteWorkflow,
  duplicateWorkflow,
  autosaveWorkflow,
  copyWorkflow,
} from './workflow/workflow-crud.controller';

// Validation & Testing
export {
  testWorkflow,
  validateWorkflow,
  previewConsumption,
  validateResources,
  dryRunWorkflow,
  generateTestData,
  getValidationHistory,
} from './workflow/workflow-validation.controller';

// Library & Search
export {
  getWorkflowLibrary,
  archiveWorkflow,
  publishWorkflow,
  searchWorkflowsByComponent,
} from './workflow/workflow-library.controller';

// Version Management
export {
  getWorkflowVersionHistory,
  rollbackWorkflow,
  compareWorkflowVersions,
} from './workflow/workflow-version.controller';

// Import/Export
export {
  exportWorkflow,
  importWorkflow,
} from './workflow/workflow-import-export.controller';

// Analytics & Reporting
export {
  getConsumptionReport,
  getWorkflowAnalytics,
} from './workflow/workflow-analytics.controller';
