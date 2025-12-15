/**
 * Strap Validation Schemas
 * Story 4.1: Kanban Board Interface - Task 2
 */

import { z } from 'zod';

// Kanban Query Parameters Schema (AC #6)
export const kanbanFiltersSchema = z.object({
  productLine: z.enum(['Respiration', 'Blast', 'Internal']).optional(),
  dateRange: z
    .object({
      start: z.coerce.date(),
      end: z.coerce.date(),
    })
    .optional(),
  assignedTo: z.string().optional(), // Username string (not UUID)
  status: z
    .union([
      z.array(z.enum(['Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped'])),
      z.enum(['Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped']).transform(s => [s]),
    ])
    .optional(),
  priority: z.array(z.enum(['Low', 'Normal', 'High', 'Urgent'])).optional(),
  size: z.enum(['S', 'M', 'L']).optional(), // Size filter for straps
});

// Move Strap Request Schema (AC #3) - Task 3
export const moveStrapSchema = z.object({
  toStep: z.number().int().min(0),
  notes: z.string().max(500).optional(),
});

// Create Strap Schema
export const createStrapSchema = z.object({
  workflowId: z.string().uuid(),
  orderId: z.string().uuid().optional(),
  priority: z.enum(['Low', 'Normal', 'High', 'Urgent']).optional(),
  productionNotes: z.string().max(1000).optional(),
  size: z.enum(['S', 'M', 'L', 'N/A']).optional(), // Story 4.5.3: Optional size field
});

// Update Strap Schema
export const updateStrapSchema = z.object({
  status: z.enum(['Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped']).optional(),
  priority: z.enum(['Low', 'Normal', 'High', 'Urgent']).optional(),
  productionNotes: z.string().max(1000).optional(),
  assignedTo: z.string().nullable().optional(), // Username string (not UUID)
  scrapReason: z.string().max(500).optional(),
});

// Advance Step Schema
export const advanceStepSchema = z.object({
  notes: z.string().max(500).optional(),
});

// Story 4.4: Production Step Execution - Task 1

// Block Strap Schema (AC: 4)
export const blockStrapSchema = z.object({
  reason: z.string().min(1).max(500, 'Reason must not exceed 500 characters'),
});

// Unblock Strap Schema (AC: 4)
export const unblockStrapSchema = z.object({
  notes: z.string().min(1).max(500, 'Notes must not exceed 500 characters'),
});

// Skip Step Schema (AC: 5)
export const skipStepSchema = z.object({
  reason: z.string().min(1).max(500, 'Reason must not exceed 500 characters'),
});

// Undo Step Schema (AC: 6)
export const undoStepSchema = z.object({
  reason: z.string().min(1).max(500, 'Reason must not exceed 500 characters').optional().default('Undo step'),
});

// Step Notes Schema (AC: 3)
export const stepNotesSchema = z.object({
  notes: z.string().max(500, 'Notes must not exceed 500 characters').optional(),
  consumptionOverrides: z.record(z.string(), z.number().int().positive()).optional(), // Component overrides
});

// Complete Step Schema (AC: 1, 2, 3)
export const completeStepSchema = z.object({
  notes: z.string().max(500, 'Notes must not exceed 500 characters').optional(),
  consumptionOverrides: z.record(z.string(), z.number().int().positive()).optional(),
});

// Story 4.5: Strap Completion and Inventory Entry - Task 1

// Complete Strap Schema (AC: 2)
export const completeStrapSchema = z.object({
  qualityCheckConfirmed: z.literal(true, {
    errorMap: () => ({ message: 'Quality check confirmation is required to complete strap' }),
  }),
  verifiedBy: z.string().optional(), // Username string (not UUID)
  notes: z.string().max(1000, 'Completion notes must not exceed 1000 characters').optional(),
});

// Quarantine Strap Schema (AC: 7)
// Note: quarantinedBy is optional - controller falls back to authenticated username
export const quarantineStrapSchema = z.object({
  reason: z.enum(['Quality Issue', 'Component Defect', 'PCB Failure', 'Other'], {
    errorMap: () => ({ message: 'Invalid quarantine reason' }),
  }),
  issueDescription: z.string().min(1, 'Issue description is required').max(1000, 'Issue description must not exceed 1000 characters'),
  quarantinedBy: z.string().optional(), // Username string (not UUID) - optional, uses auth username if not provided
  salvagedPcb: z.boolean().optional(),
});

// Story 4.6: Scrap and Salvage Operations - Backend Validation Schemas

// Scrap Strap Schema (AC: 1, 2, 4)
export const scrapStrapSchema = z.object({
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
    errorMap: () => ({ message: 'Invalid scrap reason' }),
  }),
  salvagePCB: z.boolean(),
  salvageComponents: z.array(z.string().uuid()).optional(),
  notes: z.string().max(500, 'Notes must not exceed 500 characters').optional(),
});

// Bulk Scrap Schema (AC: 6)
export const bulkScrapSchema = z.object({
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
    errorMap: () => ({ message: 'Invalid scrap reason' }),
  }),
  salvagePCB: z.boolean(),
  notes: z.string().max(500, 'Notes must not exceed 500 characters').optional(),
});

// Unscrap Strap Schema (AC: 7)
export const unscrapStrapSchema = z.object({
  reason: z.string()
    .min(1, 'Reason is required')
    .max(500, 'Reason must not exceed 500 characters'),
});
