/**
 * Shared component types used across frontend and backend
 * Story 2.1: Component Type Management
 */

export enum ComponentCategory {
  Enclosure = 'Enclosure',
  PCB = 'PCB',
  Fiber = 'Fiber',
  Material = 'Material',
  Other = 'Other',
}

export interface Component {
  id: string;
  sku: string;
  name: string;
  category: ComponentCategory;
  subCategory?: string | null;
  description?: string | null;
  unitOfMeasure: string;
  currentStock: number;
  reorderThreshold: number;
  unitCost?: number | null;
  compatibilityRules?: Record<string, boolean> | null;
  metadata?: Record<string, any> | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface CreateComponentDTO {
  sku: string;
  name: string;
  category: ComponentCategory;
  subCategory?: string;
  description?: string;
  unitOfMeasure: string;
  reorderThreshold: number;
  currentStock?: number;
  unitCost?: number;
  compatibilityRules?: Record<string, boolean>;
  metadata?: Record<string, any>;
}

export interface UpdateComponentDTO {
  sku?: string;
  name?: string;
  category?: ComponentCategory;
  subCategory?: string;
  description?: string;
  unitOfMeasure?: string;
  reorderThreshold?: number;
  currentStock?: number;
  unitCost?: number;
  compatibilityRules?: Record<string, boolean>;
  metadata?: Record<string, any>;
  isActive?: boolean;
}

export interface ComponentQueryParams {
  page?: number;
  limit?: number;
  category?: ComponentCategory;
  subCategory?: string;
  search?: string;
  sortBy?: 'name' | 'sku' | 'category' | 'currentStock';
  sortOrder?: 'asc' | 'desc';
  lowStock?: boolean;
  includeInactive?: boolean;
}

export interface ComponentListResponse {
  components: Component[];
  total: number;
  page: number;
  limit: number;
}

export interface BulkImportComponentData {
  sku: string;
  name: string;
  category: string;
  subCategory?: string;
  description?: string;
  unitOfMeasure: string;
  reorderThreshold: string; // String from CSV, will be parsed to number
  currentStock?: string; // String from CSV, will be parsed to number
  unitCost?: string; // String from CSV, will be parsed to number
}

export interface BulkImportError {
  row: number;
  sku: string;
  field: string;
  error: string;
}

export interface BulkImportResponse {
  success: boolean;
  importedCount: number;
  errors: BulkImportError[];
}

export interface DeleteComponentResponse {
  success: boolean;
  component: Component;
}
