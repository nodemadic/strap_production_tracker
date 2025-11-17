/**
 * Unit Tests for workflowStore Validation State and Actions
 * Story 3.4: Task 16 - Frontend Unit Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useWorkflowStore } from '@/stores/workflowStore';
import type {
  WorkflowValidationResult,
  DryRunResult,
  ValidationHistoryEntry,
  ValidationError,
  ValidationWarning,
  StepSnapshot,
} from '@shared/types/workflow';

describe('workflowStore - Validation State', () => {
  beforeEach(() => {
    // Reset store before each test
    useWorkflowStore.getState().reset();
  });

  describe('setValidationResult', () => {
    it('sets validation result correctly', () => {
      const mockResult: WorkflowValidationResult = {
        valid: true,
        errors: [],
        warnings: [],
        validatedAt: new Date(),
        workflowId: 'workflow-1',
        workflowVersion: 1,
      };

      useWorkflowStore.getState().setValidationResult(mockResult);

      expect(useWorkflowStore.getState().validationResult).toEqual(mockResult);
    });

    it('updates validation result when called multiple times', () => {
      const firstResult: WorkflowValidationResult = {
        valid: false,
        errors: [{ type: 'error1', message: 'Error 1', stepId: 'step-1' }],
        warnings: [],
        validatedAt: new Date(),
        workflowId: 'workflow-1',
        workflowVersion: 1,
      };

      const secondResult: WorkflowValidationResult = {
        valid: true,
        errors: [],
        warnings: [{ type: 'warning1', message: 'Warning 1', stepId: 'step-1' }],
        validatedAt: new Date(),
        workflowId: 'workflow-1',
        workflowVersion: 2,
      };

      useWorkflowStore.getState().setValidationResult(firstResult);
      expect(useWorkflowStore.getState().validationResult).toEqual(firstResult);

      useWorkflowStore.getState().setValidationResult(secondResult);
      expect(useWorkflowStore.getState().validationResult).toEqual(secondResult);
    });

    it('allows clearing validation result by setting null', () => {
      const mockResult: WorkflowValidationResult = {
        valid: true,
        errors: [],
        warnings: [],
        validatedAt: new Date(),
        workflowId: 'workflow-1',
        workflowVersion: 1,
      };

      useWorkflowStore.getState().setValidationResult(mockResult);
      expect(useWorkflowStore.getState().validationResult).not.toBeNull();

      useWorkflowStore.getState().setValidationResult(null);
      expect(useWorkflowStore.getState().validationResult).toBeNull();
    });
  });

  describe('setDryRunResult', () => {
    it('sets dry-run result correctly', () => {
      const mockStepSnapshot: StepSnapshot = {
        stepId: 'step-1',
        stepName: 'Test Step',
        timestamp: new Date(),
        inventoryState: { 'comp-1': 100 },
        strapState: {
          currentStepIndex: 0,
          status: 'in_progress',
          pcbAssigned: false,
          components: [],
        },
        performanceMetrics: {
          executionTime: 100,
          complexityScore: 2,
        },
      };

      const mockResult: DryRunResult = {
        success: true,
        executionTrace: [mockStepSnapshot],
        totalExecutionTime: 100,
        errors: [],
        performanceAnalysis: {
          estimatedTotalTime: 100,
          bottlenecks: [],
        },
      };

      useWorkflowStore.getState().setDryRunResult(mockResult);

      expect(useWorkflowStore.getState().dryRunResult).toEqual(mockResult);
    });

    it('updates dry-run result when called multiple times', () => {
      const firstResult: DryRunResult = {
        success: false,
        executionTrace: [],
        totalExecutionTime: 0,
        errors: ['Error 1'],
        performanceAnalysis: {
          estimatedTotalTime: 0,
          bottlenecks: [],
        },
      };

      const secondResult: DryRunResult = {
        success: true,
        executionTrace: [],
        totalExecutionTime: 500,
        errors: [],
        performanceAnalysis: {
          estimatedTotalTime: 500,
          bottlenecks: [],
        },
      };

      useWorkflowStore.getState().setDryRunResult(firstResult);
      expect(useWorkflowStore.getState().dryRunResult).toEqual(firstResult);

      useWorkflowStore.getState().setDryRunResult(secondResult);
      expect(useWorkflowStore.getState().dryRunResult).toEqual(secondResult);
    });

    it('allows clearing dry-run result by setting null', () => {
      const mockResult: DryRunResult = {
        success: true,
        executionTrace: [],
        totalExecutionTime: 100,
        errors: [],
        performanceAnalysis: {
          estimatedTotalTime: 100,
          bottlenecks: [],
        },
      };

      useWorkflowStore.getState().setDryRunResult(mockResult);
      expect(useWorkflowStore.getState().dryRunResult).not.toBeNull();

      useWorkflowStore.getState().setDryRunResult(null);
      expect(useWorkflowStore.getState().dryRunResult).toBeNull();
    });
  });

  describe('setValidationHistory', () => {
    it('sets validation history correctly', () => {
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
          performedAt: new Date(),
        },
        {
          id: 'val-2',
          workflowId: 'workflow-1',
          workflowVersion: 2,
          validationType: 'structure',
          result: 'failed',
          errorCount: 2,
          warningCount: 1,
          performedBy: 'user-2',
          performedAt: new Date(),
        },
      ];

      useWorkflowStore.getState().setValidationHistory(mockHistory);

      expect(useWorkflowStore.getState().validationHistory).toEqual(mockHistory);
      expect(useWorkflowStore.getState().validationHistory).toHaveLength(2);
    });

    it('replaces existing validation history', () => {
      const firstHistory: ValidationHistoryEntry[] = [
        {
          id: 'val-1',
          workflowId: 'workflow-1',
          workflowVersion: 1,
          validationType: 'full',
          result: 'passed',
          errorCount: 0,
          warningCount: 0,
          performedBy: 'user-1',
          performedAt: new Date(),
        },
      ];

      const secondHistory: ValidationHistoryEntry[] = [
        {
          id: 'val-2',
          workflowId: 'workflow-1',
          workflowVersion: 2,
          validationType: 'full',
          result: 'failed',
          errorCount: 1,
          warningCount: 0,
          performedBy: 'user-2',
          performedAt: new Date(),
        },
        {
          id: 'val-3',
          workflowId: 'workflow-1',
          workflowVersion: 3,
          validationType: 'full',
          result: 'passed',
          errorCount: 0,
          warningCount: 1,
          performedBy: 'user-3',
          performedAt: new Date(),
        },
      ];

      useWorkflowStore.getState().setValidationHistory(firstHistory);
      expect(useWorkflowStore.getState().validationHistory).toHaveLength(1);

      useWorkflowStore.getState().setValidationHistory(secondHistory);
      expect(useWorkflowStore.getState().validationHistory).toHaveLength(2);
      expect(useWorkflowStore.getState().validationHistory).toEqual(secondHistory);
    });

    it('allows clearing validation history with empty array', () => {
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
          performedAt: new Date(),
        },
      ];

      useWorkflowStore.getState().setValidationHistory(mockHistory);
      expect(useWorkflowStore.getState().validationHistory).toHaveLength(1);

      useWorkflowStore.getState().setValidationHistory([]);
      expect(useWorkflowStore.getState().validationHistory).toHaveLength(0);
    });
  });

  describe('setValidating', () => {
    it('sets validating state to true', () => {
      expect(useWorkflowStore.getState().isValidating).toBe(false);

      useWorkflowStore.getState().setValidating(true);

      expect(useWorkflowStore.getState().isValidating).toBe(true);
    });

    it('sets validating state to false', () => {
      useWorkflowStore.getState().setValidating(true);
      expect(useWorkflowStore.getState().isValidating).toBe(true);

      useWorkflowStore.getState().setValidating(false);

      expect(useWorkflowStore.getState().isValidating).toBe(false);
    });

    it('toggles validating state correctly', () => {
      useWorkflowStore.getState().setValidating(true);
      expect(useWorkflowStore.getState().isValidating).toBe(true);

      useWorkflowStore.getState().setValidating(false);
      expect(useWorkflowStore.getState().isValidating).toBe(false);

      useWorkflowStore.getState().setValidating(true);
      expect(useWorkflowStore.getState().isValidating).toBe(true);
    });
  });

  describe('setRunningDryRun', () => {
    it('sets dry-run running state to true', () => {
      expect(useWorkflowStore.getState().isRunningDryRun).toBe(false);

      useWorkflowStore.getState().setRunningDryRun(true);

      expect(useWorkflowStore.getState().isRunningDryRun).toBe(true);
    });

    it('sets dry-run running state to false', () => {
      useWorkflowStore.getState().setRunningDryRun(true);
      expect(useWorkflowStore.getState().isRunningDryRun).toBe(true);

      useWorkflowStore.getState().setRunningDryRun(false);

      expect(useWorkflowStore.getState().isRunningDryRun).toBe(false);
    });
  });

  describe('setLoadingHistory', () => {
    it('sets loading history state to true', () => {
      expect(useWorkflowStore.getState().isLoadingHistory).toBe(false);

      useWorkflowStore.getState().setLoadingHistory(true);

      expect(useWorkflowStore.getState().isLoadingHistory).toBe(true);
    });

    it('sets loading history state to false', () => {
      useWorkflowStore.getState().setLoadingHistory(true);
      expect(useWorkflowStore.getState().isLoadingHistory).toBe(true);

      useWorkflowStore.getState().setLoadingHistory(false);

      expect(useWorkflowStore.getState().isLoadingHistory).toBe(false);
    });
  });

  describe('reset', () => {
    it('resets all validation state to initial values', () => {
      // Set various validation states
      const mockValidationResult: WorkflowValidationResult = {
        valid: false,
        errors: [{ type: 'error', message: 'Error', stepId: 'step-1' }],
        warnings: [],
        validatedAt: new Date(),
        workflowId: 'workflow-1',
        workflowVersion: 1,
      };

      const mockDryRunResult: DryRunResult = {
        success: true,
        executionTrace: [],
        totalExecutionTime: 500,
        errors: [],
        performanceAnalysis: {
          estimatedTotalTime: 500,
          bottlenecks: [],
        },
      };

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
          performedAt: new Date(),
        },
      ];

      useWorkflowStore.getState().setValidationResult(mockValidationResult);
      useWorkflowStore.getState().setDryRunResult(mockDryRunResult);
      useWorkflowStore.getState().setValidationHistory(mockHistory);
      useWorkflowStore.getState().setValidating(true);
      useWorkflowStore.getState().setRunningDryRun(true);
      useWorkflowStore.getState().setLoadingHistory(true);

      // Verify states are set
      expect(useWorkflowStore.getState().validationResult).not.toBeNull();
      expect(useWorkflowStore.getState().dryRunResult).not.toBeNull();
      expect(useWorkflowStore.getState().validationHistory).toHaveLength(1);
      expect(useWorkflowStore.getState().isValidating).toBe(true);
      expect(useWorkflowStore.getState().isRunningDryRun).toBe(true);
      expect(useWorkflowStore.getState().isLoadingHistory).toBe(true);

      // Reset
      useWorkflowStore.getState().reset();

      // Verify all states are reset
      expect(useWorkflowStore.getState().validationResult).toBeNull();
      expect(useWorkflowStore.getState().dryRunResult).toBeNull();
      expect(useWorkflowStore.getState().validationHistory).toEqual([]);
      expect(useWorkflowStore.getState().isValidating).toBe(false);
      expect(useWorkflowStore.getState().isRunningDryRun).toBe(false);
      expect(useWorkflowStore.getState().isLoadingHistory).toBe(false);
    });
  });

  describe('initial state', () => {
    it('has correct initial validation state', () => {
      const state = useWorkflowStore.getState();

      expect(state.validationResult).toBeNull();
      expect(state.dryRunResult).toBeNull();
      expect(state.validationHistory).toEqual([]);
      expect(state.isValidating).toBe(false);
      expect(state.isRunningDryRun).toBe(false);
      expect(state.isLoadingHistory).toBe(false);
    });
  });

  describe('concurrent state updates', () => {
    it('handles multiple state updates correctly', () => {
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
        executionTrace: [],
        totalExecutionTime: 100,
        errors: [],
        performanceAnalysis: {
          estimatedTotalTime: 100,
          bottlenecks: [],
        },
      };

      // Update multiple states
      useWorkflowStore.getState().setValidating(true);
      useWorkflowStore.getState().setValidationResult(mockValidationResult);
      useWorkflowStore.getState().setValidating(false);
      useWorkflowStore.getState().setRunningDryRun(true);
      useWorkflowStore.getState().setDryRunResult(mockDryRunResult);
      useWorkflowStore.getState().setRunningDryRun(false);

      // Verify final states
      expect(useWorkflowStore.getState().isValidating).toBe(false);
      expect(useWorkflowStore.getState().validationResult).toEqual(mockValidationResult);
      expect(useWorkflowStore.getState().isRunningDryRun).toBe(false);
      expect(useWorkflowStore.getState().dryRunResult).toEqual(mockDryRunResult);
    });
  });
});
