import { apiClient, isAsyncWriteResponse, AsyncWriteResponse } from './client';
import {
  ComponentCategory,
  type Component,
  type CreateComponentDTO,
  type UpdateComponentDTO,
  type ComponentQueryParams,
  type BulkImportResponse,
  type ComponentListResponse,
} from '@shared/types';

/**
 * Component service for managing component types
 * Story 2.1: Component Type Management
 */
export const componentService = {
  /**
   * Get all components with optional query parameters
   * @param params - Query parameters for filtering, sorting, and pagination
   * @returns List of components with pagination info
   */
  async getComponents(params?: ComponentQueryParams): Promise<ComponentListResponse> {
    // Convert params to match API expectations (strings for query params)
    const queryParams: Record<string, string> = {};

    if (params?.page !== undefined) queryParams.page = String(params.page);
    if (params?.limit !== undefined) queryParams.limit = String(params.limit);
    if (params?.search) queryParams.search = params.search;
    if (params?.category) queryParams.category = params.category;
    if (params?.subCategory) queryParams.subCategory = params.subCategory;
    if (params?.sortBy) queryParams.sortBy = params.sortBy;
    if (params?.sortOrder) queryParams.sortOrder = params.sortOrder;
    if (params?.lowStock !== undefined) queryParams.lowStock = String(params.lowStock);
    if (params?.includeInactive !== undefined) queryParams.includeInactive = String(params.includeInactive);

    const response = await apiClient.get<{
      data: Component[];
      pagination: { total: number; page: number; limit: number };
    }>('/components', { params: queryParams });

    return {
      components: response.data.data,
      total: response.data.pagination.total,
      page: response.data.pagination.page,
      limit: response.data.pagination.limit,
    };
  },

  /**
   * Get a single component by ID
   * @param id - Component ID
   * @returns Component data
   */
  async getComponentById(id: string): Promise<Component> {
    const response = await apiClient.get<Component>(`/components/${id}`);
    return response.data;
  },

  /**
   * Create a new component
   * @param data - Component creation data
   * @returns Created component
   *
   * Note: In CQRS mode, returns 202 Accepted with placeholder data.
   */
  async createComponent(data: CreateComponentDTO): Promise<Component> {
    const response = await apiClient.post<Component | AsyncWriteResponse>('/components', data);

    // Handle 202 Accepted from CQRS async write pattern
    if (isAsyncWriteResponse(response)) {
      return {
        id: response.data.requestId,
        sku: '', // Will be assigned by backend
        name: data.name,
        category: data.category,
        subCategory: data.subCategory || null,
        description: data.description || null,
        unitOfMeasure: data.unitOfMeasure,
        currentStock: data.currentStock ?? 0,
        reorderThreshold: data.reorderThreshold ?? 10,
        unitCost: data.unitCost ?? null,
        compatibilityRules: data.compatibilityRules || null,
        metadata: data.metadata || null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }

    return response.data as Component;
  },

  /**
   * Update an existing component
   * @param id - Component ID
   * @param data - Component update data
   * @returns Updated component
   *
   * Note: In CQRS mode, returns 202 Accepted. Caller should refetch to get updated data.
   */
  async updateComponent(id: string, data: UpdateComponentDTO): Promise<Component> {
    const response = await apiClient.put<Component | AsyncWriteResponse>(`/components/${id}`, data);

    // Handle 202 Accepted from CQRS async write pattern
    if (isAsyncWriteResponse(response)) {
      // Return minimal placeholder - caller should refetch for actual data
      return {
        id,
        sku: data.sku || '',
        name: data.name || '',
        category: data.category || ComponentCategory.Other,
        subCategory: data.subCategory || null,
        description: data.description || null,
        unitOfMeasure: data.unitOfMeasure || '',
        currentStock: data.currentStock ?? 0,
        reorderThreshold: data.reorderThreshold ?? 10,
        unitCost: data.unitCost ?? null,
        compatibilityRules: data.compatibilityRules || null,
        metadata: data.metadata || null,
        isActive: data.isActive ?? true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }

    return response.data as Component;
  },

  /**
   * Soft delete a component (sets isActive to false)
   * @param id - Component ID
   * @returns Success message
   */
  async deleteComponent(id: string): Promise<{ message: string }> {
    const response = await apiClient.delete<{ message: string }>(`/components/${id}`);
    return response.data;
  },

  /**
   * Bulk import components from CSV data
   * @param components - Array of component data from CSV
   * @returns Import result with count and errors
   *
   * Note: In CQRS mode, returns 202 Accepted with placeholder data.
   */
  async bulkImportComponents(
    components: CreateComponentDTO[]
  ): Promise<BulkImportResponse> {
    const response = await apiClient.post<BulkImportResponse | AsyncWriteResponse>(
      '/components/bulk-import',
      { components }
    );

    // Handle 202 Accepted from CQRS async write pattern
    if (isAsyncWriteResponse(response)) {
      return {
        success: true,
        importedCount: components.length, // Optimistic count
        errors: [],
      };
    }

    return response.data as BulkImportResponse;
  },

  /**
   * Get components with low stock (currentStock <= reorderThreshold)
   * @returns List of low stock components
   */
  async getLowStockComponents(): Promise<Component[]> {
    const response = await apiClient.get<{
      data: Component[];
    }>('/components', {
      params: { lowStock: true },
    });
    return response.data.data;
  },

  /**
   * Get components by category
   * @param category - Component category
   * @returns List of components in that category
   */
  async getComponentsByCategory(category: string): Promise<Component[]> {
    const response = await apiClient.get<{
      data: Component[];
    }>('/components', {
      params: { category },
    });
    return response.data.data;
  },
};
