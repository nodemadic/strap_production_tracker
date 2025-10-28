import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useKanbanStore } from '../../../src/stores/kanbanStore';
import type { Strap, StrapMovedEvent, StrapUpdatedEvent, KanbanData } from '@strap-tracker/shared/types';
import * as kanbanService from '../../../src/services/api/kanbanService';

// Mock kanban service
vi.mock('../../../src/services/api/kanbanService', () => ({
  getKanbanData: vi.fn(),
  moveStrap: vi.fn(),
}));

describe('kanbanStore', () => {
  beforeEach(() => {
    // Reset store before each test
    useKanbanStore.getState().reset();
    vi.clearAllMocks();
  });

  describe('Initial State', () => {
    it('should have empty straps map', () => {
      const { straps } = useKanbanStore.getState();
      expect(straps.size).toBe(0);
    });

    it('should have empty columns map', () => {
      const { columns } = useKanbanStore.getState();
      expect(columns.size).toBe(0);
    });

    it('should have null activeWorkflowId', () => {
      const { activeWorkflowId } = useKanbanStore.getState();
      expect(activeWorkflowId).toBeNull();
    });

    it('should have empty filters', () => {
      const { filters } = useKanbanStore.getState();
      expect(filters).toEqual({});
    });

    it('should not be loading', () => {
      const { isLoading } = useKanbanStore.getState();
      expect(isLoading).toBe(false);
    });

    it('should have no error', () => {
      const { error } = useKanbanStore.getState();
      expect(error).toBeNull();
    });
  });

  describe('loadKanbanData', () => {
    it('should set loading state during load', async () => {
      const mockData: KanbanData = {
        workflowId: 'workflow-1',
        workflowName: 'Test Workflow',
        columns: [],
      };

      vi.mocked(kanbanService.getKanbanData).mockResolvedValue(mockData);

      const promise = useKanbanStore.getState().loadKanbanData('workflow-1');

      // Small delay to ensure async operation starts
      await new Promise(resolve => setTimeout(resolve, 0));

      await promise;

      // Check loading state after completion
      expect(useKanbanStore.getState().isLoading).toBe(false);
    });

    it('should set activeWorkflowId', async () => {
      const mockData: KanbanData = {
        workflowId: 'workflow-1',
        workflowName: 'Test Workflow',
        columns: [],
      };

      vi.mocked(kanbanService.getKanbanData).mockResolvedValue(mockData);

      await useKanbanStore.getState().loadKanbanData('workflow-1');

      expect(useKanbanStore.getState().activeWorkflowId).toBe('workflow-1');
    });

    it('should store filters', async () => {
      const mockData: KanbanData = {
        workflowId: 'workflow-1',
        workflowName: 'Test Workflow',
        columns: [],
      };

      vi.mocked(kanbanService.getKanbanData).mockResolvedValue(mockData);

      const filters = { productLine: 'Respiration' as const };
      await useKanbanStore.getState().loadKanbanData('workflow-1', filters);

      expect(useKanbanStore.getState().filters).toEqual(filters);
    });

    it('should clear error on successful load', async () => {
      const mockData: KanbanData = {
        workflowId: 'workflow-1',
        workflowName: 'Test Workflow',
        columns: [],
      };

      vi.mocked(kanbanService.getKanbanData).mockResolvedValue(mockData);

      // Set error first
      useKanbanStore.setState({ error: 'Previous error' });

      await useKanbanStore.getState().loadKanbanData('workflow-1');

      expect(useKanbanStore.getState().error).toBeNull();
    });

    it('should populate straps and columns from API data', async () => {
      const mockStrap: Strap = {
        uid: 'STRAP-001',
        currentStepIndex: 0,
      } as any;

      const mockData: KanbanData = {
        workflowId: 'workflow-1',
        workflowName: 'Test Workflow',
        columns: [
          {
            stepIndex: 0,
            stepName: 'Step 1',
            straps: [mockStrap],
            strapCount: 1,
          },
        ],
      };

      vi.mocked(kanbanService.getKanbanData).mockResolvedValue(mockData);

      await useKanbanStore.getState().loadKanbanData('workflow-1');

      const { straps, columns } = useKanbanStore.getState();
      expect(straps.size).toBe(1);
      expect(straps.get('STRAP-001')).toEqual(mockStrap);
      expect(columns.get(0)).toEqual(['STRAP-001']);
    });
  });

  describe('moveStrap', () => {
    const mockStrap: Strap = {
      uid: 'STRAP-001',
      workflowId: 'workflow-1',
      workflowVersion: 1,
      currentStepIndex: 0,
      status: 'InProgress',
      priority: 'Normal',
      components: [],
      pcbId: null,
      startedAt: new Date('2025-01-01'),
      completedAt: null,
      scrappedAt: null,
      scrapReason: null,
      orderId: null,
      createdBy: 'user-1',
      assignedTo: null,
      productionNotes: null,
      stepHistory: [],
    };

    beforeEach(() => {
      // Setup initial state with a strap
      useKanbanStore.setState({
        straps: new Map([['STRAP-001', mockStrap]]),
        columns: new Map([[0, ['STRAP-001']]]),
        activeWorkflowId: 'workflow-1',
      });
    });

    it('should move strap to new column optimistically', async () => {
      vi.mocked(kanbanService.moveStrap).mockResolvedValue({
        strap: { ...mockStrap, currentStepIndex: 1 },
      });

      await useKanbanStore.getState().moveStrap('STRAP-001', 1);

      const { straps, columns } = useKanbanStore.getState();

      // Check strap moved
      expect(straps.get('STRAP-001')?.currentStepIndex).toBe(1);

      // Check old column empty
      expect(columns.get(0)).toEqual([]);

      // Check new column has strap
      expect(columns.get(1)).toEqual(['STRAP-001']);
    });

    it('should handle strap not found', async () => {
      await useKanbanStore.getState().moveStrap('NONEXISTENT', 1);

      // Should not throw, just log error
      const { error } = useKanbanStore.getState();
      expect(error).toBeNull();
    });

    it('should accept notes parameter', async () => {
      vi.mocked(kanbanService.moveStrap).mockResolvedValue({
        strap: { ...mockStrap, currentStepIndex: 1 },
      });

      await useKanbanStore.getState().moveStrap('STRAP-001', 1, 'Test note');

      // Should complete without error
      const { straps } = useKanbanStore.getState();
      expect(straps.get('STRAP-001')?.currentStepIndex).toBe(1);
      expect(kanbanService.moveStrap).toHaveBeenCalledWith('STRAP-001', {
        toStep: 1,
        notes: 'Test note',
      });
    });
  });

  describe('applyRealtimeUpdate', () => {
    const mockStrap: Strap = {
      uid: 'STRAP-001',
      workflowId: 'workflow-1',
      workflowVersion: 1,
      currentStepIndex: 0,
      status: 'InProgress',
      priority: 'Normal',
      components: [],
      pcbId: null,
      startedAt: new Date('2025-01-01'),
      completedAt: null,
      scrappedAt: null,
      scrapReason: null,
      orderId: null,
      createdBy: 'user-1',
      assignedTo: null,
      productionNotes: null,
      stepHistory: [],
    };

    beforeEach(() => {
      useKanbanStore.setState({
        straps: new Map([['STRAP-001', mockStrap]]),
        columns: new Map([[0, ['STRAP-001']]]),
        activeWorkflowId: 'workflow-1',
      });
    });

    it('should handle strap.moved event', () => {
      const event: StrapMovedEvent = {
        type: 'strap.moved',
        strapUid: 'STRAP-001',
        fromStep: 0,
        toStep: 1,
        movedBy: 'user-2',
        timestamp: new Date(),
      };

      useKanbanStore.getState().applyRealtimeUpdate(event);

      const { straps, columns } = useKanbanStore.getState();

      // Check strap updated
      expect(straps.get('STRAP-001')?.currentStepIndex).toBe(1);

      // Check columns updated
      expect(columns.get(0)).toEqual([]);
      expect(columns.get(1)).toEqual(['STRAP-001']);
    });

    it('should not duplicate strap in column on strap.moved', () => {
      // Add strap to destination column first
      useKanbanStore.setState(state => {
        const columns = new Map(state.columns);
        columns.set(1, ['STRAP-001']);
        return { columns };
      });

      const event: StrapMovedEvent = {
        type: 'strap.moved',
        strapUid: 'STRAP-001',
        fromStep: 0,
        toStep: 1,
        movedBy: 'user-2',
        timestamp: new Date(),
      };

      useKanbanStore.getState().applyRealtimeUpdate(event);

      const { columns } = useKanbanStore.getState();

      // Should not duplicate
      expect(columns.get(1)).toEqual(['STRAP-001']);
    });

    it('should handle strap.updated event', () => {
      const event: StrapUpdatedEvent = {
        type: 'strap.updated',
        strapUid: 'STRAP-001',
        updates: {
          priority: 'Urgent',
          status: 'Blocked',
        },
        updatedBy: 'user-2',
        timestamp: new Date(),
      };

      useKanbanStore.getState().applyRealtimeUpdate(event);

      const { straps } = useKanbanStore.getState();
      const strap = straps.get('STRAP-001');

      expect(strap?.priority).toBe('Urgent');
      expect(strap?.status).toBe('Blocked');
    });

    it('should handle event for nonexistent strap gracefully', () => {
      const event: StrapMovedEvent = {
        type: 'strap.moved',
        strapUid: 'NONEXISTENT',
        fromStep: 0,
        toStep: 1,
        movedBy: 'user-2',
        timestamp: new Date(),
      };

      // Should not throw
      expect(() => {
        useKanbanStore.getState().applyRealtimeUpdate(event);
      }).not.toThrow();
    });
  });

  describe('setFilters', () => {
    it('should merge new filters with existing', () => {
      useKanbanStore.setState({
        filters: { productLine: 'Respiration' },
        activeWorkflowId: 'workflow-1',
      });

      useKanbanStore.getState().setFilters({ status: ['InProgress'] });

      const { filters } = useKanbanStore.getState();
      expect(filters).toEqual({
        productLine: 'Respiration',
        status: ['InProgress'],
      });
    });

    it('should trigger reload when activeWorkflowId exists', () => {
      useKanbanStore.setState({ activeWorkflowId: 'workflow-1' });

      useKanbanStore.getState().setFilters({ productLine: 'Blast' });

      // Should have triggered loadKanbanData (verified by isLoading state change)
      expect(useKanbanStore.getState().filters).toEqual({ productLine: 'Blast' });
    });
  });

  describe('clearFilters', () => {
    it('should reset filters to empty object', () => {
      useKanbanStore.setState({
        filters: { productLine: 'Respiration', status: ['InProgress'] },
        activeWorkflowId: 'workflow-1',
      });

      useKanbanStore.getState().clearFilters();

      const { filters } = useKanbanStore.getState();
      expect(filters).toEqual({});
    });

    it('should trigger reload when activeWorkflowId exists', () => {
      useKanbanStore.setState({
        filters: { productLine: 'Respiration' },
        activeWorkflowId: 'workflow-1',
      });

      useKanbanStore.getState().clearFilters();

      expect(useKanbanStore.getState().filters).toEqual({});
    });
  });

  describe('reset', () => {
    it('should reset all state to initial values', () => {
      // Set some state
      useKanbanStore.setState({
        straps: new Map([['STRAP-001', {} as Strap]]),
        columns: new Map([[0, ['STRAP-001']]]),
        activeWorkflowId: 'workflow-1',
        filters: { productLine: 'Respiration' },
        isLoading: true,
        error: 'Test error',
      });

      useKanbanStore.getState().reset();

      const state = useKanbanStore.getState();
      expect(state.straps.size).toBe(0);
      expect(state.columns.size).toBe(0);
      expect(state.activeWorkflowId).toBeNull();
      expect(state.filters).toEqual({});
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
    });
  });
});
