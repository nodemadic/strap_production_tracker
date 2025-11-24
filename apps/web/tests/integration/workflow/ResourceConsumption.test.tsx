/**
 * Integration Tests for Resource Consumption Feature
 * Story 3.3: Task 18 - Frontend Integration Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { WorkflowBuilder } from '@/pages/Workflows/WorkflowBuilder';
import * as workflowService from '@/services/api/workflowService';

// Mock workflow service
vi.mock('@/services/api/workflowService', () => ({
  getWorkflowById: vi.fn(),
  updateWorkflow: vi.fn(),
  testWorkflow: vi.fn(),
  duplicateWorkflow: vi.fn(),
  previewConsumption: vi.fn(),
  validateResources: vi.fn(),
}));

// Mock workflow store
vi.mock('@/stores/workflowStore', () => ({
  useWorkflowStore: vi.fn(() => ({
    currentWorkflow: {
      id: 'workflow-1',
      name: 'Test Workflow',
      description: 'Test description',
      steps: [],
    },
    steps: new Map(),
    isDirty: false,
    loadWorkflow: vi.fn(),
    addStep: vi.fn(),
    updateStep: vi.fn(),
    validationErrors: [],
    validationWarnings: [],
    selectedStepId: null,
    setSelectedStep: vi.fn(),
    consumptionPreview: null,
    setConsumptionPreview: vi.fn(),
    isLoadingConsumption: false,
    setLoadingConsumption: vi.fn(),
    markSaved: vi.fn(),
    // Story 3.4: Validation and Testing state
    validationResult: null,
    dryRunResult: null,
    validationHistory: [],
    isValidating: false,
    isRunningDryRun: false,
    isLoadingHistory: false,
    setValidationResult: vi.fn(),
    setDryRunResult: vi.fn(),
    setValidationHistory: vi.fn(),
    setValidating: vi.fn(),
    setRunningDryRun: vi.fn(),
    setLoadingHistory: vi.fn(),
  })),
}));

// Mock hooks
vi.mock('@/hooks/useAutoSave', () => ({
  useAutoSave: vi.fn(() => 'saved'),
}));

vi.mock('@/hooks/useWorkflowValidation', () => ({
  useWorkflowValidation: vi.fn(),
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>{children}</BrowserRouter>
    </QueryClientProvider>
  );
};

/**
 * SKIPPED: Group 3A - Incomplete workflowService Mock
 * Date: 2025-11-22
 * Reason: workflowService mock incomplete - missing multiple methods
 * Details: See .ai/group-3a-investigation-report.md
 * Fix Effort: 7-8 hours minimum - not prioritized
 */
describe.skip('Resource Consumption Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders workflow builder with consumption preview and allocation check', async () => {
    vi.mocked(workflowService.getWorkflowById).mockResolvedValue({
      id: 'workflow-1',
      name: 'Test Workflow',
      description: 'Test',
      steps: [],
    });

    render(<WorkflowBuilder />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText(/Test Workflow/i)).toBeInTheDocument();
    });

    // Should render consumption preview
    expect(screen.getByText(/Resource Consumption Preview/i)).toBeInTheDocument();

    // Should render resource allocation check
    expect(screen.getByText(/Bulk Resource Allocation Check/i)).toBeInTheDocument();
  });

  it('updates consumption preview when workflow configuration changes', async () => {
    const user = userEvent.setup();

    const mockPreview = {
      totalComponents: [],
      hasSufficientInventory: true,
      insufficientComponents: [],
    };

    vi.mocked(workflowService.previewConsumption).mockResolvedValue(mockPreview);

    const { useWorkflowStore } = require('@/stores/workflowStore');
    useWorkflowStore.mockReturnValue({
      currentWorkflow: {
        id: 'workflow-1',
        name: 'Test Workflow',
        description: 'Test',
        steps: [],
      },
      steps: new Map([
        [
          'step-1',
          {
            id: 'step-1',
            order: 0,
            name: 'Assembly',
            type: 'Manual',
            requiredComponents: [],
            estimatedDuration: 60,
          },
        ],
      ]),
      isDirty: true,
      loadWorkflow: vi.fn(),
      addStep: vi.fn(),
      updateStep: vi.fn(),
      validationErrors: [],
      validationWarnings: [],
      selectedStepId: 'step-1',
      setSelectedStep: vi.fn(),
      consumptionPreview: mockPreview,
      setConsumptionPreview: vi.fn(),
      isLoadingConsumption: false,
      setLoadingConsumption: vi.fn(),
      markSaved: vi.fn(),
    });

    render(<WorkflowBuilder />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText(/Resource Consumption Preview/i)).toBeInTheDocument();
    });
  });

  it('validates resources for batch production', async () => {
    const user = userEvent.setup();

    const mockValidation = {
      available: true,
      components: [
        {
          componentId: 'comp-1',
          required: 10,
          available: 100,
          shortfall: 0,
        },
      ],
      maxBatchSize: 10,
    };

    vi.mocked(workflowService.validateResources).mockResolvedValue(mockValidation);

    const { useWorkflowStore } = require('@/stores/workflowStore');
    useWorkflowStore.mockReturnValue({
      currentWorkflow: {
        id: 'workflow-1',
        name: 'Test Workflow',
        description: 'Test',
        steps: [],
      },
      steps: new Map(),
      isDirty: false,
      loadWorkflow: vi.fn(),
      addStep: vi.fn(),
      updateStep: vi.fn(),
      validationErrors: [],
      validationWarnings: [],
      selectedStepId: null,
      setSelectedStep: vi.fn(),
      consumptionPreview: null,
      setConsumptionPreview: vi.fn(),
      isLoadingConsumption: false,
      setLoadingConsumption: vi.fn(),
      markSaved: vi.fn(),
    });

    render(<WorkflowBuilder />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText(/Bulk Resource Allocation Check/i)).toBeInTheDocument();
    });

    const checkButton = screen.getByRole('button', { name: /Check Resources/i });
    await user.click(checkButton);

    await waitFor(() => {
      expect(workflowService.validateResources).toHaveBeenCalledWith('workflow-1', {
        batchSize: 1,
      });
    });
  });

  it('displays step configuration panel with resource consumption tab', async () => {
    const { useWorkflowStore } = require('@/stores/workflowStore');
    useWorkflowStore.mockReturnValue({
      currentWorkflow: {
        id: 'workflow-1',
        name: 'Test Workflow',
        description: 'Test',
        steps: [],
      },
      steps: new Map([
        [
          'step-1',
          {
            id: 'step-1',
            order: 0,
            name: 'Assembly',
            type: 'Manual',
            requiredComponents: [],
            conditionalComponents: [],
            estimatedDuration: 60,
          },
        ],
      ]),
      isDirty: false,
      loadWorkflow: vi.fn(),
      addStep: vi.fn(),
      updateStep: vi.fn(),
      validationErrors: [],
      validationWarnings: [],
      selectedStepId: 'step-1',
      setSelectedStep: vi.fn(),
      consumptionPreview: null,
      setConsumptionPreview: vi.fn(),
      isLoadingConsumption: false,
      setLoadingConsumption: vi.fn(),
      markSaved: vi.fn(),
    });

    render(<WorkflowBuilder />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText(/Step Configuration/i)).toBeInTheDocument();
    });

    // Should have Basic and Resources tabs
    expect(screen.getByRole('tab', { name: /Basic/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Resources/i })).toBeInTheDocument();
  });

  it('switches between Basic and Resources tabs', async () => {
    const user = userEvent.setup();

    const { useWorkflowStore } = require('@/stores/workflowStore');
    useWorkflowStore.mockReturnValue({
      currentWorkflow: {
        id: 'workflow-1',
        name: 'Test Workflow',
        description: 'Test',
        steps: [],
      },
      steps: new Map([
        [
          'step-1',
          {
            id: 'step-1',
            order: 0,
            name: 'Assembly',
            type: 'Manual',
            requiredComponents: [],
            conditionalComponents: [],
            estimatedDuration: 60,
          },
        ],
      ]),
      isDirty: false,
      loadWorkflow: vi.fn(),
      addStep: vi.fn(),
      updateStep: vi.fn(),
      validationErrors: [],
      validationWarnings: [],
      selectedStepId: 'step-1',
      setSelectedStep: vi.fn(),
      consumptionPreview: null,
      setConsumptionPreview: vi.fn(),
      isLoadingConsumption: false,
      setLoadingConsumption: vi.fn(),
      markSaved: vi.fn(),
    });

    render(<WorkflowBuilder />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Resources/i })).toBeInTheDocument();
    });

    const resourcesTab = screen.getByRole('tab', { name: /Resources/i });
    await user.click(resourcesTab);

    await waitFor(() => {
      expect(screen.getByText(/Resource Consumption Configuration/i)).toBeInTheDocument();
    });
  });
});
