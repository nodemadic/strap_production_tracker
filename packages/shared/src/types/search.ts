/**
 * Search Type Definitions
 * Story 5.3: Advanced Component Search
 */

// Use string literal type to avoid Prisma enum conflicts
export type SearchStrapStatus =
  | 'Queued'
  | 'InProgress'
  | 'Blocked'
  | 'Testing'
  | 'Complete'
  | 'Scrapped'
  | 'Shipped';

/**
 * Search request for straps by component combinations
 * POST /api/v1/straps/search
 */
export interface StrapSearchRequest {
  componentFilters: string[];  // Array of component IDs to match
  statusFilters?: SearchStrapStatus[];  // Optional status filters
  limit?: number;  // Pagination limit (default: 50)
  offset?: number;  // Pagination offset (default: 0)
}

/**
 * Individual search result item
 */
export interface StrapSearchResult {
  uid: string;
  status: SearchStrapStatus;
  workflowName: string;
  productLine: string;
  currentStepIndex: number;
  totalSteps: number;
  components: Array<{
    componentId: string;
    componentName: string;
    componentSku: string;
    quantity: number;
  }>;
  pcbSerialNumber: string | null;
  size: string | null;
  createdAt: Date;
  completedAt: Date | null;
}

/**
 * Search response with pagination
 */
export interface StrapSearchResponse {
  data: StrapSearchResult[];
  total: number;
  limit: number;
  offset: number;
}

/**
 * Saved search model
 */
export interface SavedSearch {
  id: string;
  userId: string;
  name: string;
  filters: {
    componentFilters: string[];
    statusFilters?: SearchStrapStatus[];
  };
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Create saved search request
 */
export interface CreateSavedSearchRequest {
  name: string;
  filters: {
    componentFilters: string[];
    statusFilters?: SearchStrapStatus[];
  };
}

/**
 * CSV export fields
 */
export interface StrapCSVRow {
  uid: string;
  status: string;
  workflowName: string;
  productLine: string;
  currentStep: string;
  components: string;  // Comma-separated component names
  pcbSerialNumber: string;
  size: string;
  createdAt: string;
  completedAt: string;
}
