import { z } from 'zod';

/**
 * Zod validation schemas for Component Compatibility endpoints
 *
 * AC #2: Default state is "incompatible" (fail-safe)
 * AC #6: Compatibility rules include effective dates
 */

// Base schema for creating a single compatibility rule
export const CompatibilityRuleCreateSchema = z.object({
  componentAId: z.string().uuid('Component A ID must be a valid UUID'),
  componentBId: z.string().uuid('Component B ID must be a valid UUID'),
  isCompatible: z.boolean().default(false), // AC #2: fail-safe default
  notes: z.string().optional(),
  effectiveDate: z.coerce.date().optional(),
  expiryDate: z.coerce.date().optional(),
}).refine((data) => data.componentAId !== data.componentBId, {
  message: 'Component A and Component B must be different',
  path: ['componentBId'],
}).refine((data) => {
  // If both dates are provided, effective date must be before expiry date
  if (data.effectiveDate && data.expiryDate) {
    return data.effectiveDate < data.expiryDate;
  }
  return true;
}, {
  message: 'Effective date must be before expiry date',
  path: ['expiryDate'],
});

// Schema for updating an existing compatibility rule
export const CompatibilityUpdateSchema = z.object({
  isCompatible: z.boolean().optional(),
  notes: z.string().optional(),
  effectiveDate: z.coerce.date().optional(),
  expiryDate: z.coerce.date().optional(),
}).refine((data) => {
  // If both dates are provided, effective date must be before expiry date
  if (data.effectiveDate && data.expiryDate) {
    return data.effectiveDate < data.expiryDate;
  }
  return true;
}, {
  message: 'Effective date must be before expiry date',
  path: ['expiryDate'],
});

// Schema for bulk creating compatibility rules based on category filter (AC #3)
export const CompatibilityBulkCreateSchema = z.object({
  categoryFilter: z.object({
    category: z.enum(['Enclosure', 'PCB', 'Fiber', 'Material', 'Other']),
    subCategory: z.string().optional(),
  }),
  targetComponentIds: z.array(z.string().uuid()).min(1, 'At least one target component is required'),
  isCompatible: z.boolean(),
  notes: z.string().optional(),
  effectiveDate: z.coerce.date().optional(),
  expiryDate: z.coerce.date().optional(),
}).refine((data) => {
  if (data.effectiveDate && data.expiryDate) {
    return data.effectiveDate < data.expiryDate;
  }
  return true;
}, {
  message: 'Effective date must be before expiry date',
  path: ['expiryDate'],
});

// Schema for checking compatibility of a component set (AC #4)
export const CompatibilityCheckSchema = z.object({
  componentIds: z.array(z.string().uuid()).min(2, 'At least two components are required for compatibility check'),
  checkDate: z.coerce.date().optional(), // Date to check compatibility at (defaults to now)
});

// Schema for querying compatibility rules with filters
export const CompatibilityQuerySchema = z.object({
  componentId: z.string().uuid().optional(),
  category: z.enum(['Enclosure', 'PCB', 'Fiber', 'Material', 'Other']).optional(),
  isCompatible: z.coerce.boolean().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

// Schema for getting compatibility matrix data (AC #5)
export const CompatibilityMatrixQuerySchema = z.object({
  category: z.enum(['Enclosure', 'PCB', 'Fiber', 'Material', 'Other']).optional(),
  includeInactive: z.coerce.boolean().default(false),
});

// Schema for export format selection (AC #7)
export const CompatibilityExportSchema = z.object({
  format: z.enum(['json', 'csv']).default('json'),
  category: z.enum(['Enclosure', 'PCB', 'Fiber', 'Material', 'Other']).optional(),
  includeExpired: z.coerce.boolean().default(false),
});

// Schema for import validation (AC #7)
export const CompatibilityImportSchema = z.object({
  format: z.enum(['json', 'csv']),
  overwriteExisting: z.boolean().default(false),
  rules: z.array(z.object({
    componentASku: z.string().min(1, 'Component A SKU is required'),
    componentBSku: z.string().min(1, 'Component B SKU is required'),
    isCompatible: z.boolean(),
    notes: z.string().optional(),
    effectiveDate: z.coerce.date().optional(),
    expiryDate: z.coerce.date().optional(),
  })).min(1, 'At least one rule is required'),
});

// Type exports for use in controllers and services
export type CompatibilityRuleCreateDTO = z.infer<typeof CompatibilityRuleCreateSchema>;
export type CompatibilityUpdateDTO = z.infer<typeof CompatibilityUpdateSchema>;
export type CompatibilityBulkCreateDTO = z.infer<typeof CompatibilityBulkCreateSchema>;
export type CompatibilityCheckDTO = z.infer<typeof CompatibilityCheckSchema>;
export type CompatibilityQueryDTO = z.infer<typeof CompatibilityQuerySchema>;
export type CompatibilityMatrixQueryDTO = z.infer<typeof CompatibilityMatrixQuerySchema>;
export type CompatibilityExportDTO = z.infer<typeof CompatibilityExportSchema>;
export type CompatibilityImportDTO = z.infer<typeof CompatibilityImportSchema>;
