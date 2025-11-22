import { z } from 'zod';

/**
 * Story 4.5.4: Standing Inventory validation schemas (shared)
 * These schemas mirror the backend schemas for frontend validation
 */

export const TrackingModeSchema = z.enum(['TOTAL', 'PER_SIZE']);

// Create standing inventory schema
export const createStandingInventorySchema = z.object({
  productLine: z.string().min(1, 'Product line is required'),
  targetCount: z.number().int().positive('Target count must be a positive integer'),
  trackingMode: TrackingModeSchema,
  size: z.string().min(1).max(10).optional(),
}).refine(
  // If trackingMode is PER_SIZE, size is required
  (data) => data.trackingMode !== 'PER_SIZE' || (data.size && data.size.length > 0),
  {
    message: 'Size is required when tracking mode is PER_SIZE',
    path: ['size']
  }
).refine(
  // If trackingMode is TOTAL, size should not be provided
  (data) => data.trackingMode !== 'TOTAL' || !data.size,
  {
    message: 'Size should not be provided when tracking mode is TOTAL',
    path: ['size']
  }
);

// Update standing inventory counts schema
export const updateStandingInventorySchema = z.object({
  currentCount: z.number().int().min(0, 'Current count must be non-negative').optional(),
  targetCount: z.number().int().positive('Target count must be a positive integer').optional(),
  reason: z.string().optional()
}).refine(
  // At least one count must be provided
  (data) => data.currentCount !== undefined || data.targetCount !== undefined,
  {
    message: 'At least one of currentCount or targetCount must be provided'
  }
);

// Adjust inventory count by delta schema
export const adjustInventorySchema = z.object({
  delta: z.number().int().refine(val => val !== 0, 'Delta cannot be zero'),
  reason: z.string().min(1, 'Reason is required for adjustments')
});

// Type exports
export type CreateStandingInventoryInput = z.infer<typeof createStandingInventorySchema>;
export type UpdateStandingInventoryInput = z.infer<typeof updateStandingInventorySchema>;
export type AdjustInventoryInput = z.infer<typeof adjustInventorySchema>;