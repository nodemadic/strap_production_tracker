import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getKanbanData, moveStrap } from '../../../src/services/api/kanbanService';
import { apiClient } from '../../../src/services/api/client';
import type { KanbanData, KanbanFilters, MoveStrapRequest, MoveStrapResponse } from '@strap-tracker/shared/types';

// Mock axios client
vi.mock('../../../src/services/api/client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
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

describe.skip('kanbanService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('getKanbanData', () => {
    it('should fetch kanban data for a workflow', async () => {
      const mockData: KanbanData = {
        workflowId: 'workflow-1',
        workflowName: 'Test Workflow',
        columns: [
          {
            stepIndex: 0,
            stepName: 'Step 1',
            straps: [],
            strapCount: 0,
          },
        ],
      };

      vi.mocked(apiClient.get).mockResolvedValue({ data: mockData });

      const result = await getKanbanData('workflow-1');

      expect(apiClient.get).toHaveBeenCalledWith('/straps/kanban/workflow-1', { params: undefined });
      expect(result).toEqual(mockData);
    });

    it('should pass filters as query parameters', async () => {
      const mockData: KanbanData = {
        workflowId: 'workflow-1',
        workflowName: 'Test Workflow',
        columns: [],
      };

      const filters: KanbanFilters = {
        productLine: 'Respiration',
        status: ['InProgress'],
      };

      vi.mocked(apiClient.get).mockResolvedValue({ data: mockData });

      await getKanbanData('workflow-1', filters);

      expect(apiClient.get).toHaveBeenCalledWith('/straps/kanban/workflow-1', { params: filters });
    });

    it('should handle API errors', async () => {
      vi.mocked(apiClient.get).mockRejectedValue(new Error('API Error'));

      await expect(getKanbanData('workflow-1')).rejects.toThrow('API Error');
    });
  });

  describe('moveStrap', () => {
    it('should move strap to new step', async () => {
      const request: MoveStrapRequest = {
        toStep: 1,
        notes: 'Moving to next step',
      };

      const mockResponse: MoveStrapResponse = {
        strap: {
          uid: 'STRAP-001',
          currentStepIndex: 1,
        } as any,
      };

      vi.mocked(apiClient.post).mockResolvedValue({ data: mockResponse });

      const result = await moveStrap('STRAP-001', request);

      expect(apiClient.post).toHaveBeenCalledWith('/straps/STRAP-001/move', request);
      expect(result).toEqual(mockResponse);
    });

    it('should handle movement without notes', async () => {
      const request: MoveStrapRequest = {
        toStep: 1,
      };

      const mockResponse: MoveStrapResponse = {
        strap: {
          uid: 'STRAP-001',
          currentStepIndex: 1,
        } as any,
      };

      vi.mocked(apiClient.post).mockResolvedValue({ data: mockResponse });

      await moveStrap('STRAP-001', request);

      expect(apiClient.post).toHaveBeenCalledWith('/straps/STRAP-001/move', request);
    });

    it('should return PCB requirement information', async () => {
      const request: MoveStrapRequest = {
        toStep: 2,
      };

      const mockResponse: MoveStrapResponse = {
        strap: {
          uid: 'STRAP-001',
          currentStepIndex: 2,
        } as any,
        requiresPCB: true,
        availablePCBs: [
          {
            serialNumber: 'PCB-001',
          } as any,
        ],
      };

      vi.mocked(apiClient.post).mockResolvedValue({ data: mockResponse });

      const result = await moveStrap('STRAP-001', request);

      expect(result.requiresPCB).toBe(true);
      expect(result.availablePCBs).toHaveLength(1);
    });

    it('should handle API errors', async () => {
      const request: MoveStrapRequest = {
        toStep: 1,
      };

      vi.mocked(apiClient.post).mockRejectedValue(new Error('Movement failed'));

      await expect(moveStrap('STRAP-001', request)).rejects.toThrow('Movement failed');
    });
  });
});
