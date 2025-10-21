import { apiClient } from './client';
import type {
  Component,
  CreateComponentDTO,
  UpdateComponentDTO,
  ComponentQueryParams,
  BulkImportResponse,
  ComponentListResponse,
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
    const response = await apiClient.get<{
      data: Component[];
      pagination: { total: number; page: number; limit: number };
    }>('/components', { params });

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
   */
  async createComponent(data: CreateComponentDTO): Promise<Component> {
    const response = await apiClient.post<Component>('/components', data);
    return response.data;
  },

  /**
   * Update an existing component
   * @param id - Component ID
   * @param data - Component update data
   * @returns Updated component
   */
  async updateComponent(id: string, data: UpdateComponentDTO): Promise<Component> {
    const response = await apiClient.put<Component>(`/components/${id}`, data);
    return response.data;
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
   */
  async bulkImportComponents(
    components: CreateComponentDTO[]
  ): Promise<BulkImportResponse> {
    const response = await apiClient.post<BulkImportResponse>(
      '/components/bulk-import',
      { components }
    );
    return response.data;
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
