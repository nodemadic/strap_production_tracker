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
export interface RequiredComponent {
  componentId: string;
  quantity: number;
  consumeOnComplete: boolean;
}

// Workflow Step Definition (AC #1)
export interface WorkflowStep {
  id: string;
  order: number;
  name: string;
  type: StepType;
  requiredComponents: RequiredComponent[];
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
