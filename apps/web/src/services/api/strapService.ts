/**
 * Strap Service
 * Story 4.2: Strap Creation and Initialization
 */

import { apiClient } from './client';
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

/**
 * Story 4.4: Complete current step
 * AC #1, #2, #3
 */
export async function completeStep(
  uid: string,
  notes?: string,
  consumptionOverrides?: Record<string, number>
): Promise<Strap> {
  const response = await apiClient.post<Strap>(
    `/straps/${uid}/complete-step`,
    { notes, consumptionOverrides }
  );
  return response.data;
}

/**
 * Story 4.4: Block strap with reason
 * AC #4
 */
export async function blockStrap(
  uid: string,
  reason: string
): Promise<Strap> {
  const response = await apiClient.post<Strap>(
    `/straps/${uid}/block`,
    { reason }
  );
  return response.data;
}

/**
 * Story 4.4: Unblock strap
 * AC #4
 */
export async function unblockStrap(
  uid: string,
  notes: string
): Promise<Strap> {
  const response = await apiClient.post<Strap>(
    `/straps/${uid}/unblock`,
    { notes }
  );
  return response.data;
}

/**
 * Story 4.4: Skip step (Engineer/Admin only)
 * AC #5
 */
export async function skipStep(
  uid: string,
  reason: string
): Promise<Strap> {
  const response = await apiClient.post<Strap>(
    `/straps/${uid}/skip-step`,
    { reason }
  );
  return response.data;
}

/**
 * Story 4.4: Undo last step
 * AC #6
 */
export async function undoStep(
  uid: string,
  reason: string
): Promise<Strap> {
  const response = await apiClient.post<Strap>(
    `/straps/${uid}/undo-step`,
    { reason }
  );
  return response.data;
}

const strapService = {
  create,
  createBatch,
  assignPCB,
  scrapWithReason,
  bulkAssignPCBs,
  completeStep,
  blockStrap,
  unblockStrap,
  skipStep,
  undoStep,
};

export default strapService;
