/**
 * Workflow Validation Schemas
 * Story 3.1: Workflow Data Model and Engine
 * AC #1, #2, #6 - Workflow validation with step types and parameterization
 */

import { z } from 'zod';

// Step Type Enum (AC #2)
export const StepTypeSchema = z.enum([
  'Action',
  'QualityGate',
  'PCBAssignment',
]);

// Product Line Enum
export const ProductLineSchema = z.enum([
  'Respiration',
  'Blast',
  'Internal',
]);

// Size Option Enum
export const SizeOptionSchema = z.enum([
  'NO_SIZES',
  'STANDARD',
  'EXTENDED',
  'CUSTOM',
]);

// Size Configuration Schema
export const SizeConfigurationSchema = z.object({
  option: SizeOptionSchema,
  customSizes: z.array(z.string()).optional(),
}).refine(
  (data) => {
    // If custom option is selected, customSizes must have at least one item
    if (data.option === 'CUSTOM' && (!data.customSizes || data.customSizes.length === 0)) {
      return false;
    }
    // If not custom, customSizes should be empty or undefined
    if (data.option !== 'CUSTOM' && data.customSizes && data.customSizes.length > 0) {
      return false;
    }
    return true;
  },
  {
    message: 'Custom sizes are required when using CUSTOM option and should be empty for other options',
  }
);

// Required Component Schema (AC #5)
// Story 3.3: Enhanced to support formulas
export const RequiredComponentSchema = z.object({
  componentId: z.string().uuid('Component ID must be a valid UUID'),
  quantity: z.union([
    z.number().positive('Quantity must be greater than 0'),
    z.string().min(1, 'Formula cannot be empty'),
  ]),
  consumeOnComplete: z.boolean(),
});

// Story 3.3: Conditional Consumption Schema (AC #2)
export const ConditionalConsumptionSchema = z.object({
  condition: z.string().min(1, 'Condition expression is required'),
  componentId: z.string().uuid('Component ID must be a valid UUID'),
  quantity: z.union([
    z.number().positive('Quantity must be greater than 0'),
    z.string().min(1, 'Formula cannot be empty'),
  ]),
  consumeOnComplete: z.boolean(),
});

// Workflow Step Schema (AC #1)
// Story 3.3: Enhanced with conditional components
export const WorkflowStepSchema = z.object({
  id: z.string().min(1, 'Step ID is required'),
  order: z.number().int().min(0, 'Step order must be >= 0'),
  name: z.string().min(1, 'Step name is required'),
  type: StepTypeSchema,
  requiredComponents: z.array(RequiredComponentSchema).default([]),
  conditionalComponents: z.array(ConditionalConsumptionSchema).optional(),
  estimatedDuration: z.number().min(0, 'Estimated duration must be >= 0'),
  instructions: z.string().optional(),
  validationRules: z.record(z.any()).optional(),
});

// Create Workflow Schema
export const CreateWorkflowSchema = z
  .object({
    name: z.string().min(1, 'Workflow name is required'),
    productLine: ProductLineSchema,
    productLineId: z.string().uuid('Product Line ID must be a valid UUID').optional(),
    description: z.string().optional(),
    documentation: z.string().optional(),
    tags: z.array(z.string()).optional(),
    steps: z.array(WorkflowStepSchema).min(1, 'At least one step is required'),
    isDefault: z.boolean().optional().default(false),
    /** @deprecated Use productLineId instead - sizes are inherited from product line */
    sizeConfiguration: SizeConfigurationSchema.optional(),
  })
  .refine(
    (data) => {
      // Validate that steps have sequential order starting from 0
      const orders = data.steps.map((s) => s.order).sort((a, b) => a - b);
      for (let i = 0; i < orders.length; i++) {
        if (orders[i] !== i) {
          return false;
        }
      }
      return true;
    },
    {
      message: 'Step order must be sequential starting from 0 (0, 1, 2, ...)',
      path: ['steps'],
    }
  );

// Update Workflow Schema
export const UpdateWorkflowSchema = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  steps: z.array(WorkflowStepSchema).min(1).optional(),
  isActive: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  productLineId: z.string().uuid('Product Line ID must be a valid UUID').optional(),
  /** @deprecated Use productLineId instead - sizes are inherited from product line */
  sizeConfiguration: SizeConfigurationSchema.optional(),
});

// Workflow Query Schema
export const WorkflowQuerySchema = z.object({
  productLine: ProductLineSchema.optional(),
  isActive: z
    .string()
    .transform((val) => val === 'true')
    .pipe(z.boolean())
    .optional(),
});

// Workflow ID Param Schema
export const WorkflowIdParamSchema = z.object({
  id: z.string().uuid('Workflow ID must be a valid UUID'),
});

// Story 3.3: Resource Consumption Schemas

// Preview Consumption Schema (AC #3)
export const PreviewConsumptionSchema = z.object({
  parameters: z.record(z.any()).optional(),
});

// Validate Resources Schema (AC #4)
export const ValidateResourcesSchema = z.object({
  batchSize: z.number().int().positive().optional(),
});

// Consumption Report Query Schema (AC #7)
export const ConsumptionReportQuerySchema = z.object({
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  componentId: z.string().uuid().optional(),
  strapUid: z.string().optional(),
});

// Consumption Override Schema (AC #6)
export const ConsumptionOverrideSchema = z.object({
  componentId: z.string().uuid('Component ID must be a valid UUID'),
  actualQuantity: z.number().nonnegative('Actual quantity must be >= 0'),
  reason: z.string().min(1, 'Reason is required for consumption override'),
});

// Advance Strap Request Schema (updated for AC #6)
export const AdvanceStrapSchema = z.object({
  notes: z.string().optional(),
  consumptionOverrides: z.array(ConsumptionOverrideSchema).optional(),
});

// Story 3.4: Validation and Testing Schemas

// Dry-Run Request Schema (AC #2, #4)
export const DryRunRequestSchema = z.object({
  testData: z.any().optional(),
  parameters: z.record(z.any()).optional(),
});

// Test Data Request Schema (AC #3)
export const TestDataRequestSchema = z.object({
  scenario: z.enum(['normal', 'edge-case', 'error']),
  parameters: z.record(z.any()).optional(),
});

// Validate Workflow Request Schema (AC #2)
export const ValidateWorkflowRequestSchema = z.object({
  steps: z.array(WorkflowStepSchema).min(1, 'At least one step is required'),
});

// Validation History Query Schema (AC #7)
// Uses coerce to handle both undefined and string query parameters
export const ValidationHistoryQuerySchema = z.object({
  limit: z.coerce.number().int().positive().max(100).optional(),
  offset: z.coerce.number().int().nonnegative().optional(),
  status: z.enum(['passed', 'failed', 'warning']).optional(),
  validationType: z.string().optional(),
});

// Story 3.5: Workflow Library Management Schemas

// Workflow Status Enum (AC #3)
export const WorkflowStatusSchema = z.enum(['Draft', 'Published', 'Archived']);

// Workflow Library Filters Schema (AC #1, #4)
export const WorkflowLibraryFiltersSchema = z.object({
  productLine: ProductLineSchema.optional(),
  status: WorkflowStatusSchema.optional(),
  searchQuery: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

// Workflow Export Schema (AC #6)
export const WorkflowExportSchema = z.object({
  workflow: z.object({
    id: z.string().uuid(),
    name: z.string(),
    version: z.number().int().positive(),
    productLine: ProductLineSchema,
    description: z.string().optional(),
    steps: z.array(WorkflowStepSchema),
    status: WorkflowStatusSchema,
    documentation: z.string().optional(),
    tags: z.array(z.string()),
    isActive: z.boolean(),
    isDefault: z.boolean(),
    createdAt: z.date().or(z.string().datetime()),
    updatedAt: z.date().or(z.string().datetime()),
    createdBy: z.string().optional(),
    updatedBy: z.string().optional(),
  }),
  exportedAt: z.date().or(z.string().datetime()),
  exportedBy: z.string(),
  exportedByName: z.string().optional(),
  version: z.string(),
});

// Workflow Import Schema (AC #6)
// Security: validates structure and content before import
export const WorkflowImportSchema = WorkflowExportSchema.refine(
  (data) => {
    // Validate export format version
    if (data.version !== '1.0') {
      return false;
    }
    // Validate all tags are strings (prevent JSONB injection)
    if (data.workflow.tags) {
      return data.workflow.tags.every((tag) => typeof tag === 'string');
    }
    return true;
  },
  {
    message: 'Invalid workflow export format or version',
  }
);

// Analytics Time Range Schema (AC #5)
export const AnalyticsTimeRangeSchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  preset: z.enum(['last30days', 'last60days', 'last90days', 'alltime']).optional(),
});

// Rollback Request Schema (AC #2)
export const RollbackRequestSchema = z.object({
  targetVersion: z.number().int().positive('Target version must be a positive integer'),
});

// Component Search Request Schema (AC #4)
export const ComponentSearchSchema = z.object({
  componentId: z.string().uuid('Component ID must be a valid UUID'),
});

// Story 5.5: Copy Workflow Request Schema (AC #4, #5)
export const CopyWorkflowSchema = z.object({
  name: z.string().min(1, 'Workflow name is required').max(255, 'Workflow name is too long'),
  productLineId: z.string().uuid('Product Line ID must be a valid UUID').optional(),
});

// Story 5.5: Compare Versions Params Schema (AC #7)
export const CompareVersionsParamsSchema = z.object({
  id: z.string().uuid('Workflow ID must be a valid UUID'),
  otherId: z.string().uuid('Other Workflow ID must be a valid UUID'),
});

// Export types inferred from schemas
export type CreateWorkflowInput = z.infer<typeof CreateWorkflowSchema>;
export type UpdateWorkflowInput = z.infer<typeof UpdateWorkflowSchema>;
export type WorkflowQueryInput = z.infer<typeof WorkflowQuerySchema>;
export type PreviewConsumptionInput = z.infer<typeof PreviewConsumptionSchema>;
export type ValidateResourcesInput = z.infer<typeof ValidateResourcesSchema>;
export type ConsumptionReportQueryInput = z.infer<typeof ConsumptionReportQuerySchema>;
export type ConsumptionOverrideInput = z.infer<typeof ConsumptionOverrideSchema>;
export type AdvanceStrapInput = z.infer<typeof AdvanceStrapSchema>;
export type DryRunRequestInput = z.infer<typeof DryRunRequestSchema>;
export type TestDataRequestInput = z.infer<typeof TestDataRequestSchema>;
export type ValidateWorkflowRequestInput = z.infer<typeof ValidateWorkflowRequestSchema>;
export type ValidationHistoryQueryInput = z.infer<typeof ValidationHistoryQuerySchema>;
export type WorkflowLibraryFiltersInput = z.infer<typeof WorkflowLibraryFiltersSchema>;
export type WorkflowExportInput = z.infer<typeof WorkflowExportSchema>;
export type AnalyticsTimeRangeInput = z.infer<typeof AnalyticsTimeRangeSchema>;
export type RollbackRequestInput = z.infer<typeof RollbackRequestSchema>;
export type ComponentSearchInput = z.infer<typeof ComponentSearchSchema>;
export type CopyWorkflowInput = z.infer<typeof CopyWorkflowSchema>;
export type CompareVersionsParamsInput = z.infer<typeof CompareVersionsParamsSchema>;
