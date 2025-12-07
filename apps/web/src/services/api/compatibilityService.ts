import { apiClient } from './client';
import type {
  CompatibilityRule,
  CompatibilityMatrix,
  CompatibilityCheckRequest,
  CompatibilityCheckResponse,
  CreateCompatibilityRuleDTO,
  UpdateCompatibilityRuleDTO,
  BulkCompatibilityCreate,
  BulkCompatibilityResponse,
  CompatibilityQueryParams,
  CompatibilityListResponse,
  CompatibilityExportRequest,
  CompatibilityImportRequest,
  ImportResult,
  ExportFormat,
  ComponentCategory,
} from '@shared/types';

/**
 * Compatibility service for managing component compatibility rules
 * Story 2.4: Component Compatibility Matrix
 */
export const compatibilityService = {
  /**
   * Get compatibility matrix data for UI grid display (AC #5)
   * @param categoryFilter - Optional category filter
   * @returns Matrix data with components and rules
   */
  async getMatrix(categoryFilter?: string): Promise<CompatibilityMatrix> {
    const params = categoryFilter ? { category: categoryFilter } : {};
    const response = await apiClient.get<CompatibilityMatrix>('/compatibility/matrix', { params });
    return response.data;
  },

  /**
   * Check if a set of components are compatible (AC #4)
   * @param request - Component IDs and optional check date
   * @returns Compatibility check result with incompatible pairs
   */
  async checkCompatibility(request: CompatibilityCheckRequest): Promise<CompatibilityCheckResponse> {
    const response = await apiClient.post<CompatibilityCheckResponse>(
      '/compatibility/check',
      request
    );
    return response.data;
  },

  /**
   * Create a single compatibility rule (AC #1)
   * @param data - Rule creation data (defaults to incompatible per AC #2)
   * @returns Created compatibility rule
   */
  async createRule(data: CreateCompatibilityRuleDTO): Promise<CompatibilityRule> {
    const response = await apiClient.post<CompatibilityRule>('/compatibility', data);
    return response.data;
  },

  /**
   * Bulk create compatibility rules for category (AC #3)
   * @param data - Bulk creation data with category filter and targets
   * @returns Bulk creation result with count and created rules
   */
  async bulkCreateRules(data: BulkCompatibilityCreate): Promise<BulkCompatibilityResponse> {
    const response = await apiClient.post<BulkCompatibilityResponse>('/compatibility/bulk', data);
    return response.data;
  },

  /**
   * Update an existing compatibility rule (AC #6)
   * @param id - Rule ID
   * @param data - Rule update data
   * @returns Updated compatibility rule
   */
  async updateRule(id: string, data: UpdateCompatibilityRuleDTO): Promise<CompatibilityRule> {
    const response = await apiClient.put<CompatibilityRule>(`/compatibility/${id}`, data);
    return response.data;
  },

  /**
   * Delete a compatibility rule
   * @param id - Rule ID
   * @returns Success message
   */
  async deleteRule(id: string): Promise<{ message: string }> {
    const response = await apiClient.delete<{ message: string }>(`/compatibility/${id}`);
    return response.data;
  },

  /**
   * Get all compatibility rules with optional filtering
   * @param params - Query parameters for filtering and pagination
   * @returns Paginated list of compatibility rules
   */
  async getRules(params?: CompatibilityQueryParams): Promise<CompatibilityListResponse> {
    const queryParams: Record<string, string> = {};

    if (params?.componentId) queryParams.componentId = params.componentId;
    if (params?.category) queryParams.category = params.category;
    if (params?.isCompatible !== undefined) queryParams.isCompatible = String(params.isCompatible);
    if (params?.page !== undefined) queryParams.page = String(params.page);
    if (params?.limit !== undefined) queryParams.limit = String(params.limit);
    if (params?.includeExpired !== undefined) queryParams.includeExpired = String(params.includeExpired);

    const response = await apiClient.get<{
      data: CompatibilityRule[];
      pagination: { total: number; page: number; limit: number };
    }>('/compatibility', { params: queryParams });

    return {
      rules: response.data.data,
      total: response.data.pagination.total,
      page: response.data.pagination.page,
      limit: response.data.pagination.limit,
    };
  },

  /**
   * Get a single compatibility rule by ID
   * @param id - Rule ID
   * @returns Compatibility rule data
   */
  async getRuleById(id: string): Promise<CompatibilityRule> {
    const response = await apiClient.get<CompatibilityRule>(`/compatibility/${id}`);
    return response.data;
  },

  /**
   * Export compatibility rules to JSON or CSV (AC #7)
   * @param request - Export parameters (format, filters)
   * @returns Blob containing the export file
   */
  async exportRules(request: CompatibilityExportRequest): Promise<Blob> {
    const queryParams: Record<string, string> = {
      format: request.format,
    };

    if (request.category) queryParams.category = request.category;
    if (request.includeExpired !== undefined) {
      queryParams.includeExpired = String(request.includeExpired);
    }

    const response = await apiClient.post<Blob>(
      '/compatibility/export',
      {},
      {
        params: queryParams,
        responseType: 'blob',
      }
    );

    return response.data;
  },

  /**
   * Import compatibility rules from JSON or CSV (AC #7)
   * @param request - Import data with rules and options
   * @returns Import result with success/error counts
   */
  async importRules(request: CompatibilityImportRequest): Promise<ImportResult> {
    const response = await apiClient.post<ImportResult>('/compatibility/import', request);
    return response.data;
  },

  /**
   * Download exported rules as a file
   * @param format - Export format (json or csv)
   * @param category - Optional category filter
   * @param includeExpired - Include expired rules
   */
  async downloadExport(
    format: ExportFormat,
    category?: ComponentCategory,
    includeExpired: boolean = false
  ): Promise<void> {
    const blob = await this.exportRules({ format, category, includeExpired });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `compatibility-rules-${new Date().toISOString().split('T')[0]}.${format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  },
};
