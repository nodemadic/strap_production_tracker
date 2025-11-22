/**
 * Production Service
 * Story 4.5.2: Dashboard & Production Page Enhancements
 * API service for production metrics and completed inventory
 */

import { apiClient } from './client';
import {
  ProductionMetricsResponse,
  CompletedInventoryResponse,
  CompletedInventoryFilters,
} from '@strap-tracker/shared/types';

/**
 * Get production metrics for all workflows
 * Story 4.5.2 - AC #4, #5, #6, #7, #8
 */
export const getProductionMetrics = async (): Promise<ProductionMetricsResponse> => {
  const response = await apiClient.get<ProductionMetricsResponse>('/production/metrics');
  return response.data;
};

/**
 * Get completed inventory with filtering and pagination
 * Story 4.5.2 - AC #1, #2, #3, #9
 */
export const getCompletedInventory = async (
  filters?: CompletedInventoryFilters
): Promise<CompletedInventoryResponse> => {
  const params: any = {};

  if (filters?.productType) params.productType = filters.productType;
  if (filters?.startDate) params.startDate = filters.startDate.toISOString();
  if (filters?.endDate) params.endDate = filters.endDate.toISOString();
  if (filters?.searchQuery) params.searchQuery = filters.searchQuery;
  if (filters?.size) params.size = filters.size;
  if (filters?.page) params.page = filters.page;
  if (filters?.limit) params.limit = filters.limit;

  const response = await apiClient.get<CompletedInventoryResponse>(
    '/production/completed-inventory',
    { params }
  );
  return response.data;
};

export const productionService = {
  getProductionMetrics,
  getCompletedInventory,
};
