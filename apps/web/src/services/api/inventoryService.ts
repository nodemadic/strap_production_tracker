import { apiClient, isAsyncWriteResponse, AsyncWriteResponse } from './client';
import {
  ComponentCategory,
  type InventoryAdjustment,
  type InventorySnapshot,
  type AdjustmentType,
  type Component,
} from '@shared/types';

/**
 * Inventory adjustment input for single component
 */
export interface AdjustInventoryInput {
  adjustmentType: AdjustmentType;
  quantity: number;
  reason: string;
}

/**
 * Bulk adjustment item
 */
export interface BulkAdjustmentItem {
  componentId: string;
  adjustmentType: AdjustmentType;
  quantity: number;
  reason: string;
}

/**
 * Bulk adjustment result
 */
export interface BulkAdjustmentResult {
  success: boolean;
  componentId: string;
  error?: string;
  component?: Component;
}

/**
 * Bulk adjustment response
 */
export interface BulkAdjustmentResponse {
  results: BulkAdjustmentResult[];
}

/**
 * Adjustment history query params
 */
export interface AdjustmentHistoryParams {
  componentId?: string;
  startDate?: string;
  endDate?: string;
  userId?: string;
  page?: number;
  limit?: number;
}

/**
 * Adjustment history response with pagination
 */
export interface AdjustmentHistoryResponse {
  adjustments: InventoryAdjustment[];
  total: number;
  page: number;
  limit: number;
}

/**
 * Inventory levels query params
 */
export interface InventoryLevelsParams {
  category?: string;
  lowStock?: boolean;
  includeInactive?: boolean;
}

/**
 * Create snapshot input
 */
export interface CreateSnapshotInput {
  name: string;
  description?: string;
}

/**
 * Inventory service for managing inventory tracking and adjustments
 * Story 2.3: Inventory Tracking and Adjustments
 */
export const inventoryService = {
  /**
   * Adjust inventory for a single component
   * @param componentId - Component ID
   * @param data - Adjustment data
   * @returns Updated component
   *
   * Note: In CQRS mode, returns 202 Accepted. Caller should refetch for updated data.
   */
  async adjustInventory(
    componentId: string,
    data: AdjustInventoryInput
  ): Promise<Component> {
    const response = await apiClient.post<Component | AsyncWriteResponse>(
      `/components/${componentId}/adjust`,
      data
    );

    // Handle 202 Accepted from CQRS async write pattern
    if (isAsyncWriteResponse(response)) {
      // Return minimal placeholder - caller should refetch
      return {
        id: componentId,
        sku: '',
        name: '',
        category: ComponentCategory.Other,
        subCategory: null,
        description: null,
        unitOfMeasure: '',
        currentStock: 0,
        reorderThreshold: 0,
        unitCost: null,
        compatibilityRules: null,
        metadata: null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }

    return response.data as Component;
  },

  /**
   * Bulk adjust inventory for multiple components
   * @param adjustments - Array of adjustments
   * @returns Results for each adjustment
   *
   * Note: In CQRS mode, returns 202 Accepted with optimistic result.
   */
  async bulkAdjustInventory(
    adjustments: BulkAdjustmentItem[]
  ): Promise<BulkAdjustmentResponse> {
    const response = await apiClient.post<BulkAdjustmentResponse | AsyncWriteResponse>(
      '/inventory/bulk-adjust',
      { adjustments }
    );

    // Handle 202 Accepted from CQRS async write pattern
    if (isAsyncWriteResponse(response)) {
      return {
        results: adjustments.map((adj) => ({
          success: true, // Optimistic
          componentId: adj.componentId,
        })),
      };
    }

    return response.data as BulkAdjustmentResponse;
  },

  /**
   * Create an inventory snapshot/checkpoint
   * @param data - Snapshot creation data
   * @returns Created snapshot
   */
  async createSnapshot(data: CreateSnapshotInput): Promise<InventorySnapshot> {
    const response = await apiClient.post<InventorySnapshot>(
      '/inventory/snapshot',
      data
    );
    return response.data;
  },

  /**
   * Get adjustment history with filtering and pagination
   * @param params - Query parameters
   * @returns List of adjustments with pagination info
   */
  async getAdjustmentHistory(
    params?: AdjustmentHistoryParams
  ): Promise<AdjustmentHistoryResponse> {
    // Convert params to strings for API
    const queryParams: Record<string, string> = {};
    if (params?.componentId) queryParams.componentId = params.componentId;
    if (params?.startDate) queryParams.startDate = params.startDate;
    if (params?.endDate) queryParams.endDate = params.endDate;
    if (params?.userId) queryParams.userId = params.userId;
    if (params?.page !== undefined) queryParams.page = String(params.page);
    if (params?.limit !== undefined) queryParams.limit = String(params.limit);

    const response = await apiClient.get<{
      data: InventoryAdjustment[];
      pagination: { total: number; page: number; limit: number };
    }>('/inventory/adjustments', { params: queryParams });

    return {
      adjustments: response.data.data,
      total: response.data.pagination.total,
      page: response.data.pagination.page,
      limit: response.data.pagination.limit,
    };
  },

  /**
   * Get current inventory levels for all components
   * @param params - Query parameters for filtering
   * @returns List of components with current stock levels
   */
  async getInventoryLevels(params?: InventoryLevelsParams): Promise<Component[]> {
    // Convert params to strings for API
    const queryParams: Record<string, string> = {};
    if (params?.category) queryParams.category = params.category;
    if (params?.lowStock !== undefined) queryParams.lowStock = String(params.lowStock);
    if (params?.includeInactive !== undefined) queryParams.includeInactive = String(params.includeInactive);

    const response = await apiClient.get<{ data: Component[] }>(
      '/inventory/levels',
      { params: queryParams }
    );
    return response.data.data;
  },

  /**
   * Get low stock components
   * @returns List of components below reorder threshold
   */
  async getLowStockComponents(): Promise<Component[]> {
    return this.getInventoryLevels({ lowStock: true });
  },
};
