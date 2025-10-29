/**
 * Strap Validation Schemas
 * Story 4.2: Strap Creation and Initialization
 *
 * Shared between frontend form validation and backend request validation
 */

import { z } from 'zod';
import { StrapPriority } from '../types/strap';

// Strap Creation Schema (AC: 1, 2, 3, 5, 6, 7)
export const StrapCreateSchema = z.object({
  workflowId: z.string().uuid({ message: 'Valid workflow ID is required' }),
  priority: z.nativeEnum(StrapPriority).optional().default(StrapPriority.Normal),
  orderId: z.string().uuid({ message: 'Valid order ID is required' }).optional(),
  notes: z.string().max(1000, { message: 'Notes must not exceed 1000 characters' }).optional(),
});

// Batch Strap Creation Schema (AC: 4, 5)
export const StrapCreateBatchSchema = z.object({
  workflowId: z.string().uuid({ message: 'Valid workflow ID is required' }),
  quantity: z.coerce.number()
    .int({ message: 'Quantity must be an integer' })
    .min(1, { message: 'Quantity must be at least 1' })
    .max(100, { message: 'Quantity cannot exceed 100' }),
  priority: z.nativeEnum(StrapPriority).optional().default(StrapPriority.Normal),
  orderId: z.string().uuid({ message: 'Valid order ID is required' }).optional(),
  notes: z.string().max(1000, { message: 'Notes must not exceed 1000 characters' }).optional(),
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
});

export type PCBAssignmentInput = z.infer<typeof PCBAssignmentSchema>;
export type BulkPCBAssignmentInput = z.infer<typeof BulkPCBAssignmentSchema>;
