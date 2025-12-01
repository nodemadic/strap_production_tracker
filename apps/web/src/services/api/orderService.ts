import { apiClient } from './client';
import type {
  Order,
  CreateOrderDTO,
  UpdateOrderDTO,
  CancelOrderDTO,
  OrderFilterParams,
  InventoryAvailability,
  AvailableStrap,
  AllocationResult,
  AllocationHistoryEntry,
  AllocationStrategy,
  UnmetOrderDemand,
} from '@shared/types';

/**
 * Order service for managing customer orders
 * Story 5.1: Order Entry and Management
 * Story 5.2: Inventory Allocation to Orders
 */
export const orderService = {
  /**
   * Create a new order (AC #1)
   * @param payload - Order creation data
   * @returns Created order
   */
  async createOrder(payload: CreateOrderDTO): Promise<Order> {
    const response = await apiClient.post<{ data: Order }>('/orders', payload);
    return response.data.data;
  },

  /**
   * Update an existing order (AC #4)
   * @param id - Order ID
   * @param payload - Updated order data
   * @returns Updated order
   */
  async updateOrder(id: string, payload: UpdateOrderDTO): Promise<Order> {
    const response = await apiClient.put<{ data: Order }>(`/orders/${id}`, payload);
    return response.data.data;
  },

  /**
   * Cancel an order (AC #5)
   * @param id - Order ID
   * @param reason - Cancellation reason
   */
  async cancelOrder(id: string, reason: string): Promise<void> {
    const payload: CancelOrderDTO = { reason };
    await apiClient.delete(`/orders/${id}`, { data: payload });
  },

  /**
   * Get order by ID (AC #2, #4)
   * @param id - Order ID
   * @returns Order details
   */
  async getOrderById(id: string): Promise<Order> {
    const response = await apiClient.get<{ data: Order }>(`/orders/${id}`);
    return response.data.data;
  },

  /**
   * Get orders with filtering (AC #6)
   * @param filters - Filter parameters
   * @returns Paginated list of orders
   */
  async getOrders(filters?: OrderFilterParams): Promise<{
    orders: Order[];
    total: number;
    page: number;
    limit: number;
  }> {
    // Convert filters to query params
    const queryParams: Record<string, string> = {};

    if (filters?.status) queryParams.status = filters.status;
    if (filters?.customer) queryParams.customer = filters.customer;
    if (filters?.fromDate) queryParams.fromDate = filters.fromDate.toISOString();
    if (filters?.toDate) queryParams.toDate = filters.toDate.toISOString();
    if (filters?.page !== undefined) queryParams.page = String(filters.page);
    if (filters?.limit !== undefined) queryParams.limit = String(filters.limit);

    const response = await apiClient.get<{
      data: Order[];
      pagination: { total: number; page: number; limit: number };
    }>('/orders', { params: queryParams });

    return {
      orders: response.data.data,
      total: response.data.pagination.total,
      page: response.data.pagination.page,
      limit: response.data.pagination.limit,
    };
  },

  /**
   * Check inventory availability for order items (AC #3)
   * @param items - Order items to check
   * @returns Availability status with missing items
   */
  async checkInventoryAvailability(
    items: Array<{ productType: string; specifications?: Record<string, any>; quantity: number }>
  ): Promise<InventoryAvailability> {
    const response = await apiClient.post<{ data: InventoryAvailability }>(
      '/orders/check-availability',
      { items }
    );
    return response.data.data;
  },

  // ============================================================================
  // Story 5.2: Inventory Allocation Methods
  // ============================================================================

  /**
   * Get available straps matching order item requirements (AC #1)
   * @param orderId - Order ID
   * @param orderItemIndex - Index of the order item
   * @param options - Sorting and pagination options
   * @returns List of available straps and total count
   */
  async getAvailableStraps(
    orderId: string,
    orderItemIndex: number,
    options?: {
      sortBy?: 'completedAt' | 'priority';
      sortOrder?: 'asc' | 'desc';
      limit?: number;
      offset?: number;
    }
  ): Promise<{ straps: AvailableStrap[]; total: number }> {
    const queryParams: Record<string, string | number> = {
      orderItemIndex,
    };

    if (options?.sortBy) queryParams.sortBy = options.sortBy;
    if (options?.sortOrder) queryParams.sortOrder = options.sortOrder;
    if (options?.limit) queryParams.limit = options.limit;
    if (options?.offset) queryParams.offset = options.offset;

    const response = await apiClient.get<{
      data: AvailableStrap[];
      total: number;
    }>(`/orders/${orderId}/available-straps`, { params: queryParams });

    return {
      straps: response.data.data,
      total: response.data.total,
    };
  },

  /**
   * Manually allocate straps to an order (AC #1, #2)
   * @param orderId - Order ID
   * @param strapUids - UIDs of straps to allocate
   * @param orderItemIndex - Index of the order item
   * @returns Allocation result with updated order
   */
  async allocateStraps(
    orderId: string,
    strapUids: string[],
    orderItemIndex: number
  ): Promise<AllocationResult> {
    const response = await apiClient.post<{
      success: boolean;
      data: {
        order: Order;
        allocatedCount: number;
        failedUids: string[];
      };
    }>(`/orders/${orderId}/allocate`, {
      strapUids,
      orderItemIndex,
    });

    return {
      success: response.data.success,
      allocatedCount: response.data.data.allocatedCount,
      failedUids: response.data.data.failedUids,
      order: response.data.data.order,
    };
  },

  /**
   * De-allocate straps from an order (AC #5)
   * @param orderId - Order ID
   * @param strapUids - UIDs of straps to de-allocate
   * @param reason - Reason for de-allocation (required for audit)
   * @returns De-allocation result with updated order
   */
  async deallocateStraps(
    orderId: string,
    strapUids: string[],
    reason: string
  ): Promise<AllocationResult> {
    const response = await apiClient.post<{
      success: boolean;
      data: {
        order: Order;
        deallocatedCount: number;
        failedUids: string[];
      };
    }>(`/orders/${orderId}/deallocate`, {
      strapUids,
      reason,
    });

    return {
      success: response.data.success,
      allocatedCount: response.data.data.deallocatedCount,
      failedUids: response.data.data.failedUids,
      order: response.data.data.order,
    };
  },

  /**
   * Auto-allocate straps to an order (AC #2)
   * @param orderId - Order ID
   * @param strategy - Allocation strategy ('fifo' or 'priority')
   * @param orderItemIndex - Optional: allocate for specific item only
   * @returns Allocation result with updated order
   */
  async autoAllocate(
    orderId: string,
    strategy: AllocationStrategy,
    orderItemIndex?: number
  ): Promise<AllocationResult> {
    const response = await apiClient.post<{
      success: boolean;
      data: {
        order: Order;
        allocatedCount: number;
        failedUids: string[];
      };
    }>(`/orders/${orderId}/auto-allocate`, {
      strategy,
      ...(orderItemIndex !== undefined && { orderItemIndex }),
    });

    return {
      success: response.data.success,
      allocatedCount: response.data.data.allocatedCount,
      failedUids: response.data.data.failedUids,
      order: response.data.data.order,
    };
  },

  /**
   * Get allocation history for an order (AC #6)
   * @param orderId - Order ID
   * @returns Allocation history entries sorted by timestamp
   */
  async getAllocationHistory(orderId: string): Promise<AllocationHistoryEntry[]> {
    const response = await apiClient.get<{ data: AllocationHistoryEntry[] }>(
      `/orders/${orderId}/allocation-history`
    );
    return response.data.data;
  },

  // ============================================================================
  // Story 5.6: Kanban Enhancements - Demand-based Strap Queuing (AC #9)
  // ============================================================================

  /**
   * Get unmet order demand aggregated by workflow
   * @returns Demand information grouped by workflow with shortfall calculations
   */
  async getUnmetDemand(): Promise<UnmetOrderDemand> {
    const response = await apiClient.get<UnmetOrderDemand>('/orders/unmet-demand');
    return response.data;
  },
};
