/**
 * Strap Service
 * Story 4.2: Strap Creation and Initialization
 */

import apiClient from './client';
import {
  Strap,
  StrapCreate,
  StrapCreateBatch,
  BatchResult,
  PCBAssignment,
  PCBAssignmentResponse,
  BulkPCBAssignment,
  BulkPCBAssignmentResponse,
} from '@strap-tracker/shared/types';

/**
 * Create a new strap
 * Story 4.2 - AC #1, #2, #3, #5, #6, #7
 */
export async function create(payload: StrapCreate): Promise<Strap> {
  const response = await apiClient.post<Strap>('/straps', payload);
  return response.data;
}

/**
 * Create multiple straps in a batch
 * Story 4.2 - AC #4, #5
 */
export async function createBatch(
  workflowId: string,
  quantity: number,
  params?: {
    priority?: StrapCreate['priority'];
    orderId?: string;
    notes?: string;
  }
): Promise<BatchResult> {
  const payload: StrapCreateBatch = {
    workflowId,
    quantity,
    priority: params?.priority,
    orderId: params?.orderId,
    notes: params?.notes,
  };

  const response = await apiClient.post<BatchResult>('/straps/batch', payload);
  return response.data;
}

/**
 * Story 4.3: Assign PCB to strap
 */
export async function assignPCB(
  uid: string,
  assignment: PCBAssignment
): Promise<PCBAssignmentResponse> {
  const response = await apiClient.post<PCBAssignmentResponse>(
    `/straps/${uid}/assign-pcb`,
    assignment
  );
  return response.data;
}

/**
 * Story 4.3: Scrap strap with reason
 */
export async function scrapWithReason(
  uid: string,
  reason: string,
  salvagePCB: boolean
): Promise<void> {
  await apiClient.post(`/straps/${uid}/scrap`, { reason, salvagePCB });
}

/**
 * Story 4.3: Bulk assign PCBs to multiple straps
 */
export async function bulkAssignPCBs(
  assignments: BulkPCBAssignment
): Promise<BulkPCBAssignmentResponse> {
  const response = await apiClient.post<BulkPCBAssignmentResponse>(
    '/straps/batch/assign-pcbs',
    assignments
  );
  return response.data;
}

const strapService = {
  create,
  createBatch,
  assignPCB,
  scrapWithReason,
  bulkAssignPCBs,
};

export default strapService;
