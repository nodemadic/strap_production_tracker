/**
 * Workflow Service
 * Story 3.2: Drag-and-Drop Workflow Builder
 * Handles all workflow-related API requests
 */

import { apiClient } from './client';
import type {
  Workflow,
  CreateWorkflowDTO,
  UpdateWorkflowDTO,
  WorkflowFilters,
  WorkflowValidationResult,
  PreviewConsumptionRequest,
  PreviewConsumptionResponse,
  ValidateResourcesRequest,
  ValidateResourcesResponse,
  ConsumptionReportRequest,
  ConsumptionReportResponse,
  DryRunRequest,
  DryRunResult,
  TestDataRequest,
  TestDataResult,
  ValidationHistoryEntry,
  ValidationHistoryFilters,
  WorkflowLibraryFilters,
  WorkflowAnalytics,
  WorkflowVersion,
  WorkflowExport,
  CopyWorkflowRequest,
  WorkflowComparison,
} from '@shared/types/workflow';

const WORKFLOW_BASE_URL = '/workflows';

/**
 * Get all workflows with optional filters (AC #1)
 */
export const getWorkflows = async (filters?: WorkflowFilters): Promise<Workflow[]> => {
  const response = await apiClient.get<{ data: Workflow[]; count: number }>(
    WORKFLOW_BASE_URL,
    { params: filters }
  );
  return response.data.data;
};

/**
 * Get a single workflow by ID
 */
export const getWorkflowById = async (id: string): Promise<Workflow> => {
  const response = await apiClient.get<Workflow>(`${WORKFLOW_BASE_URL}/${id}`);
  return response.data;
};

/**
 * Create a new workflow (AC #1)
 */
export const createWorkflow = async (data: CreateWorkflowDTO): Promise<Workflow> => {
  const response = await apiClient.post<Workflow>(WORKFLOW_BASE_URL, data);
  return response.data;
};

/**
 * Update an existing workflow
 */
export const updateWorkflow = async (
  id: string,
  data: UpdateWorkflowDTO
): Promise<Workflow> => {
  const response = await apiClient.put<Workflow>(`${WORKFLOW_BASE_URL}/${id}`, data);
  return response.data;
};

/**
 * Soft delete a workflow
 */
export const deleteWorkflow = async (id: string): Promise<void> => {
  await apiClient.delete(`${WORKFLOW_BASE_URL}/${id}`);
};

/**
 * Duplicate an existing workflow (AC #6)
 */
export const duplicateWorkflow = async (id: string): Promise<Workflow> => {
  const response = await apiClient.post<Workflow>(
    `${WORKFLOW_BASE_URL}/${id}/duplicate`
  );
  return response.data;
};

/**
 * Auto-save workflow draft without validation (AC #7)
 */
export const autosaveWorkflow = async (
  id: string,
  updates: Partial<UpdateWorkflowDTO>
): Promise<{ id: string; name: string; updatedAt: Date; message: string }> => {
  const response = await apiClient.patch(
    `${WORKFLOW_BASE_URL}/${id}/autosave`,
    updates
  );
  return response.data;
};

/**
 * Validate workflow structure (AC #4)
 */
export const validateWorkflow = async (
  steps: any[]
): Promise<WorkflowValidationResult> => {
  const response = await apiClient.post<WorkflowValidationResult>(
    `${WORKFLOW_BASE_URL}/validate`,
    { steps }
  );
  return response.data;
};

/**
 * Test workflow execution in dry-run mode (AC #5)
 */
export const testWorkflow = async (
  id: string,
  testParams?: {
    mockComponents?: Record<string, number>;
    mockQuantities?: Record<string, number>;
  }
): Promise<{
  success: boolean;
  steps: Array<{
    stepId: string;
    stepName: string;
    order: number;
    status: 'success' | 'warning' | 'error';
    duration: number;
    resourcesConsumed: Array<{
      componentId: string;
      quantity: number;
    }>;
    messages: string[];
  }>;
  totalDuration: number;
  totalResourcesConsumed: Record<string, number>;
}> => {
  const response = await apiClient.post(
    `${WORKFLOW_BASE_URL}/${id}/test`,
    testParams || {}
  );
  return response.data;
};

/**
 * Preview consumption for a workflow (Story 3.3 - AC #3)
 */
export const previewConsumption = async (
  id: string,
  request: PreviewConsumptionRequest = {}
): Promise<PreviewConsumptionResponse> => {
  const response = await apiClient.post<PreviewConsumptionResponse>(
    `${WORKFLOW_BASE_URL}/${id}/preview-consumption`,
    request
  );
  return response.data;
};

/**
 * Validate resource availability for batch production (Story 3.3 - AC #4)
 */
export const validateResources = async (
  id: string,
  request: ValidateResourcesRequest = {}
): Promise<ValidateResourcesResponse> => {
  const response = await apiClient.post<ValidateResourcesResponse>(
    `${WORKFLOW_BASE_URL}/${id}/validate-resources`,
    request
  );
  return response.data;
};

/**
 * Get consumption report (Story 3.3 - AC #7)
 */
export const getConsumptionReport = async (
  id: string,
  params: ConsumptionReportRequest = {}
): Promise<ConsumptionReportResponse> => {
  const response = await apiClient.get<ConsumptionReportResponse>(
    `${WORKFLOW_BASE_URL}/${id}/consumption-report`,
    { params }
  );
  return response.data;
};

/**
 * Story 3.4: Workflow Validation and Testing
 */

/**
 * Validate workflow comprehensively (Story 3.4 - AC #1, #6)
 */
export const validateWorkflowComprehensive = async (
  id: string
): Promise<WorkflowValidationResult> => {
  const response = await apiClient.post<WorkflowValidationResult>(
    `${WORKFLOW_BASE_URL}/${id}/validate`
  );
  return response.data;
};

/**
 * Execute workflow in dry-run mode (Story 3.4 - AC #2, #4, #5)
 */
export const executeDryRun = async (
  id: string,
  request: DryRunRequest = {}
): Promise<DryRunResult> => {
  const response = await apiClient.post<DryRunResult>(
    `${WORKFLOW_BASE_URL}/${id}/dry-run`,
    request
  );
  return response.data;
};

/**
 * Generate test data for workflow simulation (Story 3.4 - AC #3)
 */
export const generateTestData = async (
  id: string,
  request: TestDataRequest
): Promise<TestDataResult> => {
  const response = await apiClient.post<TestDataResult>(
    `${WORKFLOW_BASE_URL}/${id}/generate-test-data`,
    request
  );
  return response.data;
};

/**
 * Get validation history for audit trail (Story 3.4 - AC #7)
 */
export const getValidationHistory = async (
  id: string,
  filters?: ValidationHistoryFilters
): Promise<ValidationHistoryEntry[]> => {
  const response = await apiClient.get<{ data: ValidationHistoryEntry[] }>(
    `${WORKFLOW_BASE_URL}/${id}/validation-history`,
    { params: filters }
  );
  return response.data.data;
};

/**
 * Story 3.5: Workflow Library Management
 */

/**
 * Get workflow library with filters (Story 3.5 - AC #1, #3, #4)
 */
export const getWorkflowLibrary = async (
  filters?: WorkflowLibraryFilters
): Promise<{ workflows: Workflow[]; total: number }> => {
  const response = await apiClient.get<{ workflows: Workflow[]; total: number }>(
    `${WORKFLOW_BASE_URL}/library`,
    { params: filters }
  );
  return response.data;
};

/**
 * Archive workflow (Story 3.5 - AC #3)
 */
export const archiveWorkflow = async (id: string): Promise<Workflow> => {
  const response = await apiClient.patch<Workflow>(
    `${WORKFLOW_BASE_URL}/${id}/archive`
  );
  return response.data;
};

/**
 * Publish workflow (Story 3.5 - AC #3)
 */
export const publishWorkflow = async (id: string): Promise<Workflow> => {
  const response = await apiClient.post<Workflow>(
    `${WORKFLOW_BASE_URL}/${id}/publish`
  );
  return response.data;
};

/**
 * Get version history for workflow (Story 3.5 - AC #2)
 */
export const getVersionHistory = async (
  id: string
): Promise<{ versions: WorkflowVersion[] }> => {
  const response = await apiClient.get<{ versions: WorkflowVersion[] }>(
    `${WORKFLOW_BASE_URL}/${id}/versions`
  );
  return response.data;
};

/**
 * Rollback workflow to specific version (Story 3.5 - AC #2)
 */
export const rollbackWorkflow = async (
  id: string,
  targetVersion: number
): Promise<Workflow> => {
  const response = await apiClient.post<Workflow>(
    `${WORKFLOW_BASE_URL}/${id}/rollback/${targetVersion}`
  );
  return response.data;
};

/**
 * Export workflow as JSON (Story 3.5 - AC #6)
 */
export const exportWorkflow = async (id: string): Promise<WorkflowExport> => {
  const response = await apiClient.get<WorkflowExport>(
    `${WORKFLOW_BASE_URL}/${id}/export`
  );
  return response.data;
};

/**
 * Import workflow from JSON file (Story 3.5 - AC #6)
 */
export const importWorkflow = async (data: WorkflowExport): Promise<Workflow> => {
  const response = await apiClient.post<Workflow>(
    `${WORKFLOW_BASE_URL}/import`,
    data
  );
  return response.data;
};

/**
 * Get workflow analytics (Story 3.5 - AC #5)
 */
export const getAnalytics = async (
  id: string,
  timeRange?: number
): Promise<WorkflowAnalytics> => {
  const response = await apiClient.get<WorkflowAnalytics>(
    `${WORKFLOW_BASE_URL}/${id}/analytics`,
    { params: timeRange ? { timeRange } : undefined }
  );
  return response.data;
};

/**
 * Search workflows by component (Story 3.5 - AC #4)
 */
export const searchByComponent = async (
  componentId: string
): Promise<{ workflows: Workflow[] }> => {
  const response = await apiClient.post<{ workflows: Workflow[] }>(
    `${WORKFLOW_BASE_URL}/search`,
    { componentId }
  );
  return response.data;
};

/**
 * Story 5.5: Workflow Versioning and Copying
 */

/**
 * Copy workflow with user-provided name (Story 5.5 - AC #4, #5)
 */
export const copyWorkflow = async (
  id: string,
  request: CopyWorkflowRequest
): Promise<Workflow> => {
  const response = await apiClient.post<Workflow>(
    `${WORKFLOW_BASE_URL}/${id}/copy`,
    request
  );
  return response.data;
};

/**
 * Compare two workflow versions (Story 5.5 - AC #7)
 */
export const compareVersions = async (
  id: string,
  otherId: string
): Promise<WorkflowComparison> => {
  const response = await apiClient.get<WorkflowComparison>(
    `${WORKFLOW_BASE_URL}/${id}/compare/${otherId}`
  );
  return response.data;
};

/**
 * Workflow Service object for easier import
 */
export const workflowService = {
  getWorkflows,
  getWorkflowById,
  createWorkflow,
  updateWorkflow,
  deleteWorkflow,
  duplicateWorkflow,
  autosaveWorkflow,
  validateWorkflow,
  testWorkflow,
  previewConsumption,
  validateResources,
  getConsumptionReport,
  // Story 3.4: Validation and Testing
  validateWorkflowComprehensive,
  executeDryRun,
  generateTestData,
  getValidationHistory,
  // Story 3.5: Library Management
  getWorkflowLibrary,
  archiveWorkflow,
  publishWorkflow,
  getVersionHistory,
  rollbackWorkflow,
  exportWorkflow,
  importWorkflow,
  getAnalytics,
  searchByComponent,
  // Story 5.5: Versioning and Copying
  copyWorkflow,
  compareVersions,
};

export default workflowService;
