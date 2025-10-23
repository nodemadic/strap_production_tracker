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
};

export default workflowService;
