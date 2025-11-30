/**
 * Product Line Validation Schemas
 * Story 5.4: Product Line Management
 */

import { z } from 'zod';

/**
 * Size option enum
 */
const sizeOptionEnum = z.enum(['STANDARD', 'ONE_SIZE']);

/**
 * POST /api/v1/product-lines
 * Create a new product line
 */
export const createProductLineSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(255, 'Name cannot exceed 255 characters'),
  code: z
    .string()
    .min(1, 'Code is required')
    .max(10, 'Code cannot exceed 10 characters')
    .regex(/^[A-Za-z0-9]+$/, 'Code must be alphanumeric')
    .transform((val) => val.toUpperCase()),
  sizeOption: sizeOptionEnum,
  availableSizes: z
    .array(z.string().min(1, 'Size cannot be empty'))
    .optional(),
  description: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
}).refine(
  (data) => {
    // availableSizes required when sizeOption is STANDARD
    if (data.sizeOption === 'STANDARD') {
      return data.availableSizes && data.availableSizes.length > 0;
    }
    return true;
  },
  {
    message: 'Available sizes are required when size option is STANDARD',
    path: ['availableSizes'],
  }
);

/**
 * PUT /api/v1/product-lines/:id
 * Update an existing product line
 */
export const updateProductLineSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required')
    .max(255, 'Name cannot exceed 255 characters')
    .optional(),
  code: z
    .string()
    .min(1, 'Code is required')
    .max(10, 'Code cannot exceed 10 characters')
    .regex(/^[A-Za-z0-9]+$/, 'Code must be alphanumeric')
    .transform((val) => val.toUpperCase())
    .optional(),
  sizeOption: sizeOptionEnum.optional(),
  availableSizes: z
    .array(z.string().min(1, 'Size cannot be empty'))
    .nullable()
    .optional(),
  description: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
  metadata: z.record(z.unknown()).nullable().optional(),
});

/**
 * GET /api/v1/product-lines query parameters
 */
export const listProductLinesQuerySchema = z.object({
  isActive: z
    .string()
    .optional()
    .transform((val) => {
      if (val === 'true') return true;
      if (val === 'false') return false;
      if (val === 'all') return 'all' as const;
      return undefined;
    }),
  search: z.string().optional(),
  sortBy: z.enum(['name', 'createdAt']).optional().default('name'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
});

export type CreateProductLineInput = z.infer<typeof createProductLineSchema>;
export type UpdateProductLineInput = z.infer<typeof updateProductLineSchema>;
export type ListProductLinesQuery = z.infer<typeof listProductLinesQuerySchema>;
