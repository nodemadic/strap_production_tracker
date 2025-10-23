/**
 * Workflow Validation Schemas
 * Story 3.1: Workflow Data Model and Engine
 * AC #1, #2, #6 - Workflow validation with step types and parameterization
 */

import { z } from 'zod';

// Step Type Enum (AC #2)
export const StepTypeSchema = z.enum([
  'Manual',
  'ResourceConsumption',
  'QualityGate',
  'PCBAssignment',
]);

// Product Line Enum
export const ProductLineSchema = z.enum([
  'Respiration',
  'Blast',
  'Internal',
]);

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
    description: z.string().optional(),
    steps: z.array(WorkflowStepSchema).min(1, 'At least one step is required'),
    isDefault: z.boolean().optional().default(false),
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

// Validation History Query Schema (AC #7)
export const ValidationHistoryQuerySchema = z.object({
  limit: z
    .string()
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().int().positive().max(100))
    .optional(),
  offset: z
    .string()
    .transform((val) => parseInt(val, 10))
    .pipe(z.number().int().nonnegative())
    .optional(),
  status: z.enum(['passed', 'failed', 'warning']).optional(),
  validationType: z.string().optional(),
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
export type ValidationHistoryQueryInput = z.infer<typeof ValidationHistoryQuerySchema>;
