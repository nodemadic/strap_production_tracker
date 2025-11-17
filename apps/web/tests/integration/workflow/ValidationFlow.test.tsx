/**
 * Integration Tests for Workflow Validation Flow
 * Story 3.4: Task 17 - Frontend Integration Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { WorkflowBuilder } from '@/pages/Workflows/WorkflowBuilder';
import * as workflowService from '@/services/api/workflowService';
import type {
  WorkflowValidationResult,
  DryRunResult,
  StepSnapshot,
  TestDataResult,
  ValidationHistoryEntry,
} from '@shared/types/workflow';

// Mock workflow service
vi.mock('@/services/api/workflowService', () => ({
  getWorkflowById: vi.fn(),
  updateWorkflow: vi.fn(),
  validateWorkflow: vi.fn(),
  executeDryRun: vi.fn(),
  generateTestData: vi.fn(),
  generateTestDataAndRun: vi.fn(),
  getValidationHistory: vi.fn(),
}));

// Mock workflow store
vi.mock('@/stores/workflowStore', () => ({
  useWorkflowStore: vi.fn(() => ({
    currentWorkflow: {
      id: 'workflow-1',
      name: 'Test Workflow',
      description: 'Test description',
      productLine: 'respiration',
      steps: [],
      version: 1,
    },
    steps: new Map(),
    isDirty: false,
    loadWorkflow: vi.fn(),
    validationErrors: [],
    validationWarnings: [],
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

describe('Workflow Validation Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Workflow Validation Flow', () => {
    it('validates workflow and displays results', async () => {
      const user = userEvent.setup();

      const mockValidationResult: WorkflowValidationResult = {
        valid: false,
        errors: [
          {
            type: 'circular_dependency',
            message: 'Circular dependency detected between steps',
            stepId: 'step-1',
          },
        ],
        warnings: [
          {
            type: 'performance',
            message: 'Step may have performance issues',
            stepId: 'step-2',
          },
        ],
        validatedAt: new Date(),
        workflowId: 'workflow-1',
        workflowVersion: 1,
      };

      vi.mocked(workflowService.getWorkflowById).mockResolvedValue({
        id: 'workflow-1',
        name: 'Test Workflow',
        description: 'Test',
        productLine: 'respiration',
        steps: [],
        version: 1,
      });

      vi.mocked(workflowService.validateWorkflow).mockResolvedValue(mockValidationResult);

      const { useWorkflowStore } = await import('@/stores/workflowStore');
      const mockSetValidationResult = vi.fn();
      const mockSetValidating = vi.fn();

      useWorkflowStore.mockReturnValue({
        currentWorkflow: {
          id: 'workflow-1',
          name: 'Test Workflow',
          description: 'Test',
          productLine: 'respiration',
          steps: [],
          version: 1,
        },
        steps: new Map(),
        validationResult: null,
        isValidating: false,
        setValidationResult: mockSetValidationResult,
        setValidating: mockSetValidating,
      } as any);

      render(<WorkflowBuilder />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/Test Workflow/i)).toBeInTheDocument();
      });

      // Find and click validation button
      const validateButton = screen.getByRole('button', { name: /Validate Workflow/i });
      await user.click(validateButton);

      // Verify validation was called
      await waitFor(() => {
        expect(workflowService.validateWorkflow).toHaveBeenCalledWith('workflow-1');
      });

      // Verify store was updated
      await waitFor(() => {
        expect(mockSetValidating).toHaveBeenCalledWith(true);
        expect(mockSetValidationResult).toHaveBeenCalledWith(mockValidationResult);
      });
    });

    it('displays validation errors in the UI', async () => {
      const mockValidationResult: WorkflowValidationResult = {
        valid: false,
        errors: [
          {
            type: 'missing_resource',
            message: 'Component PCB-001 is not available',
            stepId: 'step-1',
          },
          {
            type: 'incompatible_components',
            message: 'Components are not compatible',
            stepId: 'step-2',
          },
        ],
        warnings: [],
        validatedAt: new Date(),
        workflowId: 'workflow-1',
        workflowVersion: 1,
      };

      const { useWorkflowStore } = await import('@/stores/workflowStore');
      useWorkflowStore.mockReturnValue({
        currentWorkflow: {
          id: 'workflow-1',
          name: 'Test Workflow',
          steps: [],
        },
        validationResult: mockValidationResult,
        isValidating: false,
      } as any);

      vi.mocked(workflowService.getWorkflowById).mockResolvedValue({
        id: 'workflow-1',
        name: 'Test Workflow',
        steps: [],
      });

      render(<WorkflowBuilder />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/Validation Failed/i)).toBeInTheDocument();
      });

      // Verify error messages are displayed
      expect(screen.getByText(/Component PCB-001 is not available/i)).toBeInTheDocument();
      expect(screen.getByText(/Components are not compatible/i)).toBeInTheDocument();
    });
  });

  describe('Dry-Run Execution Flow', () => {
    it('executes dry-run and displays step-by-step results', async () => {
      const user = userEvent.setup();

      const mockStepSnapshots: StepSnapshot[] = [
        {
          stepId: 'step-1',
          stepName: 'Assign PCB',
          timestamp: new Date(),
          inventoryState: { 'comp-1': 100 },
          strapState: {
            currentStepIndex: 0,
            status: 'in_progress',
            pcbAssigned: true,
            components: ['comp-1'],
          },
          performanceMetrics: {
            executionTime: 150,
            complexityScore: 2,
          },
        },
        {
          stepId: 'step-2',
          stepName: 'Install Components',
          timestamp: new Date(),
          inventoryState: { 'comp-1': 99, 'comp-2': 50 },
          strapState: {
            currentStepIndex: 1,
            status: 'in_progress',
            pcbAssigned: true,
            components: ['comp-1', 'comp-2'],
          },
          performanceMetrics: {
            executionTime: 200,
            complexityScore: 3,
          },
        },
      ];

      const mockDryRunResult: DryRunResult = {
        success: true,
        executionTrace: mockStepSnapshots,
        totalExecutionTime: 350,
        errors: [],
        performanceAnalysis: {
          estimatedTotalTime: 350,
          bottlenecks: [],
        },
      };

      vi.mocked(workflowService.getWorkflowById).mockResolvedValue({
        id: 'workflow-1',
        name: 'Test Workflow',
        steps: [],
      });

      vi.mocked(workflowService.executeDryRun).mockResolvedValue(mockDryRunResult);

      const { useWorkflowStore } = await import('@/stores/workflowStore');
      const mockSetDryRunResult = vi.fn();
      const mockSetRunningDryRun = vi.fn();

      useWorkflowStore.mockReturnValue({
        currentWorkflow: {
          id: 'workflow-1',
          name: 'Test Workflow',
          steps: [],
        },
        dryRunResult: null,
        isRunningDryRun: false,
        setDryRunResult: mockSetDryRunResult,
        setRunningDryRun: mockSetRunningDryRun,
      } as any);

      render(<WorkflowBuilder />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/Test Workflow/i)).toBeInTheDocument();
      });

      // Find and click dry-run button
      const dryRunButton = screen.getByRole('button', { name: /Execute Dry-Run/i });
      await user.click(dryRunButton);

      // Verify dry-run was called
      await waitFor(() => {
        expect(workflowService.executeDryRun).toHaveBeenCalledWith('workflow-1');
      });

      // Verify store was updated
      await waitFor(() => {
        expect(mockSetRunningDryRun).toHaveBeenCalledWith(true);
        expect(mockSetDryRunResult).toHaveBeenCalledWith(mockDryRunResult);
      });
    });

    it('displays dry-run execution trace in debugger', async () => {
      const mockStepSnapshots: StepSnapshot[] = [
        {
          stepId: 'step-1',
          stepName: 'Test Step',
          timestamp: new Date(),
          inventoryState: { 'comp-1': 50 },
          strapState: {
            currentStepIndex: 0,
            status: 'in_progress',
            pcbAssigned: false,
            components: [],
          },
          performanceMetrics: {
            executionTime: 100,
            complexityScore: 1,
          },
        },
      ];

      const mockDryRunResult: DryRunResult = {
        success: true,
        executionTrace: mockStepSnapshots,
        totalExecutionTime: 100,
        errors: [],
        performanceAnalysis: {
          estimatedTotalTime: 100,
          bottlenecks: [],
        },
      };

      const { useWorkflowStore } = await import('@/stores/workflowStore');
      useWorkflowStore.mockReturnValue({
        currentWorkflow: {
          id: 'workflow-1',
          name: 'Test Workflow',
          steps: [],
        },
        dryRunResult: mockDryRunResult,
        isRunningDryRun: false,
      } as any);

      vi.mocked(workflowService.getWorkflowById).mockResolvedValue({
        id: 'workflow-1',
        name: 'Test Workflow',
        steps: [],
      });

      render(<WorkflowBuilder />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/Execution Successful/i)).toBeInTheDocument();
      });

      // Verify step details are displayed
      expect(screen.getByText('Test Step')).toBeInTheDocument();
      expect(screen.getByText(/Total execution time: 100ms/i)).toBeInTheDocument();
    });
  });

  describe('Test Data Generation Flow', () => {
    it('generates test data for selected scenario', async () => {
      const user = userEvent.setup();

      const mockTestData: TestDataResult = {
        components: [
          {
            id: 'comp-1',
            sku: 'PCB-001',
            name: 'Respiration PCB',
            currentStock: 50,
          },
        ],
        strap: {
          productLine: 'respiration',
          uid: 'TEST-001',
          parameters: { length: 1500 },
        },
        parameters: {},
      };

      vi.mocked(workflowService.getWorkflowById).mockResolvedValue({
        id: 'workflow-1',
        name: 'Test Workflow',
        productLine: 'respiration',
        steps: [],
      });

      vi.mocked(workflowService.generateTestData).mockResolvedValue(mockTestData);

      render(<WorkflowBuilder />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/Test Workflow/i)).toBeInTheDocument();
      });

      // Select scenario
      const normalScenarioRadio = screen.getByRole('radio', { name: /Normal Flow/i });
      await user.click(normalScenarioRadio);

      // Generate test data
      const generateButton = screen.getByRole('button', { name: /Generate Test Data/i });
      await user.click(generateButton);

      // Verify test data generation was called
      await waitFor(() => {
        expect(workflowService.generateTestData).toHaveBeenCalledWith(
          'workflow-1',
          'normal',
          undefined
        );
      });
    });

    it('generates test data and executes dry-run', async () => {
      const user = userEvent.setup();

      const mockTestData: TestDataResult = {
        components: [],
        strap: {
          productLine: 'respiration',
          parameters: {},
        },
        parameters: {},
      };

      const mockDryRunResult: DryRunResult = {
        success: true,
        executionTrace: [],
        totalExecutionTime: 100,
        errors: [],
        performanceAnalysis: {
          estimatedTotalTime: 100,
          bottlenecks: [],
        },
      };

      vi.mocked(workflowService.getWorkflowById).mockResolvedValue({
        id: 'workflow-1',
        name: 'Test Workflow',
        steps: [],
      });

      vi.mocked(workflowService.generateTestDataAndRun).mockResolvedValue({
        testData: mockTestData,
        dryRunResult: mockDryRunResult,
      });

      render(<WorkflowBuilder />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/Test Workflow/i)).toBeInTheDocument();
      });

      // Generate and run
      const generateAndRunButton = screen.getByRole('button', {
        name: /Generate & Run Dry-Run/i,
      });
      await user.click(generateAndRunButton);

      // Verify both operations were called
      await waitFor(() => {
        expect(workflowService.generateTestDataAndRun).toHaveBeenCalledWith(
          'workflow-1',
          'normal',
          undefined
        );
      });
    });
  });

  describe('Performance Analysis Flow', () => {
    it('displays performance analysis after dry-run', async () => {
      const mockDryRunResult: DryRunResult = {
        success: true,
        executionTrace: [
          {
            stepId: 'step-1',
            stepName: 'Fast Step',
            timestamp: new Date(),
            inventoryState: {},
            strapState: {
              currentStepIndex: 0,
              status: 'in_progress',
              pcbAssigned: false,
              components: [],
            },
            performanceMetrics: {
              executionTime: 100,
              complexityScore: 1,
            },
          },
          {
            stepId: 'step-2',
            stepName: 'Slow Step',
            timestamp: new Date(),
            inventoryState: {},
            strapState: {
              currentStepIndex: 1,
              status: 'in_progress',
              pcbAssigned: false,
              components: [],
            },
            performanceMetrics: {
              executionTime: 800,
              complexityScore: 6,
            },
          },
        ],
        totalExecutionTime: 900,
        errors: [],
        performanceAnalysis: {
          estimatedTotalTime: 900,
          bottlenecks: [
            {
              stepIndex: 1,
              stepName: 'Slow Step',
              executionTime: 800,
              reason: 'Complex formula evaluation',
            },
          ],
        },
      };

      const { useWorkflowStore } = await import('@/stores/workflowStore');
      useWorkflowStore.mockReturnValue({
        currentWorkflow: {
          id: 'workflow-1',
          name: 'Test Workflow',
          steps: [],
        },
        dryRunResult: mockDryRunResult,
      } as any);

      vi.mocked(workflowService.getWorkflowById).mockResolvedValue({
        id: 'workflow-1',
        name: 'Test Workflow',
        steps: [],
      });

      render(<WorkflowBuilder />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/Performance Analysis/i)).toBeInTheDocument();
      });

      // Verify performance metrics are displayed
      expect(screen.getByText('900ms')).toBeInTheDocument();
      expect(screen.getByText(/Slow Step/i)).toBeInTheDocument();
      expect(screen.getByText(/Complex formula evaluation/i)).toBeInTheDocument();
    });
  });

  describe('Validation History Flow', () => {
    it('loads and displays validation history', async () => {
      const user = userEvent.setup();

      const mockHistory: ValidationHistoryEntry[] = [
        {
          id: 'val-1',
          workflowId: 'workflow-1',
          workflowVersion: 1,
          validationType: 'full',
          result: 'passed',
          errorCount: 0,
          warningCount: 0,
          performedBy: 'user-1',
          performedByName: 'John Doe',
          performedAt: new Date('2024-01-15T10:00:00Z'),
        },
        {
          id: 'val-2',
          workflowId: 'workflow-1',
          workflowVersion: 2,
          validationType: 'structure',
          result: 'failed',
          errorCount: 3,
          warningCount: 1,
          performedBy: 'user-2',
          performedByName: 'Jane Smith',
          performedAt: new Date('2024-01-16T15:30:00Z'),
        },
      ];

      vi.mocked(workflowService.getWorkflowById).mockResolvedValue({
        id: 'workflow-1',
        name: 'Test Workflow',
        steps: [],
      });

      vi.mocked(workflowService.getValidationHistory).mockResolvedValue(mockHistory);

      const { useWorkflowStore } = await import('@/stores/workflowStore');
      const mockSetValidationHistory = vi.fn();

      useWorkflowStore.mockReturnValue({
        currentWorkflow: {
          id: 'workflow-1',
          name: 'Test Workflow',
          steps: [],
        },
        validationHistory: [],
        isLoadingHistory: false,
        setValidationHistory: mockSetValidationHistory,
      } as any);

      render(<WorkflowBuilder />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/Test Workflow/i)).toBeInTheDocument();
      });

      // Trigger history load
      const refreshButton = screen.getByRole('button', { name: /Refresh history/i });
      await user.click(refreshButton);

      // Verify history was fetched
      await waitFor(() => {
        expect(workflowService.getValidationHistory).toHaveBeenCalledWith('workflow-1');
      });
    });

    it('filters validation history by status', async () => {
      const user = userEvent.setup();

      const mockHistory: ValidationHistoryEntry[] = [
        {
          id: 'val-1',
          workflowId: 'workflow-1',
          workflowVersion: 1,
          validationType: 'full',
          result: 'passed',
          errorCount: 0,
          warningCount: 0,
          performedBy: 'user-1',
          performedByName: 'Pass User',
          performedAt: new Date(),
        },
        {
          id: 'val-2',
          workflowId: 'workflow-1',
          workflowVersion: 2,
          validationType: 'full',
          result: 'failed',
          errorCount: 2,
          warningCount: 0,
          performedBy: 'user-2',
          performedByName: 'Fail User',
          performedAt: new Date(),
        },
      ];

      const { useWorkflowStore } = await import('@/stores/workflowStore');
      useWorkflowStore.mockReturnValue({
        currentWorkflow: {
          id: 'workflow-1',
          name: 'Test Workflow',
          steps: [],
        },
        validationHistory: mockHistory,
        isLoadingHistory: false,
      } as any);

      vi.mocked(workflowService.getWorkflowById).mockResolvedValue({
        id: 'workflow-1',
        name: 'Test Workflow',
        steps: [],
      });

      render(<WorkflowBuilder />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText('Pass User')).toBeInTheDocument();
        expect(screen.getByText('Fail User')).toBeInTheDocument();
      });

      // Apply filter
      const statusFilter = screen.getByLabelText(/Status/i);
      await user.click(statusFilter);

      const failedOption = screen.getByRole('option', { name: /Failed/i });
      await user.click(failedOption);

      // Verify only failed entries are shown
      await waitFor(() => {
        expect(screen.queryByText('Pass User')).not.toBeInTheDocument();
        expect(screen.getByText('Fail User')).toBeInTheDocument();
      });
    });
  });

  describe('Complete Validation Workflow', () => {
    it('completes full validation, dry-run, and performance analysis workflow', async () => {
      const user = userEvent.setup();

      const mockValidationResult: WorkflowValidationResult = {
        valid: true,
        errors: [],
        warnings: [],
        validatedAt: new Date(),
        workflowId: 'workflow-1',
        workflowVersion: 1,
      };

      const mockDryRunResult: DryRunResult = {
        success: true,
        executionTrace: [
          {
            stepId: 'step-1',
            stepName: 'Test Step',
            timestamp: new Date(),
            inventoryState: {},
            strapState: {
              currentStepIndex: 0,
              status: 'in_progress',
              pcbAssigned: false,
              components: [],
            },
            performanceMetrics: {
              executionTime: 100,
              complexityScore: 1,
            },
          },
        ],
        totalExecutionTime: 100,
        errors: [],
        performanceAnalysis: {
          estimatedTotalTime: 100,
          bottlenecks: [],
        },
      };

      vi.mocked(workflowService.getWorkflowById).mockResolvedValue({
        id: 'workflow-1',
        name: 'Test Workflow',
        steps: [],
      });

      vi.mocked(workflowService.validateWorkflow).mockResolvedValue(mockValidationResult);
      vi.mocked(workflowService.executeDryRun).mockResolvedValue(mockDryRunResult);

      render(<WorkflowBuilder />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/Test Workflow/i)).toBeInTheDocument();
      });

      // Step 1: Validate workflow
      const validateButton = screen.getByRole('button', { name: /Validate Workflow/i });
      await user.click(validateButton);

      await waitFor(() => {
        expect(workflowService.validateWorkflow).toHaveBeenCalled();
      });

      // Step 2: Execute dry-run
      const dryRunButton = screen.getByRole('button', { name: /Execute Dry-Run/i });
      await user.click(dryRunButton);

      await waitFor(() => {
        expect(workflowService.executeDryRun).toHaveBeenCalled();
      });

      // Step 3: Verify performance analysis is shown
      await waitFor(() => {
        expect(screen.getByText(/Performance Analysis/i)).toBeInTheDocument();
      });
    });
  });
});
