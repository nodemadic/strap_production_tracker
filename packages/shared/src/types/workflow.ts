/**
 * Workflow Type Definitions
 * Story 3.1: Workflow Data Model and Engine
 */

// Step Types (AC #2)
export enum StepType {
  Manual = 'Manual',
  ResourceConsumption = 'ResourceConsumption',
  QualityGate = 'QualityGate',
  PCBAssignment = 'PCBAssignment',
}

// Product Line Enum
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

// Workflow Model (AC #1, #3)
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
}

// DTOs for API operations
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
