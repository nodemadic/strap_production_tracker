/**
 * Shared PCB types for frontend and backend
 */

export type PCBStatus =
  | 'Unflashed'
  | 'Flashed'
  | 'Available'
  | 'Assigned'
  | 'InUse'
  | 'Failed'
  | 'Salvaged'
  | 'Quarantined';

export type TestStatus = 'Pending' | 'Pass' | 'Fail';

export interface PCB {
  id: string;
  serialNumber: string;
  componentId: string;
  status: PCBStatus;
  firmwareVersion?: string | null;
  testStatus?: TestStatus | null;
  testResults?: Record<string, any> | null;
  currentStrapId?: string | null;
  quarantineReason?: string | null;
  history: any[];
  notes?: string | null;
  flashedAt?: string | null;
  flashedBy?: string | null;
  testedAt?: string | null;
  testedBy?: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy?: string | null;
  updatedBy?: string | null;
  component?: {
    id: string;
    sku: string;
    name: string;
    category: string;
  };
}

export interface CreatePCBRequest {
  serialNumber: string;
  firmwareVersion: string;
  componentId: string;
}

export interface CreatePCBBulkRequest extends Array<CreatePCBRequest> {}

export interface NextSerialResponse {
  serialNumber: string;
}

/**
 * PCB State History Entry
 * Tracks all state transitions for audit trail
 */
export interface PCBHistoryEntry {
  timestamp: string; // ISO 8601 date string
  fromState: PCBStatus;
  toState: PCBStatus;
  userId: string;
  userName: string;
  strapId?: string; // UID of strap when assigned
  notes?: string;
}

/**
 * PCB Warning for reused/salvaged PCBs
 */
export interface PCBWarning {
  hasWarning: boolean;
  previousStraps: string[]; // Array of strap UIDs
  message: string;
}

/**
 * Request to transition PCB state
 */
export interface TransitionStateRequest {
  newState: PCBStatus;
  notes?: string;
}

/**
 * Request to bulk transition multiple PCBs
 */
export interface BulkTransitionRequest {
  pcbIds: string[];
  newState: PCBStatus;
  notes?: string;
}

/**
 * Response for bulk transition operation
 */
export interface BulkTransitionResponse {
  successful: string[]; // PCB IDs that transitioned successfully
  failed: Array<{
    id: string;
    reason: string;
  }>;
}

/**
 * Request to quarantine a PCB
 */
export interface QuarantineRequest {
  reason: string;
}

/**
 * Story 2.6: Request to record PCB test result
 */
export interface RecordTestResultRequest {
  result: 'Pass' | 'Fail';
  notes?: string;
}

/**
 * Story 4.3: PCB Assignment
 * Response for available PCBs endpoint
 */
export interface AvailablePCBsResponse {
  data: PCB[];
  total: number;
  hasMore: boolean;
}

/**
 * PCB Inventory Query Parameters
 */
export interface PCBInventoryQueryParams {
  page?: number;
  limit?: number;
  sortBy?: 'createdAt' | 'serialNumber' | 'status' | 'firmwareVersion' | 'testStatus';
  sortOrder?: 'asc' | 'desc';
  status?: PCBStatus;
  statuses?: PCBStatus[];
  search?: string;
  componentId?: string;
  testStatus?: TestStatus;
}

/**
 * PCB Inventory Response
 */
export interface PCBInventoryResponse {
  success: boolean;
  data: PCB[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  error: string | null;
}
