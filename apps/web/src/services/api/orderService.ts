import { apiClient, isAsyncWriteResponse, AsyncWriteResponse } from './client';
import {
  OrderStatus,
  type Order,
  type CreateOrderDTO,
  type UpdateOrderDTO,
  type CancelOrderDTO,
  type OrderFilterParams,
  type InventoryAvailability,
  type AvailableStrap,
  type AllocationResult,
  type AllocationHistoryEntry,
  type AllocationStrategy,
  type UnmetOrderDemand,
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
   *
   * Note: In CQRS mode, returns 202 Accepted with placeholder data.
   */
  async createOrder(payload: CreateOrderDTO): Promise<Order> {
    const response = await apiClient.post<{ data: Order } | AsyncWriteResponse>('/orders', payload);

    // Handle 202 Accepted from CQRS async write pattern
    if (isAsyncWriteResponse(response)) {
      return {
        id: response.data.requestId,
        orderNumber: `pending-${response.data.requestId.slice(0, 8)}`,
        customer: payload.customer,
        status: OrderStatus.Draft,
        items: payload.items.map((item) => ({
          ...item,
          allocatedQuantity: 0,
        })),
        allocatedStraps: [],
        requestedDelivery: payload.requestedDelivery,
        shippingInfo: null,
        changeHistory: [],
        notes: payload.notes || null,
        workflowVersionDefault: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: null,
        updatedBy: null,
      };
    }

    return (response.data as { data: Order }).data;
  },

  /**
   * Update an existing order (AC #4)
   * @param id - Order ID
   * @param payload - Updated order data
   * @returns Updated order
   *
   * Note: In CQRS mode, returns 202 Accepted. Caller should refetch for actual data.
   */
  async updateOrder(id: string, payload: UpdateOrderDTO): Promise<Order> {
    const response = await apiClient.put<{ data: Order } | AsyncWriteResponse>(`/orders/${id}`, payload);

    // Handle 202 Accepted from CQRS async write pattern
    if (isAsyncWriteResponse(response)) {
      // Return minimal placeholder - caller should refetch
      return {
        id,
        orderNumber: '',
        customer: payload.customer || { name: '' },
        status: payload.status || OrderStatus.Draft,
        items: payload.items || [],
        allocatedStraps: [],
        requestedDelivery: payload.requestedDelivery || null,
        shippingInfo: null,
        changeHistory: [],
        notes: payload.notes || null,
        workflowVersionDefault: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        createdBy: null,
        updatedBy: null,
      };
    }

    return (response.data as { data: Order }).data;
  },

  /**
   * Cancel an order (AC #5)
   * @param id - Order ID
   * @param reason - Cancellation reason
   *
   * Note: In CQRS mode, returns 202 Accepted. Operation completes async.
   */
  async cancelOrder(id: string, reason: string): Promise<void> {
    const payload: CancelOrderDTO = { reason };
    // DELETE with 202 doesn't need special handling - void return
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
   *
   * Note: In CQRS mode, returns 202 Accepted with optimistic result.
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
    } | AsyncWriteResponse>(`/orders/${orderId}/allocate`, {
      strapUids,
      orderItemIndex,
    });

    // Handle 202 Accepted from CQRS async write pattern
    if (isAsyncWriteResponse(response)) {
      // Return optimistic result with placeholder order - caller should refetch
      return {
        success: true, // Optimistic
        allocatedCount: strapUids.length,
        failedUids: [],
        order: {
          id: orderId,
          orderNumber: '',
          customer: { name: '' },
          status: OrderStatus.Draft,
          items: [],
          allocatedStraps: strapUids,
          requestedDelivery: null,
          shippingInfo: null,
          changeHistory: [],
          notes: null,
          workflowVersionDefault: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: null,
          updatedBy: null,
        },
      };
    }

    const data = response.data as { success: boolean; data: { order: Order; allocatedCount: number; failedUids: string[] } };
    return {
      success: data.success,
      allocatedCount: data.data.allocatedCount,
      failedUids: data.data.failedUids,
      order: data.data.order,
    };
  },

  /**
   * De-allocate straps from an order (AC #5)
   * @param orderId - Order ID
   * @param strapUids - UIDs of straps to de-allocate
   * @param reason - Reason for de-allocation (required for audit)
   * @returns De-allocation result with updated order
   *
   * Note: In CQRS mode, returns 202 Accepted with optimistic result.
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
    } | AsyncWriteResponse>(`/orders/${orderId}/deallocate`, {
      strapUids,
      reason,
    });

    // Handle 202 Accepted from CQRS async write pattern
    if (isAsyncWriteResponse(response)) {
      // Return optimistic result with placeholder order - caller should refetch
      return {
        success: true, // Optimistic
        allocatedCount: strapUids.length,
        failedUids: [],
        order: {
          id: orderId,
          orderNumber: '',
          customer: { name: '' },
          status: OrderStatus.Draft,
          items: [],
          allocatedStraps: [],
          requestedDelivery: null,
          shippingInfo: null,
          changeHistory: [],
          notes: null,
          workflowVersionDefault: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: null,
          updatedBy: null,
        },
      };
    }

    const data = response.data as { success: boolean; data: { order: Order; deallocatedCount: number; failedUids: string[] } };
    return {
      success: data.success,
      allocatedCount: data.data.deallocatedCount,
      failedUids: data.data.failedUids,
      order: data.data.order,
    };
  },

  /**
   * Auto-allocate straps to an order (AC #2)
   * @param orderId - Order ID
   * @param strategy - Allocation strategy ('fifo' or 'priority')
   * @param orderItemIndex - Optional: allocate for specific item only
   * @returns Allocation result with updated order
   *
   * Note: In CQRS mode, returns 202 Accepted with optimistic result.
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
    } | AsyncWriteResponse>(`/orders/${orderId}/auto-allocate`, {
      strategy,
      ...(orderItemIndex !== undefined && { orderItemIndex }),
    });

    // Handle 202 Accepted from CQRS async write pattern
    if (isAsyncWriteResponse(response)) {
      // Return optimistic result with placeholder order - caller should refetch
      return {
        success: true, // Optimistic - actual result after async processing
        allocatedCount: 0, // Unknown until processed
        failedUids: [],
        order: {
          id: orderId,
          orderNumber: '',
          customer: { name: '' },
          status: OrderStatus.Draft,
          items: [],
          allocatedStraps: [],
          requestedDelivery: null,
          shippingInfo: null,
          changeHistory: [],
          notes: null,
          workflowVersionDefault: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          createdBy: null,
          updatedBy: null,
        },
      };
    }

    const data = response.data as { success: boolean; data: { order: Order; allocatedCount: number; failedUids: string[] } };
    return {
      success: data.success,
      allocatedCount: data.data.allocatedCount,
      failedUids: data.data.failedUids,
      order: data.data.order,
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
    const response = await apiClient.get<{ data: UnmetOrderDemand }>('/orders/unmet-demand');
    return response.data.data;
  },
};
