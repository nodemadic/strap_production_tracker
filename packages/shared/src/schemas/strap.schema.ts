/**
 * Strap Validation Schemas
 * Story 4.2: Strap Creation and Initialization
 *
 * Shared between frontend form validation and backend request validation
 */

import { z } from 'zod';
import { StrapPriorityValues } from '../validators';

// Strap Size values for Zod schema
const StrapSizeValues = ['S', 'M', 'L', 'N/A'] as const;

// Strap Creation Schema (AC: 1, 2, 3, 5, 6, 7)
export const StrapCreateSchema = z.object({
  workflowId: z.string().uuid({ message: 'Valid workflow ID is required' }),
  priority: z.enum(StrapPriorityValues).optional().default('Normal'),
  orderId: z.string().uuid({ message: 'Valid order ID is required' }).optional(),
  notes: z.string().max(1000, { message: 'Notes must not exceed 1000 characters' }).optional(),
  size: z.enum(StrapSizeValues).optional(), // Story 4.5.3: Optional size field
});

// Batch Strap Creation Schema (AC: 4, 5)
export const StrapCreateBatchSchema = z.object({
  workflowId: z.string().uuid({ message: 'Valid workflow ID is required' }),
  quantity: z.coerce.number()
    .int({ message: 'Quantity must be an integer' })
    .min(1, { message: 'Quantity must be at least 1' })
    .max(100, { message: 'Quantity cannot exceed 100' }),
  priority: z.enum(StrapPriorityValues).optional().default('Normal'),
  orderId: z.string().uuid({ message: 'Valid order ID is required' }).optional(),
  notes: z.string().max(1000, { message: 'Notes must not exceed 1000 characters' }).optional(),
  size: z.enum(StrapSizeValues).optional(), // Story 4.5.3: Optional size field
});

// Export type inference for TypeScript
export type StrapCreateInput = z.infer<typeof StrapCreateSchema>;
export type StrapCreateBatchInput = z.infer<typeof StrapCreateBatchSchema>;

// Story 4.3: PCB Assignment Schemas
export const PCBAssignmentSchema = z.object({
  pcbSerialNumber: z.string().regex(/^[0-9]{6}$/, 'Serial must be 6 digits'),
  notes: z.string().optional(),
  forceScrap: z.boolean().optional(),
  scrapReason: z.string().min(1).optional()
}).refine(
  (data) => !data.forceScrap || data.scrapReason,
  { message: 'Scrap reason required when force scrap is true', path: ['scrapReason'] }
);

export const BulkPCBAssignmentSchema = z.object({
  assignments: z.array(z.object({
    strapUid: z.string(),
    pcbSerialNumber: z.string().regex(/^[0-9]{6}$/)
  })).min(1).max(100)
}).refine(
  (data) => {
    const serials = data.assignments.map(a => a.pcbSerialNumber);
    const uniqueSerials = new Set(serials);
    return uniqueSerials.size === serials.length;
  },
  (data) => {
    // Build detailed error message listing all duplicates
    const serialCounts = new Map<string, number>();
    data.assignments.forEach(a => {
      serialCounts.set(a.pcbSerialNumber, (serialCounts.get(a.pcbSerialNumber) || 0) + 1);
    });

    const duplicates = Array.from(serialCounts.entries())
      .filter(([_, count]) => count > 1)
      .map(([serial, count]) => `${serial} (${count} times)`)
      .join(', ');

    return {
      message: `Duplicate PCB serial numbers detected: ${duplicates}`,
      path: ['assignments']
    };
  }
);

export type PCBAssignmentInput = z.infer<typeof PCBAssignmentSchema>;
export type BulkPCBAssignmentInput = z.infer<typeof BulkPCBAssignmentSchema>;

// Story 4.4: Production Step Execution - Frontend Validation Schemas

// Step completion schema (AC: 1, 3)
export const StepCompletionSchema = z.object({
  notes: z.string().max(500, 'Notes must not exceed 500 characters').optional(),
  consumptionOverrides: z.record(
    z.string(),
    z.number().int().positive('Override quantity must be positive')
  ).optional(),
});

// Block strap schema (AC: 4)
export const BlockStrapSchema = z.object({
  reason: z.string().min(1, 'Reason is required').max(500, 'Reason must not exceed 500 characters'),
});

// Unblock strap schema (AC: 4)
export const UnblockStrapSchema = z.object({
  notes: z.string().min(1, 'Notes are required').max(500, 'Notes must not exceed 500 characters'),
});

// Skip step schema (AC: 5)
export const SkipStepSchema = z.object({
  reason: z.string().min(1, 'Reason is required').max(500, 'Reason must not exceed 500 characters'),
});

// Undo step schema (AC: 6)
export const UndoStepSchema = z.object({
  reason: z.string().min(1, 'Reason is required').max(500, 'Reason must not exceed 500 characters'),
});

// Export type inference for TypeScript
export type StepCompletionInput = z.infer<typeof StepCompletionSchema>;
export type BlockStrapInput = z.infer<typeof BlockStrapSchema>;
export type UnblockStrapInput = z.infer<typeof UnblockStrapSchema>;
export type SkipStepInput = z.infer<typeof SkipStepSchema>;
export type UndoStepInput = z.infer<typeof UndoStepSchema>;

// Story 4.5: Strap Completion and Inventory Entry - Frontend Validation Schemas

// Complete strap schema (AC: 2)
export const CompleteStrapSchema = z.object({
  qualityCheckConfirmed: z.literal(true, {
    errorMap: () => ({ message: 'Quality check must be confirmed to complete strap' }),
  }),
  verifiedBy: z.string().uuid('Invalid user ID format'),
  notes: z.string().max(1000, 'Completion notes must not exceed 1000 characters').optional(),
});

// Quarantine strap schema (AC: 7)
export const QuarantineStrapSchema = z.object({
  reason: z.enum(['Quality Issue', 'Component Defect', 'PCB Failure', 'Other'], {
    errorMap: () => ({ message: 'Please select a quarantine reason' }),
  }),
  issueDescription: z.string()
    .min(1, 'Issue description is required')
    .max(1000, 'Issue description must not exceed 1000 characters'),
  quarantinedBy: z.string().uuid('Invalid user ID format'),
  salvagedPcb: z.boolean().optional(),
});

// Export type inference for TypeScript
export type CompleteStrapInput = z.infer<typeof CompleteStrapSchema>;
export type QuarantineStrapInput = z.infer<typeof QuarantineStrapSchema>;

// Story 4.6: Scrap and Salvage Operations - Frontend Validation Schemas

// Scrap strap schema (AC #1, #2, #4)
export const ScrapStrapSchema = z.object({
  reason: z.enum([
    'DefectiveComponent',
    'AssemblyError',
    'QualityFailure',
    'Damaged',
    'IncorrectParts',
    'FiberIssue',
    'PCBFailure',
    'Other',
  ], {
    errorMap: () => ({ message: 'Please select a scrap reason' }),
  }),
  salvagePCB: z.boolean(),
  salvageComponents: z.array(z.string().uuid()).optional(),
  notes: z.string().max(500, 'Notes must not exceed 500 characters').optional(),
});

// Bulk scrap schema (AC #6)
export const BulkScrapSchema = z.object({
  strapUids: z.array(z.string())
    .min(1, 'At least one strap UID is required')
    .max(50, 'Cannot scrap more than 50 straps at once'),
  reason: z.enum([
    'DefectiveComponent',
    'AssemblyError',
    'QualityFailure',
    'Damaged',
    'IncorrectParts',
    'FiberIssue',
    'PCBFailure',
    'Other',
  ], {
    errorMap: () => ({ message: 'Please select a scrap reason' }),
  }),
  salvagePCB: z.boolean(),
  notes: z.string().max(500, 'Notes must not exceed 500 characters').optional(),
});

// Unscrap schema (AC #7)
export const UnscrapStrapSchema = z.object({
  reason: z.string()
    .min(1, 'Reason is required')
    .max(500, 'Reason must not exceed 500 characters'),
});

// Export type inference for TypeScript
export type ScrapStrapInput = z.infer<typeof ScrapStrapSchema>;
export type BulkScrapInput = z.infer<typeof BulkScrapSchema>;
export type UnscrapStrapInput = z.infer<typeof UnscrapStrapSchema>;
