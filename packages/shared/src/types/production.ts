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
  planningBucketCount: number; // Count of straps in planning status
  inProductionCount: number; // Count of straps currently in production columns
  completedCount?: number; // Optional: total completed for this workflow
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
  productType: string; // workflow/product line name
  completedAt: Date;
  components: any; // Component snapshot
  size?: string; // If size information is available
  workflowId: string;
  workflowName: string;
  workflowVersion: number; // Version of the workflow used
  pcbSerialNumbers?: string[]; // PCB serial numbers assigned to the strap
  // Allocation tracking fields
  isAllocated?: boolean;
  allocatedToOrder?: string | null; // Order number if allocated
  allocatedToCustomer?: string | null; // Customer name if allocated
  // Story 5.7: Sign-out tracking fields
  isSignedOut?: boolean;
  signedOutBy?: string | null; // Username of borrower (not userId)
  signedOutAt?: Date | null;
  signOutReason?: string | null;
  expectedReturnDate?: Date | null;
  // Completion metrics for metrics dialog
  completionMetrics?: {
    totalDurationMs: number;
    stepDurations: Array<{
      stepIndex: number;
      stepName: string;
      durationMs: number;
      startedAt: Date;
      completedAt: Date;
    }>;
    resourcesConsumed: Array<{
      componentId: string;
      componentName: string;
      quantity: number;
    }>;
    bottleneckSteps: number[];
  };
}

/**
 * Completed inventory query filters
 * AC #3
 */
export interface CompletedInventoryFilters {
  productType?: string; // Filter by product line
  startDate?: Date; // Date range start
  endDate?: Date; // Date range end
  searchQuery?: string; // Search by UID or other fields
  size?: string; // Filter by size (S, M, L, XL, etc.)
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
