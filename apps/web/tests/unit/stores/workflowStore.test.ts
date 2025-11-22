import { describe, it, expect, beforeEach } from 'vitest';
import { useWorkflowStore } from '@/stores/workflowStore';
import type { Workflow, WorkflowStep } from '@shared/types/workflow';

describe('workflowStore', () => {
  const mockStep: WorkflowStep = {
    id: 'step-1',
    order: 0,
    name: 'Test Step',
    type: 'Manual',
    requiredComponents: [],
    estimatedDuration: 60,
    instructions: 'Test instructions',
    validationRules: {},
  };

  const mockWorkflow: Workflow = {
    id: 'workflow-1',
    name: 'Test Workflow',
    version: 1,
    productLine: 'Respiration',
    description: 'Test workflow description',
    steps: [mockStep],
    isActive: false,
    isDefault: false,
    createdAt: new Date(),
    createdBy: 'user-1',
    updatedAt: new Date(),
  };

  beforeEach(() => {
    // Reset store before each test
    useWorkflowStore.getState().reset();
  });

  describe('initialization', () => {
    it('should initialize with default state', () => {
      const state = useWorkflowStore.getState();

      expect(state.currentWorkflow).toBeNull();
      expect(state.steps.size).toBe(0);
      expect(state.validationErrors).toEqual([]);
      expect(state.validationWarnings).toEqual([]);
      expect(state.isDirty).toBe(false);
      expect(state.lastSaved).toBeNull();
      expect(state.selectedStepId).toBeNull();
    });
  });

  describe('loadWorkflow', () => {
    it('should load workflow and populate steps map', () => {
      const { loadWorkflow } = useWorkflowStore.getState();
      loadWorkflow(mockWorkflow);

      const state = useWorkflowStore.getState();
      expect(state.currentWorkflow).toEqual(mockWorkflow);
      expect(state.steps.size).toBe(1);
      expect(state.steps.get('step-1')).toEqual(mockStep);
      expect(state.isDirty).toBe(false);
      expect(state.lastSaved).toBeInstanceOf(Date);
    });

    it('should clear previous steps when loading new workflow', () => {
      const { loadWorkflow } = useWorkflowStore.getState();

      // Load first workflow
      loadWorkflow(mockWorkflow);
      expect(useWorkflowStore.getState().steps.size).toBe(1);

      // Load different workflow
      const newWorkflow: Workflow = {
        ...mockWorkflow,
        id: 'workflow-2',
        steps: [
          { ...mockStep, id: 'step-2' },
          { ...mockStep, id: 'step-3', order: 1 },
        ],
      };

      loadWorkflow(newWorkflow);

      const state = useWorkflowStore.getState();
      expect(state.steps.size).toBe(2);
      expect(state.steps.has('step-1')).toBe(false);
      expect(state.steps.has('step-2')).toBe(true);
      expect(state.steps.has('step-3')).toBe(true);
    });

    it('should reset validation errors and warnings on load', () => {
      const { setValidationResults, loadWorkflow } = useWorkflowStore.getState();

      // Set some validation results
      setValidationResults(
        [{ type: 'ERROR', message: 'Test error' }],
        [{ type: 'WARNING', message: 'Test warning' }]
      );

      // Load workflow
      loadWorkflow(mockWorkflow);

      const state = useWorkflowStore.getState();
      expect(state.validationErrors).toEqual([]);
      expect(state.validationWarnings).toEqual([]);
    });
  });

  describe('addStep', () => {
    it('should add step to store and workflow', () => {
      const { loadWorkflow, addStep } = useWorkflowStore.getState();
      loadWorkflow({ ...mockWorkflow, steps: [] });

      const newStep: WorkflowStep = {
        ...mockStep,
        id: 'step-new',
        order: 0,
      };

      addStep(newStep);

      const state = useWorkflowStore.getState();
      expect(state.steps.size).toBe(1);
      expect(state.steps.get('step-new')).toEqual(newStep);
      expect(state.currentWorkflow?.steps).toHaveLength(1);
      expect(state.currentWorkflow?.steps[0]).toEqual(newStep);
      expect(state.isDirty).toBe(true);
    });

    it('should append step to existing steps', () => {
      const { loadWorkflow, addStep } = useWorkflowStore.getState();
      loadWorkflow(mockWorkflow);

      const newStep: WorkflowStep = {
        ...mockStep,
        id: 'step-2',
        order: 1,
      };

      addStep(newStep);

      const state = useWorkflowStore.getState();
      expect(state.steps.size).toBe(2);
      expect(state.currentWorkflow?.steps).toHaveLength(2);
    });
  });

  describe('updateStep', () => {
    it('should update step in both map and workflow array', () => {
      const { loadWorkflow, updateStep } = useWorkflowStore.getState();
      loadWorkflow(mockWorkflow);

      updateStep('step-1', { name: 'Updated Step Name' });

      const state = useWorkflowStore.getState();
      expect(state.steps.get('step-1')?.name).toBe('Updated Step Name');
      expect(state.currentWorkflow?.steps[0].name).toBe('Updated Step Name');
      expect(state.isDirty).toBe(true);
    });

    it('should handle partial updates', () => {
      const { loadWorkflow, updateStep } = useWorkflowStore.getState();
      loadWorkflow(mockWorkflow);

      updateStep('step-1', { estimatedDuration: 120 });

      const state = useWorkflowStore.getState();
      const step = state.steps.get('step-1');
      expect(step?.estimatedDuration).toBe(120);
      expect(step?.name).toBe('Test Step'); // Other fields unchanged
    });

    it('should not update if step does not exist', () => {
      const { loadWorkflow, updateStep } = useWorkflowStore.getState();
      loadWorkflow(mockWorkflow);

      updateStep('non-existent', { name: 'Should not update' });

      const state = useWorkflowStore.getState();
      expect(state.steps.size).toBe(1);
      expect(state.steps.has('non-existent')).toBe(false);
    });
  });

  describe('removeStep', () => {
    it('should remove step from both map and workflow array', () => {
      const { loadWorkflow, removeStep } = useWorkflowStore.getState();
      loadWorkflow(mockWorkflow);

      removeStep('step-1');

      const state = useWorkflowStore.getState();
      expect(state.steps.size).toBe(0);
      expect(state.currentWorkflow?.steps).toHaveLength(0);
      expect(state.isDirty).toBe(true);
    });

    it('should clear selectedStepId if removed step was selected', () => {
      const { loadWorkflow, setSelectedStep, removeStep } = useWorkflowStore.getState();
      loadWorkflow(mockWorkflow);

      setSelectedStep('step-1');
      expect(useWorkflowStore.getState().selectedStepId).toBe('step-1');

      removeStep('step-1');

      expect(useWorkflowStore.getState().selectedStepId).toBeNull();
    });

    it('should not affect selectedStepId if different step is removed', () => {
      const workflowWithTwoSteps: Workflow = {
        ...mockWorkflow,
        steps: [
          mockStep,
          { ...mockStep, id: 'step-2', order: 1 },
        ],
      };

      const { loadWorkflow, setSelectedStep, removeStep } = useWorkflowStore.getState();
      loadWorkflow(workflowWithTwoSteps);

      setSelectedStep('step-1');
      removeStep('step-2');

      expect(useWorkflowStore.getState().selectedStepId).toBe('step-1');
    });
  });

  describe('reorderSteps', () => {
    it('should reorder steps based on new order array', () => {
      const workflowWithThreeSteps: Workflow = {
        ...mockWorkflow,
        steps: [
          { ...mockStep, id: 'step-1', order: 0 },
          { ...mockStep, id: 'step-2', order: 1 },
          { ...mockStep, id: 'step-3', order: 2 },
        ],
      };

      const { loadWorkflow, reorderSteps } = useWorkflowStore.getState();
      loadWorkflow(workflowWithThreeSteps);

      // Reverse the order
      reorderSteps(['step-3', 'step-2', 'step-1']);

      const state = useWorkflowStore.getState();
      expect(state.currentWorkflow?.steps[0].id).toBe('step-3');
      expect(state.currentWorkflow?.steps[1].id).toBe('step-2');
      expect(state.currentWorkflow?.steps[2].id).toBe('step-1');
      expect(state.isDirty).toBe(true);
    });

    it('should update order property of steps', () => {
      const workflowWithTwoSteps: Workflow = {
        ...mockWorkflow,
        steps: [
          { ...mockStep, id: 'step-1', order: 0 },
          { ...mockStep, id: 'step-2', order: 1 },
        ],
      };

      const { loadWorkflow, reorderSteps } = useWorkflowStore.getState();
      loadWorkflow(workflowWithTwoSteps);

      reorderSteps(['step-2', 'step-1']);

      const state = useWorkflowStore.getState();
      expect(state.steps.get('step-2')?.order).toBe(0);
      expect(state.steps.get('step-1')?.order).toBe(1);
    });
  });

  describe('setValidationResults', () => {
    it('should set validation errors and warnings', () => {
      const { setValidationResults } = useWorkflowStore.getState();

      const errors = [{ type: 'ERROR', message: 'Test error' }];
      const warnings = [{ type: 'WARNING', message: 'Test warning' }];

      setValidationResults(errors, warnings);

      const state = useWorkflowStore.getState();
      expect(state.validationErrors).toEqual(errors);
      expect(state.validationWarnings).toEqual(warnings);
    });

    it('should replace previous validation results', () => {
      const { setValidationResults } = useWorkflowStore.getState();

      setValidationResults(
        [{ type: 'ERROR', message: 'First error' }],
        [{ type: 'WARNING', message: 'First warning' }]
      );

      setValidationResults(
        [{ type: 'ERROR', message: 'Second error' }],
        []
      );

      const state = useWorkflowStore.getState();
      expect(state.validationErrors).toHaveLength(1);
      expect(state.validationErrors[0].message).toBe('Second error');
      expect(state.validationWarnings).toHaveLength(0);
    });
  });

  describe('setSelectedStep', () => {
    it('should set selected step ID', () => {
      const { setSelectedStep } = useWorkflowStore.getState();

      setSelectedStep('step-1');

      expect(useWorkflowStore.getState().selectedStepId).toBe('step-1');
    });

    it('should clear selected step when passed null', () => {
      const { setSelectedStep } = useWorkflowStore.getState();

      setSelectedStep('step-1');
      setSelectedStep(null);

      expect(useWorkflowStore.getState().selectedStepId).toBeNull();
    });
  });

  describe('markSaved and markDirty', () => {
    it('should mark workflow as saved', () => {
      const { loadWorkflow, addStep, markSaved } = useWorkflowStore.getState();
      loadWorkflow(mockWorkflow);

      addStep({ ...mockStep, id: 'step-2', order: 1 });
      expect(useWorkflowStore.getState().isDirty).toBe(true);

      markSaved();

      const state = useWorkflowStore.getState();
      expect(state.isDirty).toBe(false);
      expect(state.lastSaved).toBeInstanceOf(Date);
    });

    it('should mark workflow as dirty', () => {
      const { loadWorkflow, markDirty } = useWorkflowStore.getState();
      loadWorkflow(mockWorkflow);

      expect(useWorkflowStore.getState().isDirty).toBe(false);

      markDirty();

      expect(useWorkflowStore.getState().isDirty).toBe(true);
    });
  });

  describe('reset', () => {
    it('should reset store to initial state', () => {
      const { loadWorkflow, addStep, setValidationResults, reset } =
        useWorkflowStore.getState();

      // Populate store
      loadWorkflow(mockWorkflow);
      addStep({ ...mockStep, id: 'step-2', order: 1 });
      setValidationResults(
        [{ type: 'ERROR', message: 'Test error' }],
        [{ type: 'WARNING', message: 'Test warning' }]
      );

      // Reset
      reset();

      const state = useWorkflowStore.getState();
      expect(state.currentWorkflow).toBeNull();
      expect(state.steps.size).toBe(0);
      expect(state.validationErrors).toEqual([]);
      expect(state.validationWarnings).toEqual([]);
      expect(state.isDirty).toBe(false);
      expect(state.lastSaved).toBeNull();
      expect(state.selectedStepId).toBeNull();
    });
  });

  describe('setCurrentWorkflow', () => {
    it('should set current workflow directly', () => {
      const { setCurrentWorkflow } = useWorkflowStore.getState();

      setCurrentWorkflow(mockWorkflow);

      expect(useWorkflowStore.getState().currentWorkflow).toEqual(mockWorkflow);
    });

    it('should clear current workflow when passed null', () => {
      const { loadWorkflow, setCurrentWorkflow } = useWorkflowStore.getState();

      loadWorkflow(mockWorkflow);
      setCurrentWorkflow(null);

      expect(useWorkflowStore.getState().currentWorkflow).toBeNull();
    });
  });
});
