/**
 * Zod validation schemas for component endpoints
 */

import { z } from 'zod';
import { ComponentCategory } from '@prisma/client';

// Component category enum schema
export const componentCategorySchema = z.nativeEnum(ComponentCategory);

// Create component schema
export const createComponentSchema = z.object({
  sku: z.string().min(1, 'SKU is required').max(100, 'SKU must be 100 characters or less'),
  name: z.string().min(1, 'Name is required').max(255, 'Name must be 255 characters or less'),
  category: componentCategorySchema,
  subCategory: z.string().max(100, 'Sub-category must be 100 characters or less').optional(),
  description: z.string().optional(),
  unitOfMeasure: z.string().min(1, 'Unit of measure is required').max(50, 'Unit of measure must be 50 characters or less').default('ea'),
  reorderThreshold: z.number().int().min(0, 'Reorder threshold must be >= 0').default(10),
  currentStock: z.number().int().min(0, 'Current stock must be >= 0').default(0).optional(),
  unitCost: z.number().min(0, 'Unit cost must be >= 0').optional(),
  compatibilityRules: z.record(z.boolean()).optional(),
  metadata: z.record(z.any()).optional(),
});

// Update component schema (all fields optional except updates can't change SKU to duplicate)
export const updateComponentSchema = z.object({
  sku: z.string().min(1).max(100).optional(),
  name: z.string().min(1).max(255).optional(),
  category: componentCategorySchema.optional(),
  subCategory: z.string().max(100).optional(),
  description: z.string().optional(),
  unitOfMeasure: z.string().min(1).max(50).optional(),
  reorderThreshold: z.number().int().min(0).optional(),
  currentStock: z.number().int().min(0).optional(),
  unitCost: z.number().min(0).optional(),
  compatibilityRules: z.record(z.boolean()).optional(),
  metadata: z.record(z.any()).optional(),
  isActive: z.boolean().optional(),
});

// Bulk import schema - single component (accepts both string/number for CSV and JSON)
export const bulkImportComponentSchema = z.object({
  sku: z.string().min(1, 'SKU is required'),
  name: z.string().min(1, 'Name is required'),
  category: z.string().refine(
    (val) => Object.values(ComponentCategory).includes(val as ComponentCategory),
    { message: 'Invalid category' }
  ),
  subCategory: z.string().optional(),
  description: z.string().optional(),
  unitOfMeasure: z.string().min(1, 'Unit of measure is required'),
  reorderThreshold: z.union([z.number(), z.string()]).refine(
    (val) => {
      const num = typeof val === 'number' ? val : parseInt(val);
      return !isNaN(num) && num >= 0;
    },
    { message: 'Reorder threshold must be a number >= 0' }
  ),
  currentStock: z.union([z.number(), z.string()]).refine(
    (val) => {
      if (val === '') return true;
      const num = typeof val === 'number' ? val : parseInt(val);
      return !isNaN(num) && num >= 0;
    },
    { message: 'Current stock must be a number >= 0' }
  ).optional(),
  unitCost: z.union([z.number(), z.string()]).refine(
    (val) => {
      if (val === '') return true;
      const num = typeof val === 'number' ? val : parseFloat(String(val));
      return !isNaN(num) && num >= 0;
    },
    { message: 'Unit cost must be a number >= 0' }
  ).optional(),
});

// Bulk import array schema - expects { components: [...] }
export const bulkImportSchema = z.object({
  components: z.array(bulkImportComponentSchema).min(1, 'At least one component is required'),
});

// Query parameters schema
export const componentQuerySchema = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).optional(),
  limit: z.string().regex(/^\d+$/).transform(Number).optional(),
  category: componentCategorySchema.optional(),
  subCategory: z.string().optional(),
  search: z.string().optional(),
  sortBy: z.enum(['name', 'sku', 'category', 'currentStock']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  lowStock: z.string().regex(/^(true|false)$/).transform((val: string) => val === 'true').optional(),
  includeInactive: z.string().regex(/^(true|false)$/).transform((val: string) => val === 'true').optional(),
});

// Type exports
export type CreateComponentInput = z.infer<typeof createComponentSchema>;
export type UpdateComponentInput = z.infer<typeof updateComponentSchema>;
export type BulkImportComponentInput = z.infer<typeof bulkImportComponentSchema>;
export type BulkImportInput = z.infer<typeof bulkImportSchema>;
export type ComponentQueryInput = z.infer<typeof componentQuerySchema>;
