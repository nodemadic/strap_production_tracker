/**
 * Search API Service
 * Story 5.3: Advanced Component Search
 */

import { apiClient } from './client';
import type {
  StrapSearchRequest,
  StrapSearchResponse,
  SavedSearch,
  CreateSavedSearchRequest,
} from '@shared/types';

/**
 * Search request parameters
 */
export interface SearchStrapsParams {
  componentFilters: string[];
  statusFilters?: string[];
  limit?: number;
  offset?: number;
}

/**
 * API response with success flag
 */
interface ApiResponse<T> {
  success: boolean;
  data: T;
  total?: number;
  limit?: number;
  offset?: number;
}

/**
 * Search service for strap search functionality
 */
export const searchService = {
  /**
   * Search straps by component combinations and status filters
   * POST /api/v1/straps/search
   */
  async searchStraps(params: SearchStrapsParams): Promise<StrapSearchResponse> {
    const response = await apiClient.post<
      ApiResponse<StrapSearchResponse['data']> & { total: number; limit: number; offset: number }
    >('/straps/search', {
      componentFilters: params.componentFilters,
      statusFilters: params.statusFilters || [],
      limit: params.limit || 50,
      offset: params.offset || 0,
    });

    return {
      data: response.data.data,
      total: response.data.total,
      limit: response.data.limit,
      offset: response.data.offset,
    };
  },

  /**
   * Export search results to CSV
   * POST /api/v1/straps/search/export
   */
  async exportToCSV(params: SearchStrapsParams): Promise<Blob> {
    const response = await apiClient.post('/straps/search/export', {
      componentFilters: params.componentFilters,
      statusFilters: params.statusFilters || [],
    }, {
      responseType: 'blob',
    });

    return response.data;
  },

  /**
   * Get all saved searches for the current user
   * GET /api/v1/saved-searches
   */
  async getSavedSearches(): Promise<SavedSearch[]> {
    const response = await apiClient.get<ApiResponse<SavedSearch[]>>('/saved-searches');
    return response.data.data;
  },

  /**
   * Get a specific saved search by ID
   * GET /api/v1/saved-searches/:id
   */
  async getSavedSearchById(id: string): Promise<SavedSearch> {
    const response = await apiClient.get<ApiResponse<SavedSearch>>(`/saved-searches/${id}`);
    return response.data.data;
  },

  /**
   * Create a new saved search
   * POST /api/v1/saved-searches
   */
  async createSavedSearch(data: CreateSavedSearchRequest): Promise<SavedSearch> {
    const response = await apiClient.post<ApiResponse<SavedSearch>>('/saved-searches', data);
    return response.data.data;
  },

  /**
   * Update a saved search
   * PUT /api/v1/saved-searches/:id
   */
  async updateSavedSearch(
    id: string,
    data: Partial<CreateSavedSearchRequest>
  ): Promise<SavedSearch> {
    const response = await apiClient.put<ApiResponse<SavedSearch>>(`/saved-searches/${id}`, data);
    return response.data.data;
  },

  /**
   * Delete a saved search
   * DELETE /api/v1/saved-searches/:id
   */
  async deleteSavedSearch(id: string): Promise<void> {
    await apiClient.delete(`/saved-searches/${id}`);
  },
};
