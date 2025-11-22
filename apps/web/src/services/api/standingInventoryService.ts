import {
  StandingInventory,
  StandingInventoryListResponse,
  StandingInventoryResponse,
  CreateStandingInventoryRequest,
  UpdateStandingInventoryRequest,
  StandingInventoryAdjustRequest,
  StandingInventoryFilters,
} from '@strap-tracker/shared/types';
import { apiClient } from './client';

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
   */
  async create(data: CreateStandingInventoryRequest): Promise<StandingInventory> {
    try {
      const response = await apiClient.post<StandingInventoryResponse>(
        this.basePath,
        data
      );

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Failed to create standing inventory');
      }

      return response.data.data;
    } catch (error) {
      console.error('Error creating standing inventory:', error);
      throw error;
    }
  }

  /**
   * Update standing inventory counts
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

      const response = await apiClient.put<StandingInventoryResponse>(
        `${this.basePath}/${id}`,
        data
      );

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Failed to update standing inventory');
      }

      return response.data.data;
    } catch (error) {
      console.error(`Error updating standing inventory ${id}:`, error);
      throw error;
    }
  }

  /**
   * Adjust standing inventory count by delta
   */
  async adjustCount(id: string, delta: number, reason: string): Promise<StandingInventory> {
    try {
      const data: StandingInventoryAdjustRequest = {
        delta,
        reason,
      };

      const response = await apiClient.post<StandingInventoryResponse>(
        `${this.basePath}/${id}/adjust`,
        data
      );

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Failed to adjust standing inventory');
      }

      return response.data.data;
    } catch (error) {
      console.error(`Error adjusting standing inventory ${id}:`, error);
      throw error;
    }
  }

  /**
   * Deactivate standing inventory item
   */
  async deactivate(id: string): Promise<StandingInventory> {
    try {
      const response = await apiClient.delete<StandingInventoryResponse>(
        `${this.basePath}/${id}`
      );

      if (!response.data.success || !response.data.data) {
        throw new Error(response.data.error || 'Failed to deactivate standing inventory');
      }

      return response.data.data;
    } catch (error) {
      console.error(`Error deactivating standing inventory ${id}:`, error);
      throw error;
    }
  }
}

export const standingInventoryService = new StandingInventoryService();