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
