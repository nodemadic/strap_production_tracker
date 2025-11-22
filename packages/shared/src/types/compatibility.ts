/**
 * Shared compatibility types used across frontend and backend
 * Story 2.4: Component Compatibility Matrix
 */

import { Component, ComponentCategory } from './component';

/**
 * Core compatibility rule entity
 * AC #2: Default state is "incompatible" (fail-safe)
 * AC #6: Includes effective dates for phased changes
 */
export interface CompatibilityRule {
  id: string;
  componentAId: string;
  componentBId: string;
  isCompatible: boolean;
  notes?: string | null;
  effectiveDate?: Date | null;
  expiryDate?: Date | null;
  createdBy?: string | null;
  createdAt: Date;

  // Relations (optional, populated when needed)
  componentA?: Component;
  componentB?: Component;
}

/**
 * Matrix structure for grid display (AC #5)
 * Optimized for frontend rendering
 */
export interface CompatibilityMatrix {
  components: Component[];
  rules: CompatibilityRule[];
}

/**
 * Request to check compatibility of a component set (AC #4)
 */
export interface CompatibilityCheckRequest {
  componentIds: string[];
  checkDate?: Date; // Date to check compatibility at (defaults to now)
}

/**
 * Incompatible pair information
 */
export interface IncompatiblePair {
  componentA: Component;
  componentB: Component;
  reason?: string;
  ruleId?: string;
}

/**
 * Response from compatibility check (AC #4)
 */
export interface CompatibilityCheckResponse {
  isCompatible: boolean;
  incompatiblePairs: IncompatiblePair[];
  checkedAt: Date;
}

/**
 * Bulk creation request (AC #3)
 * Create rules for all components matching category filter
 */
export interface BulkCompatibilityCreate {
  categoryFilter: {
    category: ComponentCategory;
    subCategory?: string;
  };
  targetComponentIds: string[];
  isCompatible: boolean;
  notes?: string;
  effectiveDate?: Date;
  expiryDate?: Date;
}

/**
 * Response from bulk creation
 */
export interface BulkCompatibilityResponse {
  success: boolean;
  createdCount: number;
  rules: CompatibilityRule[];
}

/**
 * Import/Export format (AC #7)
 */
export type ExportFormat = 'json' | 'csv';

/**
 * Export request
 */
export interface CompatibilityExportRequest {
  format: ExportFormat;
  category?: ComponentCategory;
  includeExpired?: boolean;
}

/**
 * Rule data for import
 */
export interface ImportRuleData {
  componentASku: string;
  componentBSku: string;
  isCompatible: boolean;
  notes?: string;
  effectiveDate?: string | Date;
  expiryDate?: string | Date;
}

/**
 * Import request
 */
export interface CompatibilityImportRequest {
  format: ExportFormat;
  overwriteExisting: boolean;
  rules: ImportRuleData[];
}

/**
 * Import error details
 */
export interface ImportError {
  line: number;
  componentASku?: string;
  componentBSku?: string;
  message: string;
  field?: string;
}

/**
 * Import result (AC #7)
 */
export interface ImportResult {
  success: boolean;
  importedCount: number;
  skippedCount: number;
  errorCount: number;
  errors: ImportError[];
}

/**
 * Query parameters for listing compatibility rules
 */
export interface CompatibilityQueryParams {
  componentId?: string;
  category?: ComponentCategory;
  isCompatible?: boolean;
  page?: number;
  limit?: number;
  includeExpired?: boolean;
}

/**
 * Paginated list response
 */
export interface CompatibilityListResponse {
  rules: CompatibilityRule[];
  total: number;
  page: number;
  limit: number;
}

/**
 * DTO for creating a single compatibility rule
 */
export interface CreateCompatibilityRuleDTO {
  componentAId: string;
  componentBId: string;
  isCompatible?: boolean; // Defaults to false (fail-safe)
  notes?: string;
  effectiveDate?: Date;
  expiryDate?: Date;
}

/**
 * DTO for updating a compatibility rule
 */
export interface UpdateCompatibilityRuleDTO {
  isCompatible?: boolean;
  notes?: string;
  effectiveDate?: Date;
  expiryDate?: Date;
}

/**
 * Cell status for matrix UI (AC #5)
 */
export enum CompatibilityStatus {
  Compatible = 'compatible',
  Incompatible = 'incompatible',
  Undefined = 'undefined', // No rule exists
  Expired = 'expired', // Rule exists but expired
  Future = 'future', // Rule exists but not yet effective
}

/**
 * Matrix cell data for UI rendering
 */
export interface MatrixCell {
  componentAId: string;
  componentBId: string;
  status: CompatibilityStatus;
  ruleId?: string;
  isCompatible?: boolean;
  notes?: string;
  effectiveDate?: Date;
  expiryDate?: Date;
}
