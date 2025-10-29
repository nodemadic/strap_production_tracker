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
  quantity: z.number()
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
