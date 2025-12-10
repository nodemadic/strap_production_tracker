/**
 * Strap Type Definitions
 * Story 3.1: Workflow Data Model and Engine
 */

import { Workflow } from './workflow';

// Strap Status Enum (AC #4)
// Note: Shipped status is set automatically when order ships, not selectable during production
export enum StrapStatus {
  Queued = 'Queued',
  InProgress = 'InProgress',
  Blocked = 'Blocked',
  Testing = 'Testing',
  Complete = 'Complete',
  Scrapped = 'Scrapped',
  Shipped = 'Shipped', // Set when allocated straps are shipped with an order
}

// Strap Priority Enum
export enum StrapPriority {
  Low = 'Low',
  Normal = 'Normal',
  High = 'High',
  Urgent = 'Urgent',
}

// Story 4.5.3: Strap Size Enum
export enum StrapSize {
  S = 'S',
  M = 'M',
  L = 'L',
  NA = 'N/A',
}

// Component consumption tracking (AC #5)
export interface StrapComponent {
  componentId: string;
  quantity: number;
  consumedAt: Date | null;
}

// Step history tracking for state machine (AC #4)
export interface StepHistoryEntry {
  stepIndex: number;
  startedAt: Date;
  completedAt: Date | null;
  completedBy: string | null;
  notes: string | null;
  // Story 4.4: Extended fields (AC #2, #4, #5)
  duration?: number; // milliseconds (AC #2)
  skipped?: boolean; // (AC #5)
  blockReason?: string; // (AC #4)
}

// Strap Model (AC #3, #4, #5)
export interface Strap {
  uid: string;
  workflowId: string;
  workflowVersion: number;
  workflowSnapshot: Workflow; // JSONB - Workflow at creation time (AC #3)
  currentStepIndex: number; // State machine position (AC #4)
  status: StrapStatus;
  priority: StrapPriority;
  components: StrapComponent[]; // Resource consumption tracking (AC #5)
  pcbId: string | null;
  orderId: string | null;
  productionNotes: string | null;
  assignedTo: string | null;
  stepHistory: StepHistoryEntry[]; // State machine history (AC #4)
  scrapReason: string | null;
  size: StrapSize | null; // Story 4.5.3: Prototype size (S, M, L, N/A)
  // Denormalized status flags for efficient querying
  isAllocated: boolean; // True when allocated to an order
  isSignedOut: boolean; // True when signed out to engineer
  startedAt: Date;
  completedAt: Date | null;
  scrappedAt: Date | null;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// DTOs for API operations
export interface CreateStrapDTO {
  workflowId: string;
  orderId?: string;
  priority?: StrapPriority;
  productionNotes?: string;
  size?: StrapSize; // Story 4.5.3: Optional size field
}

export interface UpdateStrapDTO {
  status?: StrapStatus;
  priority?: StrapPriority;
  productionNotes?: string;
  assignedTo?: string;
  scrapReason?: string;
}

export interface AdvanceStepDTO {
  notes?: string;
}

// Story 4.2: Strap Creation and Initialization
export interface StrapCreate {
  workflowId: string;
  priority?: StrapPriority;
  orderId?: string;
  notes?: string;
  size?: StrapSize; // Story 4.5.3: Optional size field
}

export interface StrapCreateBatch {
  workflowId: string;
  quantity: number;
  priority?: StrapPriority;
  orderId?: string;
  notes?: string;
  size?: StrapSize; // Story 4.5.3: Optional size field
}

export interface BatchResult {
  successful: string[];
  failed: { uid?: string; reason: string }[];
  totalCreated: number;
}

// Story 4.3: PCB Assignment at Production Stage
export interface PCBAssignment {
  pcbSerialNumber: string;
  notes?: string;
  forceScrap?: boolean;
  scrapReason?: string;
}

export interface PCBConflict {
  pcbSerialNumber: string;
  conflictingStrapUid: string;
  conflictingStrapStatus: string;
}

export interface PCBAssignmentResponse {
  strap: Strap;
  pcb: {
    id: string;
    serialNumber: string;
    status: string;
  };
}

export interface BulkPCBAssignment {
  assignments: Array<{
    strapUid: string;
    pcbSerialNumber: string;
  }>;
}

export interface BulkPCBAssignmentResponse {
  successful: Array<{
    strapUid: string;
    pcbSerialNumber: string;
  }>;
  failed: Array<{
    strapUid: string;
    pcbSerialNumber: string;
    reason: string;
  }>;
  totalProcessed: number;
}

// Story 4.4: Production Step Execution - Request/Response Types

// Step completion request (AC #1, #2, #3)
export interface StepCompletionRequest {
  notes?: string;
  consumptionOverrides?: Record<string, number>; // componentId -> quantity overrides
}

// Block strap request (AC #4)
export interface BlockStrapRequest {
  reason: string;
}

// Unblock strap request (AC #4)
export interface UnblockStrapRequest {
  notes: string;
}

// Skip step request (AC #5)
export interface SkipStepRequest {
  reason: string;
}

// Undo step request (AC #6)
export interface UndoStepRequest {
  reason: string;
}

// Story 4.5: Strap Completion and Inventory Entry - Task 2

// Completion Metrics (AC #6)
export interface CompletionMetrics {
  totalDurationMs: number; // Total production time
  stepDurations: Array<{
    stepIndex: number;
    stepName: string;
    durationMs: number;
  }>;
  resourcesConsumed: Array<{
    componentId: string;
    componentName: string;
    quantity: number;
  }>;
  bottleneckSteps: number[]; // Step indices with longest durations
}

// Finished Strap Model (AC #3, #4)
export interface FinishedStrap {
  id: string; // UUID
  strapUid: string; // FK to straps.uid (AC #4)
  completedAt: Date; // Timestamp of completion (AC #1)
  qualityVerifiedBy: string; // User who confirmed quality check (AC #2)
  completionMetrics: CompletionMetrics; // Completion metrics (AC #6)
  componentSnapshot: StrapComponent[]; // Copy of components at completion (AC #4)
  isAvailableForOrders: boolean; // Default: true (AC #5)
  quarantineReason: string | null; // If quarantined (AC #7)
  quarantinedAt: Date | null; // Timestamp of quarantine (AC #7)
  createdAt: Date;
  // Story 5.7: Sign-out tracking fields
  isSignedOut?: boolean; // Whether strap is currently signed out
  signedOutBy?: string | null; // User ID who signed out the strap
  signedOutAt?: Date | null; // Timestamp of sign-out
  signOutReason?: string | null; // Reason for sign-out
  expectedReturnDate?: Date | null; // Expected return date
  // Optional relation for UI display
  strap?: {
    uid: string;
    workflowSnapshot?: {
      name?: string;
      productLine?: string;
    };
  };
}

// Completion request (AC #2)
export interface CompleteStrapRequest {
  qualityCheckConfirmed: boolean; // Must be true
  verifiedBy: string; // User ID
  notes?: string; // Optional completion notes
}

// Quarantine request (AC #7)
export interface QuarantineStrapRequest {
  reason: 'Quality Issue' | 'Component Defect' | 'PCB Failure' | 'Other';
  issueDescription: string;
  quarantinedBy: string; // User ID
  salvagedPcb?: boolean; // Mark PCB for salvage
}

// Strap Completion Record (AC #4, #6)
export interface StrapCompletionRecord {
  serialNumber: string; // Strap UID
  components: StrapComponent[]; // Component list at completion
  metrics: CompletionMetrics; // Completion metrics
  isAvailableForOrders: boolean; // Availability status (AC #5)
}

// Story 4.6: Scrap and Salvage Operations

// Scrap Reason Enum
export enum ScrapReason {
  DefectiveComponent = 'DefectiveComponent',
  AssemblyError = 'AssemblyError',
  QualityFailure = 'QualityFailure',
  Damaged = 'Damaged',
  IncorrectParts = 'IncorrectParts',
  FiberIssue = 'FiberIssue',
  PCBFailure = 'PCBFailure',
  Other = 'Other',
}

// Scrap request (AC #1, #2, #4)
export interface ScrapStrapRequest {
  reason: ScrapReason;
  salvagePCB: boolean;
  salvageComponents?: string[]; // Array of component IDs to salvage
  notes?: string;
}

// Bulk scrap request (AC #6)
export interface BulkScrapRequest {
  strapUids: string[];
  reason: ScrapReason;
  salvagePCB: boolean;
  notes?: string;
}

// Bulk scrap result
export interface BulkScrapResult {
  successful: Array<{
    uid: string;
    scrapReason: string;
    salvagePCB: boolean;
  }>;
  failed: Array<{
    uid: string;
    reason: string;
  }>;
  totalCount: number;
  successCount: number;
  failureCount: number;
}

// Unscrap request (AC #7)
export interface UnscrapStrapRequest {
  reason: string;
}

// Story 5.6: Kanban Enhancements - Component Popup Types (AC #4)

/** Consumed component in a strap */
export interface ConsumedComponent {
  componentName: string;
  quantity: number;
  consumedAt: Date;
  stepName: string;
}

/** Pre-allocated component in a strap (not yet consumed) */
export interface PreAllocatedComponent {
  componentName: string;
  quantity: number;
  stepName: string;
}

/** Response from GET /api/v1/straps/:uid/components */
export interface StrapComponentsResponse {
  strapUid: string;
  workflowName: string;
  currentStep: string;
  pcb?: {
    serialNumber: string;
    status: string;
    assignedAt: Date;
  };
  consumed: ConsumedComponent[];
  preAllocated: PreAllocatedComponent[];
}

// Story 5.7: Engineer Sign-Out System Types

/** Request body for POST /api/v1/straps/:uid/sign-out */
export interface SignOutStrapRequest {
  reason: string;
  expectedReturnDate?: string;
}

/** Request body for POST /api/v1/straps/:uid/sign-in */
export interface SignInStrapRequest {
  notes?: string;
}

/** Sign-out/sign-in log entry type */
export interface StrapSignOutLog {
  id: string;
  strapUid: string;
  action: 'SIGN_OUT' | 'SIGN_IN';
  performedBy: string;
  performedAt: string;
  reason?: string;
  expectedReturn?: string;
  notes?: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

/** List item type for signed-out straps dashboard */
export interface SignedOutStrapListItem {
  strapUid: string;
  signedOutBy: string;
  signedOutAt: string;
  signOutReason: string;
  expectedReturnDate?: string;
  borrower: {
    id: string;
    name: string;
    email: string;
  };
  strap: {
    uid: string;
    serialNumber?: string;
    productLine?: {
      id: string;
      name: string;
    };
  };
}

/** Query parameters for GET /api/v1/straps/signed-out */
export interface SignedOutStrapsFilter {
  engineerId?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}
