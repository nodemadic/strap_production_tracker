/**
 * Product Line API Service
 * Story 5.4: Product Line Management
 */

import { apiClient } from './client';
import type {
  ProductLineResponse,
  ProductLineListResponse,
  ProductLineDetailResponse,
  ProductLineDeleteCheck,
  CreateProductLineRequest,
  UpdateProductLineRequest,
  ProductLineListQuery,
  ProductLineWorkflow,
} from '@shared/types';

/**
 * API response with success flag
 */
interface ApiResponse<T> {
  success: boolean;
  data: T;
  total?: number;
}

/**
 * Product Line service for CRUD operations
 */
export const productLineService = {
  /**
   * Get all product lines with optional filtering
   * GET /api/v1/product-lines
   */
  async getProductLines(query?: ProductLineListQuery): Promise<ProductLineListResponse> {
    const params = new URLSearchParams();

    if (query?.isActive !== undefined) {
      params.append('isActive', String(query.isActive));
    }
    if (query?.search) {
      params.append('search', query.search);
    }
    if (query?.sortBy) {
      params.append('sortBy', query.sortBy);
    }
    if (query?.sortOrder) {
      params.append('sortOrder', query.sortOrder);
    }

    const queryString = params.toString();
    const url = queryString ? `/product-lines?${queryString}` : '/product-lines';

    const response = await apiClient.get<ApiResponse<ProductLineResponse[]> & { total: number }>(url);

    return {
      data: response.data.data,
      total: response.data.total,
    };
  },

  /**
   * Get a specific product line by ID
   * GET /api/v1/product-lines/:id
   */
  async getProductLineById(id: string): Promise<ProductLineDetailResponse> {
    const response = await apiClient.get<ApiResponse<ProductLineDetailResponse>>(
      `/product-lines/${id}`
    );
    return response.data.data;
  },

  /**
   * Create a new product line
   * POST /api/v1/product-lines
   */
  async createProductLine(data: CreateProductLineRequest): Promise<ProductLineResponse> {
    const response = await apiClient.post<ApiResponse<ProductLineResponse>>(
      '/product-lines',
      data
    );
    return response.data.data;
  },

  /**
   * Update a product line
   * PUT /api/v1/product-lines/:id
   */
  async updateProductLine(
    id: string,
    data: UpdateProductLineRequest
  ): Promise<ProductLineResponse> {
    const response = await apiClient.put<ApiResponse<ProductLineResponse>>(
      `/product-lines/${id}`,
      data
    );
    return response.data.data;
  },

  /**
   * Archive (soft delete) a product line
   * DELETE /api/v1/product-lines/:id
   */
  async archiveProductLine(id: string): Promise<ProductLineResponse> {
    const response = await apiClient.delete<ApiResponse<ProductLineResponse>>(
      `/product-lines/${id}`
    );
    return response.data.data;
  },

  /**
   * Get all workflows for a product line
   * GET /api/v1/product-lines/:id/workflows
   */
  async getProductLineWorkflows(id: string): Promise<ProductLineWorkflow[]> {
    const response = await apiClient.get<ApiResponse<ProductLineWorkflow[]>>(
      `/product-lines/${id}/workflows`
    );
    return response.data.data;
  },

  /**
   * Check if a product line can be archived
   * GET /api/v1/product-lines/:id/can-delete
   */
  async checkCanDelete(id: string): Promise<ProductLineDeleteCheck> {
    const response = await apiClient.get<ApiResponse<ProductLineDeleteCheck>>(
      `/product-lines/${id}/can-delete`
    );
    return response.data.data;
  },
};
