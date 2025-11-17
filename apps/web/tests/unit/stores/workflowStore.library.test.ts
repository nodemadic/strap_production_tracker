/**
 * Workflow Store Library Management Tests
 * Story 3.5: Workflow Library Management
 * Unit tests for library-specific store actions
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useWorkflowStore } from '@/stores/workflowStore';
import type { Workflow, WorkflowLibraryFilters, WorkflowAnalytics } from '@shared/types/workflow';

describe('workflowStore - Library Management', () => {
  const mockWorkflow1: Workflow = {
    id: 'workflow-1',
    name: 'Respiration Assembly v1',
    version: 1,
    productLine: 'Respiration',
    description: 'Assembly workflow for respiration products',
    steps: [],
    status: 'Published',
    documentation: '## Overview\nAssembly process',
    tags: ['certified', 'high-priority'],
    isActive: true,
    isDefault: false,
    createdAt: new Date(),
    createdBy: 'user-1',
    updatedAt: new Date(),
  };

  const mockWorkflow2: Workflow = {
    id: 'workflow-2',
    name: 'Blast Process v1',
    version: 1,
    productLine: 'Blast',
    description: 'Process workflow for blast products',
    steps: [],
    status: 'Draft',
    documentation: '',
    tags: [],
    isActive: true,
    isDefault: false,
    createdAt: new Date(),
    createdBy: 'user-2',
    updatedAt: new Date(),
  };

  const mockAnalytics: WorkflowAnalytics = {
    workflowId: 'workflow-1',
    workflowName: 'Respiration Assembly v1',
    totalStraps: 100,
    completedStraps: 85,
    successRate: 85,
    inProgressCount: 10,
    averageCompletionTime: 45.5,
  };

  beforeEach(() => {
    // Reset store before each test
    useWorkflowStore.setState({
      workflowLibrary: [],
      libraryTotal: 0,
      libraryFilters: {},
      isLoadingLibrary: false,
      analytics: {},
      versionHistory: {},
    });
  });

  describe('setWorkflowLibrary', () => {
    it('should set workflow library and total count', () => {
      const { setWorkflowLibrary } = useWorkflowStore.getState();

      setWorkflowLibrary([mockWorkflow1, mockWorkflow2], 2);

      const state = useWorkflowStore.getState();
      expect(state.workflowLibrary).toHaveLength(2);
      expect(state.workflowLibrary[0].id).toBe('workflow-1');
      expect(state.workflowLibrary[1].id).toBe('workflow-2');
      expect(state.libraryTotal).toBe(2);
    });

    it('should handle empty library', () => {
      const { setWorkflowLibrary } = useWorkflowStore.getState();

      setWorkflowLibrary([], 0);

      const state = useWorkflowStore.getState();
      expect(state.workflowLibrary).toHaveLength(0);
      expect(state.libraryTotal).toBe(0);
    });
  });

  describe('setLibraryFilters', () => {
    it('should update library filters', () => {
      const { setLibraryFilters } = useWorkflowStore.getState();

      const filters: WorkflowLibraryFilters = {
        productLine: 'Respiration',
        status: 'Published',
        searchQuery: 'assembly',
      };

      setLibraryFilters(filters);

      const state = useWorkflowStore.getState();
      expect(state.libraryFilters).toEqual(filters);
    });

    it('should handle partial filter updates', () => {
      const { setLibraryFilters } = useWorkflowStore.getState();

      // Set initial filters
      setLibraryFilters({ productLine: 'Respiration' });
      expect(useWorkflowStore.getState().libraryFilters.productLine).toBe('Respiration');

      // Update with additional filters
      setLibraryFilters({ ...useWorkflowStore.getState().libraryFilters, status: 'Published' });
      const state = useWorkflowStore.getState();
      expect(state.libraryFilters.productLine).toBe('Respiration');
      expect(state.libraryFilters.status).toBe('Published');
    });
  });

  describe('setLoadingLibrary', () => {
    it('should set loading state to true', () => {
      const { setLoadingLibrary } = useWorkflowStore.getState();

      setLoadingLibrary(true);

      expect(useWorkflowStore.getState().isLoadingLibrary).toBe(true);
    });

    it('should set loading state to false', () => {
      const { setLoadingLibrary } = useWorkflowStore.getState();

      setLoadingLibrary(false);

      expect(useWorkflowStore.getState().isLoadingLibrary).toBe(false);
    });
  });

  describe('updateWorkflowInLibrary', () => {
    it('should update existing workflow in library', () => {
      const { setWorkflowLibrary, updateWorkflowInLibrary } = useWorkflowStore.getState();

      // Set initial library
      setWorkflowLibrary([mockWorkflow1, mockWorkflow2], 2);

      // Update workflow 1
      const updatedWorkflow: Workflow = {
        ...mockWorkflow1,
        status: 'Archived',
        description: 'Updated description',
      };

      updateWorkflowInLibrary(updatedWorkflow);

      const state = useWorkflowStore.getState();
      expect(state.workflowLibrary[0].status).toBe('Archived');
      expect(state.workflowLibrary[0].description).toBe('Updated description');
      expect(state.workflowLibrary[1].id).toBe('workflow-2'); // Other workflow unchanged
    });

    it('should handle updating non-existent workflow gracefully', () => {
      const { setWorkflowLibrary, updateWorkflowInLibrary } = useWorkflowStore.getState();

      // Set initial library
      setWorkflowLibrary([mockWorkflow1], 1);

      // Try to update workflow that doesn't exist
      const nonExistentWorkflow: Workflow = {
        ...mockWorkflow2,
        id: 'workflow-999',
      };

      updateWorkflowInLibrary(nonExistentWorkflow);

      const state = useWorkflowStore.getState();
      // Library should remain unchanged
      expect(state.workflowLibrary).toHaveLength(1);
      expect(state.workflowLibrary[0].id).toBe('workflow-1');
    });
  });

  describe('removeWorkflowFromLibrary', () => {
    it('should remove workflow from library by id', () => {
      const { setWorkflowLibrary, removeWorkflowFromLibrary } = useWorkflowStore.getState();

      // Set initial library
      setWorkflowLibrary([mockWorkflow1, mockWorkflow2], 2);

      // Remove workflow 1
      removeWorkflowFromLibrary('workflow-1');

      const state = useWorkflowStore.getState();
      expect(state.workflowLibrary).toHaveLength(1);
      expect(state.workflowLibrary[0].id).toBe('workflow-2');
      expect(state.libraryTotal).toBe(1); // Total should decrement
    });

    it('should handle removing non-existent workflow', () => {
      const { setWorkflowLibrary, removeWorkflowFromLibrary } = useWorkflowStore.getState();

      // Set initial library
      setWorkflowLibrary([mockWorkflow1], 1);

      // Try to remove workflow that doesn't exist
      removeWorkflowFromLibrary('workflow-999');

      const state = useWorkflowStore.getState();
      // Library should remain unchanged
      expect(state.workflowLibrary).toHaveLength(1);
      expect(state.workflowLibrary[0].id).toBe('workflow-1');
      expect(state.libraryTotal).toBe(1);
    });
  });

  describe('setAnalytics', () => {
    it('should cache analytics for a workflow', () => {
      const { setAnalytics } = useWorkflowStore.getState();

      setAnalytics('workflow-1', mockAnalytics);

      const state = useWorkflowStore.getState();
      expect(state.analytics['workflow-1']).toEqual(mockAnalytics);
    });

    it('should handle multiple workflow analytics', () => {
      const { setAnalytics } = useWorkflowStore.getState();

      const analytics2: WorkflowAnalytics = {
        ...mockAnalytics,
        workflowId: 'workflow-2',
        workflowName: 'Blast Process v1',
      };

      setAnalytics('workflow-1', mockAnalytics);
      setAnalytics('workflow-2', analytics2);

      const state = useWorkflowStore.getState();
      expect(state.analytics['workflow-1']).toEqual(mockAnalytics);
      expect(state.analytics['workflow-2']).toEqual(analytics2);
    });

    it('should update existing analytics cache', () => {
      const { setAnalytics } = useWorkflowStore.getState();

      setAnalytics('workflow-1', mockAnalytics);

      // Update analytics
      const updatedAnalytics: WorkflowAnalytics = {
        ...mockAnalytics,
        totalStraps: 150,
        completedStraps: 120,
        successRate: 80,
      };

      setAnalytics('workflow-1', updatedAnalytics);

      const state = useWorkflowStore.getState();
      expect(state.analytics['workflow-1'].totalStraps).toBe(150);
      expect(state.analytics['workflow-1'].successRate).toBe(80);
    });
  });

  describe('setVersionHistory', () => {
    it('should cache version history for a workflow', () => {
      const { setVersionHistory } = useWorkflowStore.getState();

      const versions = [
        {
          id: 'v1',
          name: 'Respiration Assembly',
          version: 1,
          createdAt: new Date('2025-01-01'),
          createdBy: 'user-1',
        },
        {
          id: 'v2',
          name: 'Respiration Assembly',
          version: 2,
          createdAt: new Date('2025-02-01'),
          createdBy: 'user-1',
          changes: 'Updated step configurations',
        },
      ];

      setVersionHistory('workflow-1', versions);

      const state = useWorkflowStore.getState();
      expect(state.versionHistory['workflow-1']).toHaveLength(2);
      expect(state.versionHistory['workflow-1'][0].version).toBe(1);
      expect(state.versionHistory['workflow-1'][1].version).toBe(2);
    });

    it('should handle empty version history', () => {
      const { setVersionHistory } = useWorkflowStore.getState();

      setVersionHistory('workflow-1', []);

      const state = useWorkflowStore.getState();
      expect(state.versionHistory['workflow-1']).toEqual([]);
    });

    it('should update existing version history cache', () => {
      const { setVersionHistory } = useWorkflowStore.getState();

      const versions1 = [
        {
          id: 'v1',
          name: 'Respiration Assembly',
          version: 1,
          createdAt: new Date(),
          createdBy: 'user-1',
        },
      ];

      setVersionHistory('workflow-1', versions1);

      // Update with more versions
      const versions2 = [
        ...versions1,
        {
          id: 'v2',
          name: 'Respiration Assembly',
          version: 2,
          createdAt: new Date(),
          createdBy: 'user-1',
        },
      ];

      setVersionHistory('workflow-1', versions2);

      const state = useWorkflowStore.getState();
      expect(state.versionHistory['workflow-1']).toHaveLength(2);
    });
  });

  describe('Optimistic updates', () => {
    it('should support optimistic update pattern for archive', () => {
      const { setWorkflowLibrary, updateWorkflowInLibrary } = useWorkflowStore.getState();

      // Initial library with published workflow
      setWorkflowLibrary([mockWorkflow1], 1);

      // Optimistically update to archived
      const archivedWorkflow: Workflow = {
        ...mockWorkflow1,
        status: 'Archived',
        isActive: false,
      };

      updateWorkflowInLibrary(archivedWorkflow);

      const state = useWorkflowStore.getState();
      expect(state.workflowLibrary[0].status).toBe('Archived');
      expect(state.workflowLibrary[0].isActive).toBe(false);
    });

    it('should support optimistic update pattern for publish', () => {
      const { setWorkflowLibrary, updateWorkflowInLibrary } = useWorkflowStore.getState();

      // Initial library with draft workflow
      setWorkflowLibrary([mockWorkflow2], 1);

      // Optimistically update to published
      const publishedWorkflow: Workflow = {
        ...mockWorkflow2,
        status: 'Published',
      };

      updateWorkflowInLibrary(publishedWorkflow);

      const state = useWorkflowStore.getState();
      expect(state.workflowLibrary[0].status).toBe('Published');
    });
  });
});
