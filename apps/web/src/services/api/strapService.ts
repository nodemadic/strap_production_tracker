/**
 * Strap Service
 * Story 4.2: Strap Creation and Initialization
 */

import { apiClient, isAsyncWriteResponse, AsyncWriteResponse } from './client';
import {
  StrapStatus,
  StrapPriority,
  type Strap,
  type StrapCreate,
  type StrapCreateBatch,
  type BatchResult,
  type PCBAssignment,
  type PCBAssignmentResponse,
  type BulkPCBAssignment,
  type BulkPCBAssignmentResponse,
  type CompleteStrapRequest,
  type QuarantineStrapRequest,
  type FinishedStrap,
  type ScrapStrapRequest,
  type BulkScrapRequest,
  type BulkScrapResult,
  type UnscrapStrapRequest,
  type StrapComponentsResponse,
  type BatchQueueStrapsRequest,
  type BatchQueueStrapsResponse,
  type SignOutStrapRequest,
  type SignInStrapRequest,
  type SignedOutStrapListItem,
  type SignedOutStrapsFilter,
  type StrapSignOutLog,
} from '@shared/types';

/**
 * Create a new strap
 * Story 4.2 - AC #1, #2, #3, #5, #6, #7
 *
 * Note: In CQRS mode, returns 202 Accepted with placeholder data.
 * The actual strap will be created asynchronously.
 */
export async function create(payload: StrapCreate): Promise<Strap> {
  const response = await apiClient.post<Strap | AsyncWriteResponse>('/straps', payload);

  // Handle 202 Accepted from CQRS async write pattern
  if (isAsyncWriteResponse(response)) {
    // Return placeholder - actual data available after async processing
    return {
      uid: `pending-${response.data.requestId}`,
      workflowId: payload.workflowId,
      workflowVersion: 1,
      workflowSnapshot: null as any,
      currentStepIndex: 0,
      status: StrapStatus.Queued,
      priority: payload.priority || StrapPriority.Normal,
      components: [],
      pcbId: null,
      orderId: payload.orderId || null,
      productionNotes: payload.notes || null,
      assignedTo: null,
      stepHistory: [],
      scrapReason: null,
      size: payload.size || null,
      isAllocated: false,
      isSignedOut: false,
      startedAt: new Date(),
      completedAt: null,
      scrappedAt: null,
      createdBy: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  return response.data as Strap;
}

/**
 * Create multiple straps in a batch
 * Story 4.2 - AC #4, #5
 *
 * Note: In CQRS mode, returns 202 Accepted with placeholder data.
 */
export async function createBatch(
  workflowId: string,
  quantity: number,
  params?: {
    priority?: StrapCreate['priority'];
    orderId?: string;
    notes?: string;
    size?: StrapCreate['size']; // Story 4.5.3: Size field
  }
): Promise<BatchResult> {
  const payload: StrapCreateBatch = {
    workflowId,
    quantity,
    priority: params?.priority,
    orderId: params?.orderId,
    notes: params?.notes,
    size: params?.size, // Story 4.5.3: Size field
  };

  const response = await apiClient.post<BatchResult | AsyncWriteResponse>('/straps/batch', payload);

  // Handle 202 Accepted from CQRS async write pattern
  if (isAsyncWriteResponse(response)) {
    return {
      successful: [], // Will be populated after async processing
      failed: [],
      totalCreated: quantity, // Optimistic - actual count after async processing
    };
  }

  return response.data as BatchResult;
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
 * Story 4.6: Scrap strap with salvage options
 * AC #1, #2, #4
 */
export async function scrap(
  uid: string,
  request: ScrapStrapRequest
): Promise<Strap> {
  const response = await apiClient.post<Strap>(`/straps/${uid}/scrap`, request);
  return response.data;
}

/**
 * Story 4.6: Bulk scrap operation
 * AC #6
 */
export async function bulkScrap(
  request: BulkScrapRequest
): Promise<BulkScrapResult> {
  const response = await apiClient.post<BulkScrapResult>('/straps/bulk-scrap', request);
  return response.data;
}

/**
 * Story 4.6: Reverse scrap operation within time window
 * AC #7
 */
export async function unscrap(
  uid: string,
  request: UnscrapStrapRequest
): Promise<Strap> {
  const response = await apiClient.post<Strap>(`/straps/${uid}/unscrap`, request);
  return response.data;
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

/**
 * Story 4.5: Complete strap production and add to finished inventory
 * AC #1, #2, #3, #4
 */
export async function completeStrap(
  uid: string,
  qualityCheckConfirmed: boolean,
  verifiedBy: string
): Promise<Strap> {
  const payload: CompleteStrapRequest = {
    qualityCheckConfirmed,
    verifiedBy,
  };
  const response = await apiClient.post<Strap>(
    `/straps/${uid}/complete`,
    payload
  );
  return response.data;
}

/**
 * Story 4.5: Quarantine strap due to quality issues
 * AC #7
 *
 * Note: quarantinedBy is optional - backend uses authenticated username if not provided
 */
export async function quarantineStrap(
  uid: string,
  reason: QuarantineStrapRequest['reason'],
  issueDescription: string
): Promise<Strap> {
  const payload = {
    reason,
    issueDescription,
    // quarantinedBy is optional - backend uses authenticated username
  };
  const response = await apiClient.post<Strap>(
    `/straps/${uid}/quarantine`,
    payload
  );
  return response.data;
}

/**
 * Story 4.5: Get finished straps inventory
 * AC #3, #5
 */
export async function getFinishedInventory(filters?: {
  startDate?: string;
  endDate?: string;
  productLine?: string;
  availableForOrders?: boolean;
  page?: number;
  limit?: number;
}): Promise<{ items: FinishedStrap[]; total: number }> {
  const response = await apiClient.get<{ items: FinishedStrap[]; total: number }>(
    '/straps/finished',
    { params: filters }
  );
  return response.data;
}

/**
 * Story 4.5.3 Dev Note ISSUE 1: Change strap status directly
 * Allows direct modification of strap status with audit logging
 */
export async function changeStatus(
  uid: string,
  newStatus: StrapStatus,
  reason: string
): Promise<Strap> {
  const response = await apiClient.post<Strap>(
    `/straps/${uid}/change-status`,
    { newStatus, reason }
  );
  return response.data;
}

/**
 * Story 5.6: Get strap component consumption details
 * AC #4 - Shows consumed and pre-allocated components in popup
 */
export async function getComponents(uid: string): Promise<StrapComponentsResponse> {
  const response = await apiClient.get<StrapComponentsResponse>(
    `/straps/${uid}/components`
  );
  return response.data;
}

/**
 * Story 5.6: Batch queue straps to meet order demand
 * AC #9 - "Add All to Meet Orders" functionality
 */
export async function batchQueueStraps(
  request: BatchQueueStrapsRequest
): Promise<BatchQueueStrapsResponse> {
  const response = await apiClient.post<BatchQueueStrapsResponse>(
    '/straps/batch-queue',
    request
  );
  return response.data;
}

/**
 * Story 5.7: Sign out a strap for engineer borrowing
 * AC #1, #2
 */
export async function signOutStrap(
  uid: string,
  data: SignOutStrapRequest
): Promise<FinishedStrap> {
  const response = await apiClient.post<{ data: FinishedStrap }>(
    `/straps/${uid}/sign-out`,
    data
  );
  return response.data.data;
}

/**
 * Story 5.7: Sign in a previously signed-out strap
 * AC #4, #5
 */
export async function signInStrap(
  uid: string,
  data?: SignInStrapRequest
): Promise<FinishedStrap> {
  const response = await apiClient.post<{ data: FinishedStrap }>(
    `/straps/${uid}/sign-in`,
    data || {}
  );
  return response.data.data;
}

/**
 * Story 5.7: Get list of signed-out straps
 * AC #7, #8
 */
export async function getSignedOutStraps(
  filters?: SignedOutStrapsFilter
): Promise<{
  items: SignedOutStrapListItem[];
  pagination: { total: number; page: number; limit: number; totalPages: number };
}> {
  const response = await apiClient.get<{
    data: SignedOutStrapListItem[];
    pagination: { total: number; page: number; limit: number; totalPages: number };
  }>('/straps/signed-out', { params: filters });
  return {
    items: response.data.data,
    pagination: response.data.pagination,
  };
}

/**
 * Story 5.7: Get sign-out history for a specific strap
 * AC #6
 */
export async function getSignOutHistory(uid: string): Promise<StrapSignOutLog[]> {
  const response = await apiClient.get<{ data: StrapSignOutLog[] }>(
    `/straps/${uid}/sign-out-history`
  );
  return response.data.data;
}

const strapService = {
  create,
  createBatch,
  assignPCB,
  scrap,
  bulkScrap,
  unscrap,
  bulkAssignPCBs,
  completeStep,
  blockStrap,
  unblockStrap,
  skipStep,
  undoStep,
  completeStrap,
  quarantineStrap,
  getFinishedInventory,
  changeStatus,
  getComponents,
  batchQueueStraps,
  signOutStrap,
  signInStrap,
  getSignedOutStraps,
  getSignOutHistory,
};

export default strapService;
