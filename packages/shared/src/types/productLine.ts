/**
 * Product Line Type Definitions
 * Story 5.4: Product Line Management
 */

/**
 * Size option for product lines
 */
export type SizeOption = 'STANDARD' | 'ONE_SIZE';

/**
 * Product Line entity
 */
export interface ProductLine {
  id: string;
  name: string;
  code: string;
  sizeOption: SizeOption;
  availableSizes: string[] | null;
  description: string | null;
  isActive: boolean;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
}

/**
 * Product Line with workflow count
 */
export interface ProductLineWithWorkflows extends ProductLine {
  workflowCount: number;
  workflows?: Array<{
    id: string;
    name: string;
    version: number;
    status: string;
  }>;
}

/**
 * Create product line request
 */
export interface CreateProductLineRequest {
  name: string;
  code: string;
  sizeOption: SizeOption;
  availableSizes?: string[];
  description?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Update product line request
 */
export interface UpdateProductLineRequest {
  name?: string;
  code?: string;
  sizeOption?: SizeOption;
  availableSizes?: string[] | null;
  description?: string | null;
  isActive?: boolean;
  metadata?: Record<string, unknown> | null;
}

/**
 * Product line response (single item)
 */
export interface ProductLineResponse {
  id: string;
  name: string;
  code: string;
  sizeOption: SizeOption;
  availableSizes: string[] | null;
  description: string | null;
  isActive: boolean;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Product line list query parameters
 */
export interface ProductLineListQuery {
  isActive?: boolean | 'all';
  search?: string;
  sortBy?: 'name' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

/**
 * Product line list response
 */
export interface ProductLineListResponse {
  data: ProductLineResponse[];
  total: number;
}

/**
 * Workflow summary for product line detail
 */
export interface ProductLineWorkflow {
  id: string;
  name: string;
  version: number;
  status: string;
  isDefault: boolean;
}

/**
 * Product line with workflows response
 */
export interface ProductLineDetailResponse extends ProductLineResponse {
  workflows: ProductLineWorkflow[];
}

/**
 * Delete protection check result
 */
export interface ProductLineDeleteCheck {
  canDelete: boolean;
  activeWorkflowCount: number;
  activeStrapCount: number;
  message?: string;
}
