import { z } from 'zod';

/**
 * Story 4.5.4: Standing Inventory validation schemas
 * AC #6: System supports configurable tracking: per size (S/M/L/XL) OR total across all sizes
 * AC #8, #10: Modal dialog allows setting current count and target count
 */

export const TrackingMode = z.enum(['TOTAL', 'PER_SIZE']);

// Create standing inventory schema
export const createStandingInventorySchema = z.object({
  body: z.object({
    productLine: z.string().min(1, 'Product line is required'),
    targetCount: z.number().int().positive('Target count must be a positive integer'),
    trackingMode: TrackingMode,
    size: z.string().min(1).max(10).optional(), // Size is conditional based on trackingMode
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
  )
});

// Update standing inventory counts schema
export const updateStandingInventorySchema = z.object({
  body: z.object({
    currentCount: z.number().int().min(0, 'Current count must be non-negative').optional(),
    targetCount: z.number().int().positive('Target count must be a positive integer').optional(),
    reason: z.string().optional()
  }).refine(
    // At least one count must be provided
    (data) => data.currentCount !== undefined || data.targetCount !== undefined,
    {
      message: 'At least one of currentCount or targetCount must be provided'
    }
  )
});

// Adjust inventory count by delta schema
export const adjustInventorySchema = z.object({
  body: z.object({
    delta: z.number().int().refine(val => val !== 0, 'Delta cannot be zero'),
    reason: z.string().min(1, 'Reason is required for adjustments')
  })
});

// Get all standing inventory query schema
export const getAllStandingInventorySchema = z.object({
  query: z.object({
    productLine: z.string().optional(),
    isActive: z.string().transform(val => val === 'true').optional()
  })
});

// Type exports for use in controllers
export type CreateStandingInventoryInput = z.infer<typeof createStandingInventorySchema>['body'];
export type UpdateStandingInventoryInput = z.infer<typeof updateStandingInventorySchema>['body'];
export type AdjustInventoryInput = z.infer<typeof adjustInventorySchema>['body'];
export type GetAllStandingInventoryQuery = z.infer<typeof getAllStandingInventorySchema>['query'];