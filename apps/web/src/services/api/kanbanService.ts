/**
 * Kanban Service
 * Story 4.1: Kanban Board Interface
 * Handles kanban board data fetching and strap movement
 */

import { apiClient, isAsyncWriteResponse, AsyncWriteResponse } from './client';
import type {
  KanbanData,
  KanbanFilters,
  MoveStrapRequest,
  MoveStrapResponse,
} from '@strap-tracker/shared/types';

const KANBAN_BASE_URL = '/straps/kanban';
const STRAPS_BASE_URL = '/straps';

/**
 * Get kanban board data for a workflow (AC #1, #2, #6)
 */
export const getKanbanData = async (
  workflowId: string,
  filters?: KanbanFilters
): Promise<KanbanData> => {
  const response = await apiClient.get<KanbanData>(
    `${KANBAN_BASE_URL}/${workflowId}`,
    { params: filters }
  );
  return response.data;
};

/**
 * Move a strap to a different workflow step (AC #3)
 * Note: In CQRS mode, returns 202 Accepted - actual move happens async
 */
export const moveStrap = async (
  strapUid: string,
  request: MoveStrapRequest
): Promise<MoveStrapResponse> => {
  const response = await apiClient.post<MoveStrapResponse | AsyncWriteResponse>(
    `${STRAPS_BASE_URL}/${strapUid}/move`,
    request
  );

  // Handle 202 Accepted from CQRS async write pattern
  if (isAsyncWriteResponse(response)) {
    // Return optimistic response - WebSocket will confirm actual move
    return {
      strap: {
        uid: strapUid,
        currentStepIndex: request.toStep,
      } as MoveStrapResponse['strap'],
    };
  }

  return response.data as MoveStrapResponse;
};
