/**
 * Production Metrics Type Definitions
 * Story 4.5.2: Dashboard & Production Page Enhancements
 */
/**
 * Production metrics for a single workflow
 * AC #4, #5, #7, #8
 */
export interface WorkflowProductionMetrics {
    workflowId: string;
    workflowName: string;
    productLine: string;
    planningBucketCount: number;
    inProductionCount: number;
    completedCount?: number;
}
/**
 * Response type for production metrics endpoint
 * AC #4, #5, #6
 */
export interface ProductionMetricsResponse {
    metrics: WorkflowProductionMetrics[];
    timestamp: Date;
}
/**
 * Completed inventory item
 * AC #1, #2
 */
export interface CompletedInventoryItem {
    uid: string;
    productType: string;
    completedAt: Date;
    components: any;
    size?: string;
    workflowId: string;
    workflowName: string;
}
/**
 * Completed inventory query filters
 * AC #3
 */
export interface CompletedInventoryFilters {
    productType?: string;
    startDate?: Date;
    endDate?: Date;
    searchQuery?: string;
    page?: number;
    limit?: number;
}
/**
 * Completed inventory response with pagination
 * AC #3, #9
 */
export interface CompletedInventoryResponse {
    items: CompletedInventoryItem[];
    total: number;
    page: number;
    limit: number;
}
//# sourceMappingURL=production.d.ts.map