import {
  TrackingMode,
  type StandingInventory,
  type StandingInventoryListResponse,
  type StandingInventoryResponse,
  type CreateStandingInventoryRequest,
  type UpdateStandingInventoryRequest,
  type StandingInventoryAdjustRequest,
  type StandingInventoryFilters,
} from '@strap-tracker/shared/types';
import { apiClient, isAsyncWriteResponse, AsyncWriteResponse } from './client';

/**
 * Story 4.5.4: Standing Inventory API Service
 * AC #8: Engineers see "Edit" button on inventory items
 * AC #10: Modal dialog allows setting current count and target count
 */

class StandingInventoryService {
  private readonly basePath = '/standing-inventory';

  /**
   * Fetch all standing inventory items
   */
  async getAll(filters?: StandingInventoryFilters): Promise<StandingInventory[]> {
    try {
      const params = new URLSearchParams();
      if (filters?.productLine) {
        params.append('productLine', filters.productLine);
      }
      if (filters?.isActive !== undefined) {
        params.append('isActive', String(filters.isActive));
      }

      const queryString = params.toString();
      const url = queryString ? `${this.basePath}?${queryString}` : this.basePath;

      const response = await apiClient.get<StandingInventoryListResponse>(url);

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Failed to fetch standing inventory');
      }

      return response.data.data;
    } catch (error) {
      console.error('Error fetching standing inventory:', error);
      throw error;
    }
  }

  /**
   * Fetch specific standing inventory item by ID
   */
  async getById(id: string): Promise<StandingInventory> {
    try {
      const response = await apiClient.get<StandingInventoryResponse>(
        `${this.basePath}/${id}`
      );

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Failed to fetch standing inventory item');
      }

      return response.data.data;
    } catch (error) {
      console.error(`Error fetching standing inventory item ${id}:`, error);
      throw error;
    }
  }

  /**
   * Create new standing inventory target
   * Note: In CQRS mode, returns 202 Accepted with placeholder data
   */
  async create(data: CreateStandingInventoryRequest): Promise<StandingInventory> {
    try {
      const response = await apiClient.post<StandingInventoryResponse | AsyncWriteResponse>(
        this.basePath,
        data
      );

      // Handle 202 Accepted from CQRS async write pattern
      if (isAsyncWriteResponse(response)) {
        // Return placeholder - caller should refetch or wait for WebSocket update
        return {
          id: response.data.requestId,
          productLine: data.productLine,
          size: data.size || null,
          currentCount: 0,
          targetCount: data.targetCount,
          trackingMode: data.trackingMode || TrackingMode.TOTAL,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }

      const typedResponse = response.data as StandingInventoryResponse;
      if (!typedResponse.success || !typedResponse.data) {
        throw new Error(typedResponse.error || 'Failed to create standing inventory');
      }

      return typedResponse.data;
    } catch (error) {
      console.error('Error creating standing inventory:', error);
      throw error;
    }
  }

  /**
   * Update standing inventory counts
   * Note: In CQRS mode, returns 202 Accepted with placeholder data
   */
  async updateCounts(
    id: string,
    currentCount?: number,
    targetCount?: number,
    reason?: string
  ): Promise<StandingInventory> {
    try {
      const data: UpdateStandingInventoryRequest = {};

      if (currentCount !== undefined) {
        data.currentCount = currentCount;
      }

      if (targetCount !== undefined) {
        data.targetCount = targetCount;
      }

      if (reason) {
        data.reason = reason;
      }

      const response = await apiClient.put<StandingInventoryResponse | AsyncWriteResponse>(
        `${this.basePath}/${id}`,
        data
      );

      // Handle 202 Accepted from CQRS async write pattern
      if (isAsyncWriteResponse(response)) {
        // Return placeholder - caller should refetch or wait for WebSocket update
        return {
          id,
          productLine: '',
          size: null,
          currentCount: currentCount ?? 0,
          targetCount: targetCount ?? 0,
          trackingMode: TrackingMode.TOTAL,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }

      const typedResponse = response.data as StandingInventoryResponse;
      if (!typedResponse.success || !typedResponse.data) {
        throw new Error(typedResponse.error || 'Failed to update standing inventory');
      }

      return typedResponse.data;
    } catch (error) {
      console.error(`Error updating standing inventory ${id}:`, error);
      throw error;
    }
  }

  /**
   * Adjust standing inventory count by delta
   * Note: In CQRS mode, returns 202 Accepted with placeholder data
   */
  async adjustCount(id: string, delta: number, reason: string): Promise<StandingInventory> {
    try {
      const data: StandingInventoryAdjustRequest = {
        delta,
        reason,
      };

      const response = await apiClient.post<StandingInventoryResponse | AsyncWriteResponse>(
        `${this.basePath}/${id}/adjust`,
        data
      );

      // Handle 202 Accepted from CQRS async write pattern
      if (isAsyncWriteResponse(response)) {
        // Return placeholder - caller should refetch or wait for WebSocket update
        return {
          id,
          productLine: '',
          size: null,
          currentCount: delta, // Best guess - actual value computed on server
          targetCount: 0,
          trackingMode: TrackingMode.TOTAL,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }

      const typedResponse = response.data as StandingInventoryResponse;
      if (!typedResponse.success || !typedResponse.data) {
        throw new Error(typedResponse.error || 'Failed to adjust standing inventory');
      }

      return typedResponse.data;
    } catch (error) {
      console.error(`Error adjusting standing inventory ${id}:`, error);
      throw error;
    }
  }

  /**
   * Deactivate standing inventory item
   * Note: In CQRS mode, returns 202 Accepted with placeholder data
   */
  async deactivate(id: string): Promise<StandingInventory> {
    try {
      const response = await apiClient.delete<StandingInventoryResponse | AsyncWriteResponse>(
        `${this.basePath}/${id}`
      );

      // Handle 202 Accepted from CQRS async write pattern
      if (isAsyncWriteResponse(response)) {
        // Return placeholder - caller should refetch or wait for WebSocket update
        return {
          id,
          productLine: '',
          size: null,
          currentCount: 0,
          targetCount: 0,
          trackingMode: TrackingMode.TOTAL,
          isActive: false, // Deactivated
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }

      const typedResponse = response.data as StandingInventoryResponse;
      if (!typedResponse.success || !typedResponse.data) {
        throw new Error(typedResponse.error || 'Failed to deactivate standing inventory');
      }

      return typedResponse.data;
    } catch (error) {
      console.error(`Error deactivating standing inventory ${id}:`, error);
      throw error;
    }
  }
}

export const standingInventoryService = new StandingInventoryService();