/**
 * Workflow Type Definitions
 * Story 3.1: Workflow Data Model and Engine
 */
export declare enum StepType {
    Manual = "Manual",
    ResourceConsumption = "ResourceConsumption",
    QualityGate = "QualityGate",
    PCBAssignment = "PCBAssignment"
}
export declare enum ProductLine {
    Respiration = "Respiration",
    Blast = "Blast",
    Internal = "Internal"
}
export interface RequiredComponent {
    componentId: string;
    quantity: number | string;
    consumeOnComplete: boolean;
}
export interface ConditionalConsumption {
    condition: string;
    componentId: string;
    quantity: number | string;
    consumeOnComplete: boolean;
}
export interface WorkflowStep {
    id: string;
    order: number;
    name: string;
    type: StepType;
    requiredComponents: RequiredComponent[];
    conditionalComponents?: ConditionalConsumption[];
    estimatedDuration: number;
    instructions?: string;
    validationRules?: Record<string, any>;
}
export interface Workflow {
    id: string;
    name: string;
    version: number;
    productLine: ProductLine;
    description?: string;
    steps: WorkflowStep[];
    isActive: boolean;
    isDefault: boolean;
    createdAt: Date;
    createdBy?: string;
    updatedAt: Date;
    updatedBy?: string;
    status?: WorkflowStatus;
    documentation?: string;
    tags?: string[];
}
export interface CreateWorkflowDTO {
    name: string;
    productLine: ProductLine;
    description?: string;
    steps: WorkflowStep[];
    isDefault?: boolean;
}
export interface UpdateWorkflowDTO {
    name?: string;
    description?: string;
    steps?: WorkflowStep[];
    isActive?: boolean;
    isDefault?: boolean;
}
export interface WorkflowFilters {
    productLine?: ProductLine;
    isActive?: boolean;
}
export interface ValidationError {
    type: string;
    message: string;
    stepId?: string;
}
export interface ValidationWarning {
    type: string;
    message: string;
    stepId?: string;
}
export interface WorkflowValidationResult {
    valid: boolean;
    errors: ValidationError[];
    warnings: ValidationWarning[];
}
export interface PreviewConsumptionRequest {
    parameters?: Record<string, any>;
}
export interface ComponentConsumption {
    componentId: string;
    componentName: string;
    componentSku: string;
    plannedQuantity: number;
    availableStock: number;
    sufficient: boolean;
    stepIndex: number;
    stepName: string;
}
export interface PreviewConsumptionResponse {
    totalComponents: ComponentConsumption[];
    hasSufficientInventory: boolean;
    insufficientComponents: string[];
}
export interface ValidateResourcesRequest {
    batchSize?: number;
}
export interface ValidateResourcesResponse {
    available: boolean;
    components: Array<{
        componentId: string;
        required: number;
        available: number;
        shortfall: number;
    }>;
    maxBatchSize: number;
}
export interface ConsumptionReportRequest {
    dateFrom?: string;
    dateTo?: string;
    componentId?: string;
    strapUid?: string;
}
export interface ConsumptionReportEntry {
    componentId: string;
    componentName: string;
    plannedQuantity: number;
    actualQuantity: number;
    variance: number;
    variancePercent: number;
    strapCount: number;
}
export interface ConsumptionReportResponse {
    summary: {
        totalPlanned: number;
        totalActual: number;
        overallVariancePercent: number;
    };
    byComponent: ConsumptionReportEntry[];
    timeline?: Array<{
        date: string;
        planned: number;
        actual: number;
    }>;
}
export interface ConsumptionOverride {
    componentId: string;
    actualQuantity: number;
    reason: string;
}
export interface AdvanceStrapRequest {
    notes?: string;
    consumptionOverrides?: ConsumptionOverride[];
}
export interface StepSnapshot {
    stepIndex: number;
    stepName: string;
    timestamp: Date;
    inventoryState: Record<string, number>;
    strapState: {
        currentStepIndex: number;
        status: string;
        components: any[];
        pcbAssigned: boolean;
    };
    performanceMetrics: {
        executionTime: number;
        complexityScore: number;
    };
}
export interface DryRunRequest {
    testData?: any;
    parameters?: Record<string, any>;
}
export interface DryRunResult {
    success: boolean;
    executionTrace: StepSnapshot[];
    totalExecutionTime: number;
    errors: string[];
    warnings: string[];
    performanceAnalysis: {
        bottlenecks: Array<{
            stepIndex: number;
            reason: string;
            executionTime: number;
        }>;
        estimatedTotalTime: number;
    };
}
export interface TestDataRequest {
    scenario: 'normal' | 'edge-case' | 'error';
    parameters?: Record<string, any>;
}
export interface TestDataResult {
    components: Array<{
        id: string;
        sku: string;
        name: string;
        currentStock: number;
    }>;
    strap: {
        uid?: string;
        productLine: ProductLine;
        parameters?: Record<string, any>;
    };
    parameters: Record<string, any>;
}
export interface ValidationHistoryEntry {
    id: string;
    workflowId: string;
    workflowVersion: number;
    validationType: string;
    result: 'passed' | 'failed' | 'warning';
    errorCount: number;
    warningCount: number;
    performedAt: Date;
    performedBy: string;
    performedByName?: string;
}
export interface ValidationHistoryFilters {
    limit?: number;
    offset?: number;
    status?: 'passed' | 'failed' | 'warning';
    validationType?: string;
}
export declare enum WorkflowStatus {
    Draft = "Draft",
    Published = "Published",
    Archived = "Archived"
}
export interface WorkflowLibraryFields {
    status: WorkflowStatus;
    documentation?: string;
    tags: string[];
}
export interface WorkflowLibraryFilters {
    productLine?: ProductLine;
    status?: WorkflowStatus;
    searchQuery?: string;
    tags?: string[];
}
export interface WorkflowAnalytics {
    workflowId: string;
    workflowName: string;
    workflowVersion: number;
    totalStraps: number;
    completedStraps: number;
    inProgressStraps: number;
    successRate: number;
    averageCompletionTime?: number;
    lastUsed?: Date;
}
export interface WorkflowVersion {
    id: string;
    name: string;
    version: number;
    status: WorkflowStatus;
    createdAt: Date;
    createdBy: string;
    createdByName?: string;
    description?: string;
    isActive: boolean;
}
export interface WorkflowExport {
    workflow: Workflow & WorkflowLibraryFields;
    exportedAt: Date;
    exportedBy: string;
    exportedByName?: string;
    version: string;
}
export interface AnalyticsTimeRange {
    from?: Date;
    to?: Date;
    preset?: 'last30days' | 'last60days' | 'last90days' | 'alltime';
}
//# sourceMappingURL=workflow.d.ts.map