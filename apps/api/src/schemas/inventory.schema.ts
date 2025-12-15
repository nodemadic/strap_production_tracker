import { z } from 'zod';

/**
 * Validation schemas for inventory management endpoints
 */

// Adjustment types enum
const adjustmentTypeEnum = z.enum(['Increment', 'Decrement', 'Recount', 'Consumption']);

/**
 * Schema for single inventory adjustment
 */
export const adjustInventorySchema = z.object({
  adjustmentType: adjustmentTypeEnum,
  quantity: z.number().positive('Quantity must be a positive number'),
  reason: z.string().min(1, 'Reason is required').max(500, 'Reason must not exceed 500 characters'),
});

/**
 * Schema for bulk adjustment item
 */
export const bulkAdjustmentItemSchema = z.object({
  componentId: z.string().uuid('Invalid component ID format'),
  adjustmentType: adjustmentTypeEnum,
  quantity: z.number().positive('Quantity must be a positive number'),
  reason: z.string().min(1, 'Reason is required').max(500, 'Reason must not exceed 500 characters'),
});

/**
 * Schema for bulk inventory adjustment
 */
export const bulkAdjustmentSchema = z.object({
  adjustments: z
    .array(bulkAdjustmentItemSchema)
    .min(1, 'At least one adjustment is required')
    .max(100, 'Cannot process more than 100 adjustments at once'),
});

/**
 * Schema for creating inventory snapshot
 */
export const createSnapshotSchema = z.object({
  name: z.string().min(1, 'Snapshot name is required').max(255, 'Name must not exceed 255 characters'),
  description: z.string().max(1000, 'Description must not exceed 1000 characters').optional(),
});

/**
 * Schema for adjustment history query parameters
 */
export const adjustmentHistoryQuerySchema = z.object({
  componentId: z.string().uuid().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  username: z.string().optional(), // Username string (not UUID) - renamed from userId
  page: z.string().transform(Number).pipe(z.number().int().positive()).optional(),
  limit: z.string().transform(Number).pipe(z.number().int().positive().max(100)).optional(),
});

/**
 * Schema for inventory levels query parameters
 */
export const inventoryLevelsQuerySchema = z.object({
  category: z.string().optional(),
  lowStock: z
    .string()
    .optional()
    .transform((val) => val === 'true'),
  includeInactive: z
    .string()
    .optional()
    .transform((val) => val === 'true'),
});

// Type exports for use in controllers
export type AdjustInventoryInput = z.infer<typeof adjustInventorySchema>;
export type BulkAdjustmentInput = z.infer<typeof bulkAdjustmentSchema>;
export type CreateSnapshotInput = z.infer<typeof createSnapshotSchema>;
export type AdjustmentHistoryQuery = z.infer<typeof adjustmentHistoryQuerySchema>;
export type InventoryLevelsQuery = z.infer<typeof inventoryLevelsQuerySchema>;
