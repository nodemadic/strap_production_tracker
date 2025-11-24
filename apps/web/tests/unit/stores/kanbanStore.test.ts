import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useKanbanStore } from '../../../src/stores/kanbanStore';
import type { Strap, StrapMovedEvent, StrapUpdatedEvent, KanbanData } from '@strap-tracker/shared/types';
import * as kanbanService from '../../../src/services/api/kanbanService';
import * as strapService from '../../../src/services/api/strapService';

// Mock kanban service
vi.mock('../../../src/services/api/kanbanService', () => ({
  getKanbanData: vi.fn(),
  moveStrap: vi.fn(),
}));

// Mock strap service - must match named exports
vi.mock('../../../src/services/api/strapService', () => ({
  default: {
    create: vi.fn(),
    completeStep: vi.fn(),
    blockStrap: vi.fn(),
    unblockStrap: vi.fn(),
    skipStep: vi.fn(),
    undoStep: vi.fn(),
    completeStrap: vi.fn(),
    quarantineStrap: vi.fn(),
  },
  create: vi.fn(),
  completeStep: vi.fn(),
  blockStrap: vi.fn(),
  unblockStrap: vi.fn(),
  skipStep: vi.fn(),
  undoStep: vi.fn(),
  completeStrap: vi.fn(),
  quarantineStrap: vi.fn(),
}));

// Mock auth store
vi.mock('../../../src/stores/authStore', () => ({
  useAuthStore: {
    getState: vi.fn(() => ({
      user: { id: 'user-1', email: 'test@test.com', name: 'Test User', role: 'Technician' },
      token: 'mock-token',
      isAuthenticated: true,
    })),
  },
}));

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('kanbanStore', () => {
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

    it('should store filters with default status filter', async () => {
      const mockData: KanbanData = {
        workflowId: 'workflow-1',
        workflowName: 'Test Workflow',
        columns: [],
      };

      vi.mocked(kanbanService.getKanbanData).mockResolvedValue(mockData);

      const filters = { productLine: 'Respiration' as const };
      await useKanbanStore.getState().loadKanbanData('workflow-1', filters);

      // Store adds default status filter ['InProgress', 'Blocked'] if not provided
      expect(useKanbanStore.getState().filters).toEqual({
        productLine: 'Respiration',
        status: ['InProgress', 'Blocked'],
      });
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

  // Story 4.4 Tests - Task 21: Frontend Unit Tests for Kanban Store Step Execution Actions
  describe('Step Execution Actions - Story 4.4', () => {
    const mockStrap: Strap = {
      uid: 'STRAP-001',
      workflowId: 'workflow-1',
      workflowVersion: 1,
      currentStepIndex: 0,
      status: 'InProgress',
      priority: 'Normal',
      components: [],
      pcbId: null,
      startedAt: new Date('2025-10-27T10:00:00Z'),
      completedAt: null,
      scrappedAt: null,
      scrapReason: null,
      orderId: null,
      createdBy: 'user-1',
      assignedTo: null,
      productionNotes: null,
      stepHistory: [
        {
          stepIndex: 0,
          startedAt: new Date('2025-10-27T10:00:00Z'),
          completedAt: null,
          completedBy: null,
          notes: null,
        },
      ],
    };

    beforeEach(() => {
      // Setup store with test data
      useKanbanStore.setState({
        straps: new Map([['STRAP-001', mockStrap]]),
        columns: new Map([[0, ['STRAP-001']]]),
        activeWorkflowId: 'workflow-1',
        filters: {},
        isLoading: false,
        error: null,
      });
    });

    describe('completeStep', () => {
      it('should optimistically update strap to next step (AC #1)', async () => {
        const updatedStrap: Strap = {
          ...mockStrap,
          currentStepIndex: 1,
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date('2025-10-27T10:00:00Z'),
              completedAt: new Date(),
              completedBy: 'user-1',
              notes: 'Completed successfully',
              duration: 300000,
            },
            {
              stepIndex: 1,
              startedAt: new Date(),
              completedAt: null,
              completedBy: null,
              notes: null,
            },
          ],
        };

        // Mock service to return updated strap
        vi.mocked(strapService).completeStep = vi.fn().mockResolvedValue(updatedStrap);

        await useKanbanStore.getState().completeStep('STRAP-001', 'Completed successfully');

        const state = useKanbanStore.getState();
        const strap = state.straps.get('STRAP-001');
        expect(strap?.currentStepIndex).toBe(1);
        expect(strap?.stepHistory).toHaveLength(2);
      });

      it('should handle optional notes parameter', async () => {
        const updatedStrap: Strap = { ...mockStrap, currentStepIndex: 1 };
        vi.mocked(strapService).completeStep = vi.fn().mockResolvedValue(updatedStrap);

        await useKanbanStore.getState().completeStep('STRAP-001');

        expect(strapService.completeStep).toHaveBeenCalledWith('STRAP-001', undefined);
      });

      it('should revert optimistic update on API failure', async () => {
        vi.mocked(strapService).completeStep = vi.fn().mockRejectedValue(
          new Error('Insufficient inventory')
        );

        await expect(
          useKanbanStore.getState().completeStep('STRAP-001')
        ).rejects.toThrow();

        // Verify strap was reverted to original state
        const strap = useKanbanStore.getState().straps.get('STRAP-001');
        expect(strap?.currentStepIndex).toBe(0);
      });
    });

    describe('blockStrap', () => {
      it('should update strap status to Blocked (AC #4)', async () => {
        const blockedStrap: Strap = {
          ...mockStrap,
          status: 'Blocked',
          productionNotes: 'Missing tool',
        };

        vi.mocked(strapService).blockStrap = vi.fn().mockResolvedValue(blockedStrap);

        await useKanbanStore.getState().blockStrap('STRAP-001', 'Missing tool');

        const strap = useKanbanStore.getState().straps.get('STRAP-001');
        expect(strap?.status).toBe('Blocked');
        expect(strap?.productionNotes).toContain('Missing tool');
      });

      it('should call API with correct parameters', async () => {
        const blockedStrap: Strap = { ...mockStrap, status: 'Blocked' };
        vi.mocked(strapService).blockStrap = vi.fn().mockResolvedValue(blockedStrap);

        await useKanbanStore.getState().blockStrap('STRAP-001', 'Test reason');

        expect(strapService.blockStrap).toHaveBeenCalledWith('STRAP-001', 'Test reason');
      });
    });

    describe('unblockStrap', () => {
      it('should update strap status from Blocked to InProgress (AC #4)', async () => {
        const blockedStrap: Strap = { ...mockStrap, status: 'Blocked' };
        useKanbanStore.setState({
          straps: new Map([['STRAP-001', blockedStrap]]),
        });

        const unblockedStrap: Strap = {
          ...blockedStrap,
          status: 'InProgress',
        };

        vi.mocked(strapService).unblockStrap = vi.fn().mockResolvedValue(unblockedStrap);

        await useKanbanStore.getState().unblockStrap('STRAP-001', 'Issue resolved');

        const strap = useKanbanStore.getState().straps.get('STRAP-001');
        expect(strap?.status).toBe('InProgress');
      });

      it('should call API with resolution notes', async () => {
        const blockedStrap: Strap = { ...mockStrap, status: 'Blocked' };
        useKanbanStore.setState({
          straps: new Map([['STRAP-001', blockedStrap]]),
        });

        vi.mocked(strapService).unblockStrap = vi.fn().mockResolvedValue(mockStrap);

        await useKanbanStore.getState().unblockStrap('STRAP-001', 'Tool acquired');

        expect(strapService.unblockStrap).toHaveBeenCalledWith('STRAP-001', 'Tool acquired');
      });
    });

    describe('skipStep', () => {
      it('should advance stepIndex without resource consumption (AC #5)', async () => {
        const skippedStrap: Strap = {
          ...mockStrap,
          currentStepIndex: 1,
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date('2025-10-27T10:00:00Z'),
              completedAt: new Date(),
              completedBy: 'engineer-1',
              notes: 'Step not applicable',
              skipped: true,
            },
            {
              stepIndex: 1,
              startedAt: new Date(),
              completedAt: null,
              completedBy: null,
              notes: null,
            },
          ],
        };

        vi.mocked(strapService).skipStep = vi.fn().mockResolvedValue(skippedStrap);

        await useKanbanStore.getState().skipStep('STRAP-001', 'Step not applicable');

        const strap = useKanbanStore.getState().straps.get('STRAP-001');
        expect(strap?.currentStepIndex).toBe(1);
        expect(strap?.stepHistory[0].skipped).toBe(true);
      });

      it('should require reason parameter', async () => {
        const skippedStrap: Strap = { ...mockStrap, currentStepIndex: 1 };
        vi.mocked(strapService).skipStep = vi.fn().mockResolvedValue(skippedStrap);

        await useKanbanStore.getState().skipStep('STRAP-001', 'Authorized skip');

        expect(strapService.skipStep).toHaveBeenCalledWith('STRAP-001', 'Authorized skip');
      });
    });

    describe('undoStep', () => {
      it('should revert stepIndex to previous step (AC #6)', async () => {
        const strapAtStep1: Strap = {
          ...mockStrap,
          currentStepIndex: 1,
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date(Date.now() - 600000),
              completedAt: new Date(Date.now() - 300000),
              completedBy: 'user-1',
              notes: null,
            },
            {
              stepIndex: 1,
              startedAt: new Date(Date.now() - 300000),
              completedAt: null,
              completedBy: null,
              notes: null,
            },
          ],
        };

        useKanbanStore.setState({
          straps: new Map([['STRAP-001', strapAtStep1]]),
        });

        const undoneStrap: Strap = {
          ...strapAtStep1,
          currentStepIndex: 0,
          stepHistory: [
            {
              stepIndex: 0,
              startedAt: new Date(Date.now() - 600000),
              completedAt: null,
              completedBy: null,
              notes: 'Undone: Need to redo',
            },
          ],
        };

        vi.mocked(strapService).undoStep = vi.fn().mockResolvedValue(undoneStrap);

        await useKanbanStore.getState().undoStep('STRAP-001', 'Need to redo');

        const strap = useKanbanStore.getState().straps.get('STRAP-001');
        expect(strap?.currentStepIndex).toBe(0);
      });

      it('should call API with reason', async () => {
        // Setup strap at step 1 so we can undo to step 0
        const strapAtStep1: Strap = { ...mockStrap, currentStepIndex: 1 };
        useKanbanStore.setState({
          straps: new Map([['STRAP-001', strapAtStep1]]),
          columns: new Map([[1, ['STRAP-001']]]),
        });

        const undoneStrap: Strap = { ...mockStrap, currentStepIndex: 0 };
        vi.mocked(strapService).undoStep = vi.fn().mockResolvedValue(undoneStrap);

        await useKanbanStore.getState().undoStep('STRAP-001', 'Incorrect assembly');

        expect(strapService.undoStep).toHaveBeenCalledWith('STRAP-001', 'Incorrect assembly');
      });
    });

    describe('WebSocket Event Handlers (AC #7)', () => {
      it('should handle strap.step.completed event', () => {
        const event: any = {
          type: 'strap.step.completed',
          strapUid: 'STRAP-001',
          stepIndex: 0,
          duration: 300000,
          notes: 'Completed',
          completedBy: 'user-1',
          timestamp: new Date(),
        };

        useKanbanStore.getState().handleStepExecutionEvent(event);

        const strap = useKanbanStore.getState().straps.get('STRAP-001');
        expect(strap?.currentStepIndex).toBe(1);
      });

      it('should handle strap.blocked event', () => {
        const event: any = {
          type: 'strap.blocked',
          strapUid: 'STRAP-001',
          reason: 'Missing tool',
          blockedBy: 'tech-1',
          timestamp: new Date(),
        };

        useKanbanStore.getState().handleStepExecutionEvent(event);

        const strap = useKanbanStore.getState().straps.get('STRAP-001');
        expect(strap?.status).toBe('Blocked');
      });

      it('should handle strap.unblocked event', () => {
        const blockedStrap: Strap = { ...mockStrap, status: 'Blocked' };
        useKanbanStore.setState({
          straps: new Map([['STRAP-001', blockedStrap]]),
        });

        const event: any = {
          type: 'strap.unblocked',
          strapUid: 'STRAP-001',
          notes: 'Resolved',
          unblockedBy: 'tech-1',
          timestamp: new Date(),
        };

        useKanbanStore.getState().handleStepExecutionEvent(event);

        const strap = useKanbanStore.getState().straps.get('STRAP-001');
        expect(strap?.status).toBe('InProgress');
      });

      it('should handle strap.step.skipped event', () => {
        const event: any = {
          type: 'strap.step.skipped',
          strapUid: 'STRAP-001',
          stepIndex: 0,
          reason: 'Not applicable',
          skippedBy: 'engineer-1',
          timestamp: new Date(),
        };

        useKanbanStore.getState().handleStepExecutionEvent(event);

        const strap = useKanbanStore.getState().straps.get('STRAP-001');
        expect(strap?.currentStepIndex).toBe(1);
      });

      it('should handle strap.step.undone event', () => {
        const strapAtStep1: Strap = { ...mockStrap, currentStepIndex: 1 };
        useKanbanStore.setState({
          straps: new Map([['STRAP-001', strapAtStep1]]),
          columns: new Map([[1, ['STRAP-001']]]),
        });

        const event: any = {
          type: 'strap.step.undone',
          strapUid: 'STRAP-001',
          fromStepIndex: 1,
          toStepIndex: 0,
          reason: 'Redo needed',
          undoneBy: 'engineer-1',
          timestamp: new Date(),
        };

        useKanbanStore.getState().handleStepExecutionEvent(event);

        const strap = useKanbanStore.getState().straps.get('STRAP-001');
        expect(strap?.currentStepIndex).toBe(0);
      });

      it('should update strap state when receiving real-time events from other users', () => {
        const originalStrap = mockStrap;
        useKanbanStore.setState({
          straps: new Map([['STRAP-001', originalStrap]]),
        });

        // Simulate another user completing a step
        const event: any = {
          type: 'strap.step.completed',
          strapUid: 'STRAP-001',
          stepIndex: 0,
          duration: 400000,
          notes: 'Completed by other user',
          completedBy: 'user-2',
          timestamp: new Date(),
        };

        useKanbanStore.getState().handleStepExecutionEvent(event);

        const updatedStrap = useKanbanStore.getState().straps.get('STRAP-001');
        expect(updatedStrap?.currentStepIndex).toBe(1);
        expect(updatedStrap).not.toBe(originalStrap); // Verify new object
      });
    });
  });

  /**
   * Story 4.5: Strap Completion and Inventory Entry - Task 22
   * Tests for completion actions: completeStrap, quarantineStrap
   * AC #1: Final workflow step marks strap as complete
   * AC #5: Completion triggers availability for order allocation
   * AC #7: Option to quarantine if quality issues found
   */
  describe('Completion Actions (Story 4.5)', () => {
    const mockStrapOnFinalStep: Strap = {
      uid: 'STRAP-001',
      workflowId: 'workflow-1',
      workflowVersion: 1,
      currentStepIndex: 5, // Assume final step
      status: 'InProgress',
      priority: 'Normal',
      components: [],
      pcbId: null,
      startedAt: new Date('2025-10-30T10:00:00Z'),
      completedAt: null,
      scrappedAt: null,
      scrapReason: null,
      orderId: null,
      createdBy: 'user-1',
      assignedTo: 'user-2',
      productionNotes: null,
      stepHistory: [],
    } as any;

    beforeEach(() => {
      useKanbanStore.getState().reset();
      vi.clearAllMocks();
    });

    describe('completeStrapProduction', () => {
      it('should remove strap from kanban after successful completion', async () => {
        // Mock the API call
        vi.mock('../../../src/services/api/strapService', () => ({
          default: {
            completeStrap: vi.fn().mockResolvedValue({
              ...mockStrapOnFinalStep,
              status: 'Complete',
              completedAt: new Date('2025-10-30T14:00:00Z'),
            }),
          },
        }));

        useKanbanStore.setState({
          straps: new Map([['STRAP-001', mockStrapOnFinalStep]]),
          columns: new Map([[5, ['STRAP-001']]]),
        });

        await useKanbanStore.getState().completeStrapProduction('STRAP-001', true);

        // Strap should be removed from kanban
        const { straps, columns } = useKanbanStore.getState();
        expect(straps.has('STRAP-001')).toBe(false);
        expect(columns.get(5)).not.toContain('STRAP-001');
      });

      it('should handle completion errors gracefully', async () => {
        vi.mock('../../../src/services/api/strapService', () => ({
          default: {
            completeStrap: vi.fn().mockRejectedValue(new Error('Not on final step')),
          },
        }));

        useKanbanStore.setState({
          straps: new Map([['STRAP-001', mockStrapOnFinalStep]]),
          columns: new Map([[5, ['STRAP-001']]]),
        });

        await expect(
          useKanbanStore.getState().completeStrapProduction('STRAP-001', true)
        ).rejects.toThrow();

        // Strap should remain in kanban on error
        const { straps } = useKanbanStore.getState();
        expect(straps.has('STRAP-001')).toBe(true);
      });

      it('should perform optimistic update then rollback on error', async () => {
        vi.mock('../../../src/services/api/strapService', () => ({
          default: {
            completeStrap: vi.fn().mockRejectedValue(new Error('Quality check not confirmed')),
          },
        }));

        useKanbanStore.setState({
          straps: new Map([['STRAP-001', mockStrapOnFinalStep]]),
          columns: new Map([[5, ['STRAP-001']]]),
        });

        try {
          await useKanbanStore.getState().completeStrapProduction('STRAP-001', false);
        } catch (e) {
          // Expected to fail
        }

        // Strap should be restored after rollback
        const { straps } = useKanbanStore.getState();
        expect(straps.has('STRAP-001')).toBe(true);
      });
    });

    describe('quarantineStrapProduction', () => {
      it('should remove strap from kanban after quarantine', async () => {
        vi.mock('../../../src/services/api/strapService', () => ({
          default: {
            quarantineStrap: vi.fn().mockResolvedValue({
              ...mockStrapOnFinalStep,
              status: 'Complete',
              quarantineReason: 'Quality Issue',
            }),
          },
        }));

        useKanbanStore.setState({
          straps: new Map([['STRAP-001', mockStrapOnFinalStep]]),
          columns: new Map([[5, ['STRAP-001']]]),
        });

        await useKanbanStore.getState().quarantineStrapProduction(
          'STRAP-001',
          'Quality Issue',
          'Component defect found'
        );

        // Strap should be removed from kanban
        const { straps } = useKanbanStore.getState();
        expect(straps.has('STRAP-001')).toBe(false);
      });

      it('should work from any step, not just final step', async () => {
        const strapAtMiddleStep = { ...mockStrapOnFinalStep, currentStepIndex: 2 };

        vi.mock('../../../src/services/api/strapService', () => ({
          default: {
            quarantineStrap: vi.fn().mockResolvedValue({
              ...strapAtMiddleStep,
              status: 'Complete',
              quarantineReason: 'PCB Failure',
            }),
          },
        }));

        useKanbanStore.setState({
          straps: new Map([['STRAP-001', strapAtMiddleStep]]),
          columns: new Map([[2, ['STRAP-001']]]),
        });

        await useKanbanStore.getState().quarantineStrapProduction(
          'STRAP-001',
          'PCB Failure',
          'PCB failed during testing'
        );

        // Should work regardless of step
        const { straps } = useKanbanStore.getState();
        expect(straps.has('STRAP-001')).toBe(false);
      });

      it('should handle quarantine errors gracefully', async () => {
        vi.mock('../../../src/services/api/strapService', () => ({
          default: {
            quarantineStrap: vi.fn().mockRejectedValue(new Error('Strap not found')),
          },
        }));

        useKanbanStore.setState({
          straps: new Map([['STRAP-001', mockStrapOnFinalStep]]),
          columns: new Map([[5, ['STRAP-001']]]),
        });

        await expect(
          useKanbanStore.getState().quarantineStrapProduction(
            'STRAP-001',
            'Quality Issue',
            'Description'
          )
        ).rejects.toThrow();

        // Strap should remain in kanban on error
        const { straps } = useKanbanStore.getState();
        expect(straps.has('STRAP-001')).toBe(true);
      });
    });

    describe('handleCompletionEvent', () => {
      it('should remove strap on strap.completed event', () => {
        useKanbanStore.setState({
          straps: new Map([['STRAP-001', mockStrapOnFinalStep]]),
          columns: new Map([[5, ['STRAP-001']]]),
        });

        const event: any = {
          type: 'strap.completed',
          strapUid: 'STRAP-001',
          workflowId: 'workflow-1',
          completedBy: 'user-2',
          completionMetrics: {
            totalDurationMs: 3600000,
            stepDurations: [],
            resourcesConsumed: [],
            bottleneckSteps: [],
          },
          isAvailableForOrders: true,
          timestamp: new Date(),
        };

        useKanbanStore.getState().handleCompletionEvent(event);

        const { straps, columns } = useKanbanStore.getState();
        expect(straps.has('STRAP-001')).toBe(false);
        expect(columns.get(5)).not.toContain('STRAP-001');
      });

      it('should remove strap on strap.quarantined event', () => {
        useKanbanStore.setState({
          straps: new Map([['STRAP-001', mockStrapOnFinalStep]]),
          columns: new Map([[5, ['STRAP-001']]]),
        });

        const event: any = {
          type: 'strap.quarantined',
          strapUid: 'STRAP-001',
          workflowId: 'workflow-1',
          reason: 'Quality Issue',
          issueDescription: 'Failed inspection',
          quarantinedBy: 'user-2',
          timestamp: new Date(),
        };

        useKanbanStore.getState().handleCompletionEvent(event);

        const { straps, columns } = useKanbanStore.getState();
        expect(straps.has('STRAP-001')).toBe(false);
        expect(columns.get(5)).not.toContain('STRAP-001');
      });

      it('should handle events for straps not in current kanban view', () => {
        useKanbanStore.setState({
          straps: new Map([['STRAP-002', mockStrapOnFinalStep]]),
          columns: new Map([[5, ['STRAP-002']]]),
        });

        const event: any = {
          type: 'strap.completed',
          strapUid: 'STRAP-001', // Different strap
          workflowId: 'workflow-1',
          completedBy: 'user-2',
          completionMetrics: {},
          isAvailableForOrders: true,
          timestamp: new Date(),
        };

        // Should not throw error
        useKanbanStore.getState().handleCompletionEvent(event);

        // STRAP-002 should remain
        const { straps } = useKanbanStore.getState();
        expect(straps.has('STRAP-002')).toBe(true);
      });

      it('should update UI when receiving real-time completion from other users', () => {
        useKanbanStore.setState({
          straps: new Map([['STRAP-001', mockStrapOnFinalStep]]),
          columns: new Map([[5, ['STRAP-001']]]),
        });

        // Simulate another user completing the strap
        const event: any = {
          type: 'strap.completed',
          strapUid: 'STRAP-001',
          workflowId: 'workflow-1',
          completedBy: 'user-3', // Different user
          completionMetrics: {
            totalDurationMs: 3600000,
            stepDurations: [],
            resourcesConsumed: [],
            bottleneckSteps: [],
          },
          isAvailableForOrders: true,
          timestamp: new Date(),
        };

        useKanbanStore.getState().handleCompletionEvent(event);

        // Strap should be removed (moved to finished inventory)
        const { straps } = useKanbanStore.getState();
        expect(straps.has('STRAP-001')).toBe(false);
      });
    });

    describe('WebSocket Integration', () => {
      it('should handle strap.completed events directly', () => {
        useKanbanStore.setState({
          straps: new Map([['STRAP-001', mockStrapOnFinalStep]]),
          columns: new Map([[5, ['STRAP-001']]]),
        });

        const event: any = {
          type: 'strap.completed',
          strapUid: 'STRAP-001',
          workflowId: 'workflow-1',
          completedBy: 'user-2',
          completionMetrics: {},
          isAvailableForOrders: true,
          timestamp: new Date(),
        };

        useKanbanStore.getState().handleCompletionEvent(event);

        const { straps } = useKanbanStore.getState();
        expect(straps.has('STRAP-001')).toBe(false);
      });

      it('should handle strap.quarantined events directly', () => {
        useKanbanStore.setState({
          straps: new Map([['STRAP-001', mockStrapOnFinalStep]]),
          columns: new Map([[5, ['STRAP-001']]]),
        });

        const event: any = {
          type: 'strap.quarantined',
          strapUid: 'STRAP-001',
          workflowId: 'workflow-1',
          reason: 'Quality Issue',
          issueDescription: 'Failed inspection',
          quarantinedBy: 'user-2',
          timestamp: new Date(),
        };

        useKanbanStore.getState().handleCompletionEvent(event);

        const { straps } = useKanbanStore.getState();
        expect(straps.has('STRAP-001')).toBe(false);
      });
    });
  });
});
