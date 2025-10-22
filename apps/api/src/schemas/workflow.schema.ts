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
export const RequiredComponentSchema = z.object({
  componentId: z.string().uuid('Component ID must be a valid UUID'),
  quantity: z.number().positive('Quantity must be greater than 0'),
  consumeOnComplete: z.boolean(),
});

// Workflow Step Schema (AC #1)
export const WorkflowStepSchema = z.object({
  id: z.string().min(1, 'Step ID is required'),
  order: z.number().int().min(0, 'Step order must be >= 0'),
  name: z.string().min(1, 'Step name is required'),
  type: StepTypeSchema,
  requiredComponents: z.array(RequiredComponentSchema).default([]),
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

// Export types inferred from schemas
export type CreateWorkflowInput = z.infer<typeof CreateWorkflowSchema>;
export type UpdateWorkflowInput = z.infer<typeof UpdateWorkflowSchema>;
export type WorkflowQueryInput = z.infer<typeof WorkflowQuerySchema>;
