/**
 * Workflow Store
 * Story 3.2: Drag-and-Drop Workflow Builder
 * Manages workflow builder state with immer for immutable updates
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { enableMapSet } from 'immer';
import type {
  Workflow,
  WorkflowStep,
  ValidationError,
  ValidationWarning,
  PreviewConsumptionResponse,
  ValidateResourcesResponse,
  WorkflowValidationResult,
  DryRunResult,
  ValidationHistoryEntry,
  WorkflowLibraryFilters,
  WorkflowAnalytics,
  WorkflowVersion,
} from '@shared/types/workflow';

// Enable Map/Set support in Immer
enableMapSet();

interface WorkflowState {
  // Current workflow being edited
  currentWorkflow: Workflow | null;

  // Steps mapped by ID for O(1) lookups
  steps: Map<string, WorkflowStep>;

  // Validation results
  validationErrors: ValidationError[];
  validationWarnings: ValidationWarning[];

  // Story 3.3: Resource consumption state
  consumptionPreview: PreviewConsumptionResponse | null;
  resourceValidation: ValidateResourcesResponse | null;
  isLoadingConsumption: boolean;

  // Story 3.4: Validation and Testing state
  validationResult: WorkflowValidationResult | null;
  dryRunResult: DryRunResult | null;
  validationHistory: ValidationHistoryEntry[];
  isValidating: boolean;
  isRunningDryRun: boolean;
  isLoadingHistory: boolean;

  // Story 3.5: Library Management state
  workflowLibrary: Workflow[];
  libraryTotal: number;
  libraryFilters: WorkflowLibraryFilters;
  isLoadingLibrary: boolean;
  analytics: Record<string, WorkflowAnalytics>; // Cached analytics by workflow ID
  versionHistory: Record<string, WorkflowVersion[]>; // Cached version history by workflow ID

  // UI state
  isDirty: boolean;
  lastSaved: Date | null;
  selectedStepId: string | null;

  // Actions
  loadWorkflow: (workflow: Workflow) => void;
  setCurrentWorkflow: (workflow: Workflow | null) => void;
  addStep: (step: WorkflowStep) => void;
  updateStep: (stepId: string, updates: Partial<WorkflowStep>) => void;
  removeStep: (stepId: string) => void;
  reorderSteps: (newOrder: string[]) => void;
  setValidationResults: (
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ) => void;
  setSelectedStep: (stepId: string | null) => void;
  markSaved: () => void;
  markDirty: () => void;
  reset: () => void;

  // Story 3.3: Consumption actions
  setConsumptionPreview: (preview: PreviewConsumptionResponse | null) => void;
  setResourceValidation: (validation: ValidateResourcesResponse | null) => void;
  setLoadingConsumption: (isLoading: boolean) => void;

  // Story 3.4: Validation and Testing actions
  setValidationResult: (result: WorkflowValidationResult | null) => void;
  setDryRunResult: (result: DryRunResult | null) => void;
  setValidationHistory: (history: ValidationHistoryEntry[]) => void;
  setValidating: (isValidating: boolean) => void;
  setRunningDryRun: (isRunning: boolean) => void;
  setLoadingHistory: (isLoading: boolean) => void;

  // Story 3.5: Library Management actions
  setWorkflowLibrary: (workflows: Workflow[], total: number) => void;
  setLibraryFilters: (filters: WorkflowLibraryFilters) => void;
  setLoadingLibrary: (isLoading: boolean) => void;
  updateWorkflowInLibrary: (workflow: Workflow) => void;
  removeWorkflowFromLibrary: (id: string) => void;
  setAnalytics: (workflowId: string, analytics: WorkflowAnalytics) => void;
  setVersionHistory: (workflowId: string, versions: WorkflowVersion[]) => void;

  // Workflow metadata update action
  updateWorkflowMetadata: (updates: Partial<Pick<Workflow, 'name' | 'description' | 'productLine'>>) => void;
}

const initialState = {
  currentWorkflow: null,
  steps: new Map<string, WorkflowStep>(),
  validationErrors: [],
  validationWarnings: [],
  consumptionPreview: null,
  resourceValidation: null,
  isLoadingConsumption: false,
  // Story 3.4: Validation and Testing state
  validationResult: null,
  dryRunResult: null,
  validationHistory: [],
  isValidating: false,
  isRunningDryRun: false,
  isLoadingHistory: false,
  // Story 3.5: Library Management state
  workflowLibrary: [],
  libraryTotal: 0,
  libraryFilters: {},
  isLoadingLibrary: false,
  analytics: {},
  versionHistory: {},
  isDirty: false,
  lastSaved: null,
  selectedStepId: null,
};

/**
 * Workflow store using Zustand with immer middleware
 * Immer allows mutable-style updates while maintaining immutability
 */
export const useWorkflowStore = create<WorkflowState>()(
  immer((set) => ({
    ...initialState,

    loadWorkflow: (workflow) => {
      set((state) => {
        state.currentWorkflow = workflow;
        state.steps.clear();

        // Populate steps map - ensure steps array exists
        if (workflow.steps && Array.isArray(workflow.steps)) {
          workflow.steps.forEach((step) => {
            state.steps.set(step.id, step);
          });
        }

        state.isDirty = false;
        state.lastSaved = new Date();
        state.validationErrors = [];
        state.validationWarnings = [];

        // Clear consumption/validation state to prevent stale data from previous workflows
        state.consumptionPreview = null;
        state.resourceValidation = null;
        state.validationResult = null;
        state.dryRunResult = null;
        state.validationHistory = [];
      });
    },

    setCurrentWorkflow: (workflow) => {
      set((state) => {
        state.currentWorkflow = workflow;
      });
    },

    addStep: (step) => {
      set((state) => {
        state.steps.set(step.id, step);

        // Update workflow steps array
        if (state.currentWorkflow) {
          if (!state.currentWorkflow.steps) {
            state.currentWorkflow.steps = [];
          }
          state.currentWorkflow.steps.push(step);
        }

        state.isDirty = true;
      });
    },

    updateStep: (stepId, updates) => {
      set((state) => {
        const step = state.steps.get(stepId);
        if (step) {
          // Update step in map
          Object.assign(step, updates);

          // Update step in workflow array
          if (state.currentWorkflow && state.currentWorkflow.steps) {
            const index = state.currentWorkflow.steps.findIndex(s => s.id === stepId);
            if (index !== -1) {
              Object.assign(state.currentWorkflow.steps[index], updates);
            }
          }

          state.isDirty = true;
        }
      });
    },

    removeStep: (stepId) => {
      set((state) => {
        state.steps.delete(stepId);

        // Remove from workflow steps array
        if (state.currentWorkflow && state.currentWorkflow.steps) {
          state.currentWorkflow.steps = state.currentWorkflow.steps.filter(
            s => s.id !== stepId
          );
        }

        // Clear selection if removed step was selected
        if (state.selectedStepId === stepId) {
          state.selectedStepId = null;
        }

        state.isDirty = true;
      });
    },

    reorderSteps: (newOrder) => {
      set((state) => {
        if (!state.currentWorkflow) return;

        // Reorder steps based on newOrder array (array of step IDs)
        const reordered: WorkflowStep[] = [];

        newOrder.forEach((stepId, index) => {
          const step = state.steps.get(stepId);
          if (step) {
            const updatedStep = { ...step, order: index };
            reordered.push(updatedStep);
            state.steps.set(stepId, updatedStep);
          }
        });

        state.currentWorkflow.steps = reordered;
        state.isDirty = true;
      });
    },

    setValidationResults: (errors, warnings) => {
      set((state) => {
        state.validationErrors = errors;
        state.validationWarnings = warnings;
      });
    },

    setSelectedStep: (stepId) => {
      set((state) => {
        state.selectedStepId = stepId;
      });
    },

    markSaved: () => {
      set((state) => {
        state.isDirty = false;
        state.lastSaved = new Date();
      });
    },

    markDirty: () => {
      set((state) => {
        state.isDirty = true;
      });
    },

    reset: () => {
      set(initialState);
    },

    // Story 3.3: Consumption actions
    setConsumptionPreview: (preview) => {
      set((state) => {
        state.consumptionPreview = preview;
      });
    },

    setResourceValidation: (validation) => {
      set((state) => {
        state.resourceValidation = validation;
      });
    },

    setLoadingConsumption: (isLoading) => {
      set((state) => {
        state.isLoadingConsumption = isLoading;
      });
    },

    // Story 3.4: Validation and Testing actions
    setValidationResult: (result) => {
      set((state) => {
        state.validationResult = result;
      });
    },

    setDryRunResult: (result) => {
      set((state) => {
        state.dryRunResult = result;
      });
    },

    setValidationHistory: (history) => {
      set((state) => {
        state.validationHistory = history;
      });
    },

    setValidating: (isValidating) => {
      set((state) => {
        state.isValidating = isValidating;
      });
    },

    setRunningDryRun: (isRunning) => {
      set((state) => {
        state.isRunningDryRun = isRunning;
      });
    },

    setLoadingHistory: (isLoading) => {
      set((state) => {
        state.isLoadingHistory = isLoading;
      });
    },

    // Story 3.5: Library Management actions
    setWorkflowLibrary: (workflows, total) => {
      set((state) => {
        state.workflowLibrary = workflows;
        state.libraryTotal = total;
      });
    },

    setLibraryFilters: (filters) => {
      set((state) => {
        state.libraryFilters = filters;
      });
    },

    setLoadingLibrary: (isLoading) => {
      set((state) => {
        state.isLoadingLibrary = isLoading;
      });
    },

    updateWorkflowInLibrary: (workflow) => {
      set((state) => {
        const index = state.workflowLibrary.findIndex(w => w.id === workflow.id);
        if (index !== -1) {
          state.workflowLibrary[index] = workflow;
        }
      });
    },

    removeWorkflowFromLibrary: (id) => {
      set((state) => {
        state.workflowLibrary = state.workflowLibrary.filter(w => w.id !== id);
        state.libraryTotal = Math.max(0, state.libraryTotal - 1);
      });
    },

    setAnalytics: (workflowId, analytics) => {
      set((state) => {
        state.analytics[workflowId] = analytics;
      });
    },

    setVersionHistory: (workflowId, versions) => {
      set((state) => {
        state.versionHistory[workflowId] = versions;
      });
    },

    updateWorkflowMetadata: (updates) => {
      set((state) => {
        if (state.currentWorkflow) {
          Object.assign(state.currentWorkflow, updates);
          state.isDirty = true;
        }
      });
    },
  }))
);
