/**
 * Workflow Type Definitions
 * Story 3.1: Workflow Data Model and Engine
 */

// Step Types (AC #2)
export enum StepType {
  Action = 'Action',
  QualityGate = 'QualityGate',
  PCBAssignment = 'PCBAssignment',
}

// Legacy Product Line Enum (for existing workflow compatibility)
// New code should use ProductLine entity from productLine.ts
export enum ProductLine {
  Respiration = 'Respiration',
  Blast = 'Blast',
  Internal = 'Internal',
}

// Required Component for workflow steps (AC #5)
// Story 3.3: Enhanced with formula and conditional support
export interface RequiredComponent {
  componentId: string;
  quantity: number | string; // Can be numeric value or formula expression
  consumeOnComplete: boolean;
}

// Story 3.3: Conditional Consumption (AC #2)
export interface ConditionalConsumption {
  condition: string; // Expression that evaluates to boolean
  componentId: string;
  quantity: number | string; // Can be numeric value or formula expression
  consumeOnComplete: boolean;
}

// Workflow Step Definition (AC #1)
// Story 3.3: Enhanced with conditional components
export interface WorkflowStep {
  id: string;
  order: number;
  name: string;
  type: StepType;
  requiredComponents: RequiredComponent[];
  conditionalComponents?: ConditionalConsumption[]; // Story 3.3: AC #2
  estimatedDuration: number; // in minutes
  instructions?: string;
  validationRules?: Record<string, any>;
}

// Size configuration for workflows (different from ProductLine SizeOption)
export enum WorkflowSizeOption {
  NoSizes = 'NO_SIZES',      // One size fits all
  Standard = 'STANDARD',      // S, M, L
  Extended = 'EXTENDED',      // XS, S, M, L, XL
  Custom = 'CUSTOM'          // Custom sizes defined in customSizes
}

/** @deprecated Use WorkflowSizeOption instead */
export const SizeOption = WorkflowSizeOption;

export interface SizeConfiguration {
  option: WorkflowSizeOption;
  customSizes?: string[];  // Only used when option is CUSTOM
}

// Workflow Model (AC #1, #3)
// Story 3.5: Extended with library management fields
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
  // Story 3.5: Library management fields
  status?: WorkflowStatus;
  documentation?: string;
  tags?: string[];
  // Size configuration for this workflow
  sizeConfiguration?: SizeConfiguration;
}

// DTOs for API operations
export interface CreateWorkflowDTO {
  name: string;
  productLine: ProductLine;
  productLineId?: string; // Reference to ProductLine entity - sizes inherited from here
  description?: string;
  steps: WorkflowStep[];
  isDefault?: boolean;
  /** @deprecated Use productLineId instead - sizes are inherited from product line */
  sizeConfiguration?: SizeConfiguration;
}

export interface UpdateWorkflowDTO {
  name?: string;
  description?: string;
  steps?: WorkflowStep[];
  isActive?: boolean;
  isDefault?: boolean;
  productLineId?: string; // Reference to ProductLine entity - sizes inherited from here
  /** @deprecated Use productLineId instead - sizes are inherited from product line */
  sizeConfiguration?: SizeConfiguration;
}

export interface WorkflowFilters {
  productLine?: ProductLine;
  isActive?: boolean;
}

// Validation Types (Story 3.2 - AC #4)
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

// Story 3.3: Resource Consumption API Types

// Preview Consumption Request/Response (AC #3)
export interface PreviewConsumptionRequest {
  parameters?: Record<string, any>; // For parameterized workflows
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
  insufficientComponents: string[]; // Component IDs
}

// Validate Resources Request/Response (AC #4)
export interface ValidateResourcesRequest {
  batchSize?: number; // Optional: validate for multiple straps
}

export interface ValidateResourcesResponse {
  available: boolean;
  components: Array<{
    componentId: string;
    componentName: string;
    required: number;
    available: number;
    shortfall: number;
  }>;
  maxBatchSize: number; // How many straps can be made with current inventory
}

// Consumption Report Request/Response (AC #7)
export interface ConsumptionReportRequest {
  dateFrom?: string; // ISO date
  dateTo?: string; // ISO date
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

// Consumption Override (AC #6)
export interface ConsumptionOverride {
  componentId: string;
  actualQuantity: number;
  reason: string;
}

// Update existing AdvanceStrapRequest to include consumption overrides
export interface AdvanceStrapRequest {
  notes?: string;
  consumptionOverrides?: ConsumptionOverride[];
}

// Story 3.4: Workflow Validation and Testing Types

// Dry-Run Types (AC #2, #4)
export interface StepSnapshot {
  stepIndex: number;
  stepName: string;
  timestamp: Date;
  inventoryState: Record<string, number>; // componentId -> quantity
  strapState: {
    currentStepIndex: number;
    status: string;
    components: any[];
    pcbAssigned: boolean;
  };
  performanceMetrics: {
    executionTime: number; // milliseconds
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

// Test Data Generation Types (AC #3)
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

// Validation History Types (AC #7)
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

// Story 3.5: Workflow Library Management Types

// Workflow Status (AC #3)
export enum WorkflowStatus {
  Draft = 'Draft',
  Published = 'Published',
  Archived = 'Archived',
}

// Extend Workflow interface with library management fields (AC #3, #7)
export interface WorkflowLibraryFields {
  status: WorkflowStatus;
  documentation?: string;
  tags: string[];
}

// Workflow Library Filters (AC #1, #4)
export interface WorkflowLibraryFilters {
  productLine?: ProductLine;
  status?: WorkflowStatus;
  searchQuery?: string;
  tags?: string[];
}

// Workflow Analytics (AC #5)
export interface WorkflowAnalytics {
  workflowId: string;
  workflowName: string;
  workflowVersion: number;
  totalStraps: number;
  completedStraps: number;
  inProgressStraps: number;
  successRate: number; // percentage (0-100)
  averageCompletionTime?: number; // minutes
  lastUsed?: Date;
}

// Workflow Version History (AC #2)
// Story 5.5: Enhanced with updatedAt, updatedBy for AC #6
export interface WorkflowVersion {
  id: string;
  name: string;
  version: number;
  status: WorkflowStatus;
  createdAt: Date;
  createdBy: string;
  createdByName?: string;
  updatedAt: Date;
  updatedBy?: string;
  updatedByName?: string;
  description?: string;
  changeSummary?: string;  // Story 5.5: Change summary for each version
  isActive: boolean;
}

// Workflow Export Format (AC #6)
export interface WorkflowExport {
  workflow: Workflow & WorkflowLibraryFields;
  exportedAt: Date;
  exportedBy: string;
  exportedByName?: string;
  version: string; // export format version (e.g., "1.0")
}

// Analytics Time Range Filter (AC #5)
export interface AnalyticsTimeRange {
  from?: Date;
  to?: Date;
  preset?: 'last30days' | 'last60days' | 'last90days' | 'alltime';
}

// Story 5.5: Workflow Versioning and Copying Types

/** Request body for copy workflow endpoint (AC #4, #5) */
export interface CopyWorkflowRequest {
  name: string;  // Required: new workflow name
  productLineId?: string;  // Optional: assign to different product line
}

/** Response from workflow comparison endpoint (AC #7) */
export interface WorkflowComparison {
  workflow1: { id: string; name: string; version: number };
  workflow2: { id: string; name: string; version: number };
  differences: WorkflowDiff[];
  summary: {
    totalChanges: number;
    added: number;
    removed: number;
    modified: number;
  };
}

/** Individual difference between two workflow versions */
export interface WorkflowDiff {
  field: string;  // e.g., "steps[2].name", "tags", "sizeConfiguration.option"
  changeType: 'added' | 'removed' | 'modified';
  workflow1Value: unknown;
  workflow2Value: unknown;
  stepIndex?: number;  // If diff is within a step, include step index
}
