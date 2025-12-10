/**
 * Kanban Type Definitions
 * Story 4.1: Kanban Board Interface
 */

import { Strap, StrapStatus, StrapPriority, CompletionMetrics } from './strap';
import { PCB } from './pcb';

// Kanban Column Interface (AC #1)
export interface KanbanColumn {
  stepIndex: number;
  stepName: string;
  straps: Strap[];
  strapCount: number;
}

// Kanban Data Response (AC #1, #2)
export interface KanbanData {
  workflowId: string;
  workflowName: string;
  columns: KanbanColumn[];
}

// Kanban Filter Interface (AC #6)
export interface KanbanFilters {
  productLine?: string; // Data-driven from ProductLine entities
  dateRange?: {
    start: Date;
    end: Date;
  };
  assignedTo?: string; // userId
  status?: StrapStatus[];
  priority?: StrapPriority[];
  size?: string; // Size filter for straps - data-driven from ProductLine.availableSizes
}

// Move Strap Request DTO (AC #3)
export interface MoveStrapRequest {
  toStep: number;
  notes?: string;
}

// Move Strap Response DTO (AC #3)
export interface MoveStrapResponse {
  strap: Strap;
  requiresPCB?: boolean;
  availablePCBs?: PCB[];
}

// WebSocket Event Types (AC #4)

// Strap moved between workflow steps
export interface StrapMovedEvent {
  type: 'strap.moved';
  strapUid: string;
  fromStep: number;
  toStep: number;
  movedBy: string;
  timestamp: Date;
}

// Strap updated (status, priority, etc.)
export interface StrapUpdatedEvent {
  type: 'strap.updated';
  strapUid: string;
  updates: Partial<Strap>;
  updatedBy: string;
  timestamp: Date;
}

// New strap created
export interface StrapCreatedEvent {
  type: 'strap.created';
  strap: Strap;
  createdBy: string;
  timestamp: Date;
}

// Strap scrapped
export interface StrapScrappedEvent {
  type: 'strap.scrapped';
  strapUid: string;
  reason: string;
  scrappedBy: string;
  timestamp: Date;
}

// PCB assigned to strap - Story 4.3
export interface StrapPCBAssignedEvent {
  type: 'strap.pcb_assigned';
  strapUid: string;
  pcbSerialNumber: string;
  pcb: PCB; // Full PCB data for UI update without additional fetch
  workflowId?: string;
  assignedBy?: string;
  userId?: string;
  timestamp?: Date;
}

// Story 4.4: Production Step Execution - WebSocket Events (AC #7)

// Step completion notification
export interface StrapStepCompletedEvent {
  type: 'strap.step.completed';
  strapUid: string;
  stepIndex: number;
  duration: number; // milliseconds
  notes?: string;
  completedBy: string;
  timestamp: Date;
}

// Strap blocked notification
export interface StrapBlockedEvent {
  type: 'strap.blocked';
  strapUid: string;
  reason: string;
  blockedBy: string;
  timestamp: Date;
}

// Strap unblocked notification
export interface StrapUnblockedEvent {
  type: 'strap.unblocked';
  strapUid: string;
  notes: string;
  unblockedBy: string;
  timestamp: Date;
}

// Step skipped notification
export interface StrapStepSkippedEvent {
  type: 'strap.step.skipped';
  strapUid: string;
  stepIndex: number;
  reason: string;
  skippedBy: string;
  timestamp: Date;
}

// Step undone notification
export interface StrapStepUndoneEvent {
  type: 'strap.step.undone';
  strapUid: string;
  fromStepIndex: number;
  toStepIndex: number;
  reason: string;
  undoneBy: string;
  timestamp: Date;
}

// Story 4.5: Strap Completion and Inventory Entry - WebSocket Events

// Strap completion notification (AC #1, #6)
export interface StrapCompletedEvent {
  type: 'strap.completed';
  strapUid: string;
  workflowId: string;
  completedBy: string;
  completionMetrics: CompletionMetrics; // Include metrics in event (AC #6)
  isAvailableForOrders: boolean; // (AC #5)
  timestamp: Date;
}

// Strap quarantine notification (AC #7)
export interface StrapQuarantinedEvent {
  type: 'strap.quarantined';
  strapUid: string;
  workflowId: string;
  reason: string;
  issueDescription: string;
  quarantinedBy: string;
  timestamp: Date;
}

// Union type for all WebSocket events
export type KanbanWebSocketEvent =
  | StrapMovedEvent
  | StrapUpdatedEvent
  | StrapCreatedEvent
  | StrapScrappedEvent
  | StrapPCBAssignedEvent
  | StrapStepCompletedEvent
  | StrapBlockedEvent
  | StrapUnblockedEvent
  | StrapStepSkippedEvent
  | StrapStepUndoneEvent
  | StrapCompletedEvent
  | StrapQuarantinedEvent;

// User Preferences Interface (AC #7)
export interface UserPreferences {
  kanbanBoard?: {
    columnWidths?: Record<number, number>; // stepIndex -> width in pixels
    collapsedColumns?: number[]; // stepIndex[]
    defaultFilters?: KanbanFilters;
    sortOrder?: 'priority' | 'duration' | 'uid';
  };
}
