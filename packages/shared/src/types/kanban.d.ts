/**
 * Kanban Type Definitions
 * Story 4.1: Kanban Board Interface
 */
import { Strap, StrapStatus, StrapPriority, CompletionMetrics } from './strap';
import { PCB } from './pcb';
export interface KanbanColumn {
    stepIndex: number;
    stepName: string;
    straps: Strap[];
    strapCount: number;
}
export interface KanbanData {
    workflowId: string;
    workflowName: string;
    columns: KanbanColumn[];
}
export interface KanbanFilters {
    productLine?: 'Respiration' | 'Blast' | 'Internal';
    dateRange?: {
        start: Date;
        end: Date;
    };
    assignedTo?: string;
    status?: StrapStatus[];
    priority?: StrapPriority[];
}
export interface MoveStrapRequest {
    toStep: number;
    notes?: string;
}
export interface MoveStrapResponse {
    strap: Strap;
    requiresPCB?: boolean;
    availablePCBs?: PCB[];
}
export interface StrapMovedEvent {
    type: 'strap.moved';
    strapUid: string;
    fromStep: number;
    toStep: number;
    movedBy: string;
    timestamp: Date;
}
export interface StrapUpdatedEvent {
    type: 'strap.updated';
    strapUid: string;
    updates: Partial<Strap>;
    updatedBy: string;
    timestamp: Date;
}
export interface StrapCreatedEvent {
    type: 'strap.created';
    strap: Strap;
    createdBy: string;
    timestamp: Date;
}
export interface StrapScrappedEvent {
    type: 'strap.scrapped';
    strapUid: string;
    reason: string;
    scrappedBy: string;
    timestamp: Date;
}
export interface StrapPCBAssignedEvent {
    type: 'strap.pcb_assigned';
    strapUid: string;
    pcbSerialNumber: string;
    pcb: PCB;
    workflowId?: string;
    assignedBy?: string;
    userId?: string;
    timestamp?: Date;
}
export interface StrapStepCompletedEvent {
    type: 'strap.step.completed';
    strapUid: string;
    stepIndex: number;
    duration: number;
    notes?: string;
    completedBy: string;
    timestamp: Date;
}
export interface StrapBlockedEvent {
    type: 'strap.blocked';
    strapUid: string;
    reason: string;
    blockedBy: string;
    timestamp: Date;
}
export interface StrapUnblockedEvent {
    type: 'strap.unblocked';
    strapUid: string;
    notes: string;
    unblockedBy: string;
    timestamp: Date;
}
export interface StrapStepSkippedEvent {
    type: 'strap.step.skipped';
    strapUid: string;
    stepIndex: number;
    reason: string;
    skippedBy: string;
    timestamp: Date;
}
export interface StrapStepUndoneEvent {
    type: 'strap.step.undone';
    strapUid: string;
    fromStepIndex: number;
    toStepIndex: number;
    reason: string;
    undoneBy: string;
    timestamp: Date;
}
export interface StrapCompletedEvent {
    type: 'strap.completed';
    strapUid: string;
    workflowId: string;
    completedBy: string;
    completionMetrics: CompletionMetrics;
    isAvailableForOrders: boolean;
    timestamp: Date;
}
export interface StrapQuarantinedEvent {
    type: 'strap.quarantined';
    strapUid: string;
    workflowId: string;
    reason: string;
    issueDescription: string;
    quarantinedBy: string;
    timestamp: Date;
}
export type KanbanWebSocketEvent = StrapMovedEvent | StrapUpdatedEvent | StrapCreatedEvent | StrapScrappedEvent | StrapPCBAssignedEvent | StrapStepCompletedEvent | StrapBlockedEvent | StrapUnblockedEvent | StrapStepSkippedEvent | StrapStepUndoneEvent | StrapCompletedEvent | StrapQuarantinedEvent;
export interface UserPreferences {
    kanbanBoard?: {
        columnWidths?: Record<number, number>;
        collapsedColumns?: number[];
        defaultFilters?: KanbanFilters;
        sortOrder?: 'priority' | 'duration' | 'uid';
    };
}
//# sourceMappingURL=kanban.d.ts.map