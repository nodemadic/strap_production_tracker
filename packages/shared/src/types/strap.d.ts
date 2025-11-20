/**
 * Strap Type Definitions
 * Story 3.1: Workflow Data Model and Engine
 */
import { Workflow } from './workflow';
export declare enum StrapStatus {
    Queued = "Queued",
    InProgress = "InProgress",
    Blocked = "Blocked",
    Testing = "Testing",
    Complete = "Complete",
    Scrapped = "Scrapped"
}
export declare enum StrapPriority {
    Low = "Low",
    Normal = "Normal",
    High = "High",
    Urgent = "Urgent"
}
export declare enum StrapSize {
    S = "S",
    M = "M",
    L = "L",
    NA = "N/A"
}
export interface StrapComponent {
    componentId: string;
    quantity: number;
    consumedAt: Date | null;
}
export interface StepHistoryEntry {
    stepIndex: number;
    startedAt: Date;
    completedAt: Date | null;
    completedBy: string | null;
    notes: string | null;
    duration?: number;
    skipped?: boolean;
    blockReason?: string;
}
export interface Strap {
    uid: string;
    workflowId: string;
    workflowVersion: number;
    workflowSnapshot: Workflow;
    currentStepIndex: number;
    status: StrapStatus;
    priority: StrapPriority;
    components: StrapComponent[];
    pcbId: string | null;
    orderId: string | null;
    productionNotes: string | null;
    assignedTo: string | null;
    stepHistory: StepHistoryEntry[];
    scrapReason: string | null;
    size: StrapSize | null;
    startedAt: Date;
    completedAt: Date | null;
    scrappedAt: Date | null;
    createdBy: string | null;
    createdAt: Date;
    updatedAt: Date;
}
export interface CreateStrapDTO {
    workflowId: string;
    orderId?: string;
    priority?: StrapPriority;
    productionNotes?: string;
    size?: StrapSize;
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
export interface StrapCreate {
    workflowId: string;
    priority?: StrapPriority;
    orderId?: string;
    notes?: string;
    size?: StrapSize;
}
export interface StrapCreateBatch {
    workflowId: string;
    quantity: number;
    priority?: StrapPriority;
    orderId?: string;
    notes?: string;
    size?: StrapSize;
}
export interface BatchResult {
    successful: string[];
    failed: {
        uid?: string;
        reason: string;
    }[];
    totalCreated: number;
}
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
export interface StepCompletionRequest {
    notes?: string;
    consumptionOverrides?: Record<string, number>;
}
export interface BlockStrapRequest {
    reason: string;
}
export interface UnblockStrapRequest {
    notes: string;
}
export interface SkipStepRequest {
    reason: string;
}
export interface UndoStepRequest {
    reason: string;
}
export interface CompletionMetrics {
    totalDurationMs: number;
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
    bottleneckSteps: number[];
}
export interface FinishedStrap {
    id: string;
    strapUid: string;
    completedAt: Date;
    qualityVerifiedBy: string;
    completionMetrics: CompletionMetrics;
    componentSnapshot: StrapComponent[];
    isAvailableForOrders: boolean;
    quarantineReason: string | null;
    quarantinedAt: Date | null;
    createdAt: Date;
}
export interface CompleteStrapRequest {
    qualityCheckConfirmed: boolean;
    verifiedBy: string;
    notes?: string;
}
export interface QuarantineStrapRequest {
    reason: 'Quality Issue' | 'Component Defect' | 'PCB Failure' | 'Other';
    issueDescription: string;
    quarantinedBy: string;
    salvagedPcb?: boolean;
}
export interface StrapCompletionRecord {
    serialNumber: string;
    components: StrapComponent[];
    metrics: CompletionMetrics;
    isAvailableForOrders: boolean;
}
export declare enum ScrapReason {
    DefectiveComponent = "DefectiveComponent",
    AssemblyError = "AssemblyError",
    QualityFailure = "QualityFailure",
    Damaged = "Damaged",
    IncorrectParts = "IncorrectParts",
    FiberIssue = "FiberIssue",
    PCBFailure = "PCBFailure",
    Other = "Other"
}
export interface ScrapStrapRequest {
    reason: ScrapReason;
    salvagePCB: boolean;
    salvageComponents?: string[];
    notes?: string;
}
export interface BulkScrapRequest {
    strapUids: string[];
    reason: ScrapReason;
    salvagePCB: boolean;
    notes?: string;
}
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
export interface UnscrapStrapRequest {
    reason: string;
}
//# sourceMappingURL=strap.d.ts.map