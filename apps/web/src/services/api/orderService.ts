import { apiClient } from './client';
import type {
  Order,
  CreateOrderDTO,
  UpdateOrderDTO,
  CancelOrderDTO,
  OrderFilterParams,
  InventoryAvailability,
  LeadTimeCalculation,
} from '@shared/types';

/**
 * Order service for managing customer orders
 * Story 5.1: Order Entry and Management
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
   * Update an existing order (AC #5)
   * @param id - Order ID
   * @param payload - Updated order data
   * @returns Updated order
   */
  async updateOrder(id: string, payload: UpdateOrderDTO): Promise<Order> {
    const response = await apiClient.put<{ data: Order }>(`/orders/${id}`, payload);
    return response.data.data;
  },

  /**
   * Cancel an order (AC #6)
   * @param id - Order ID
   * @param reason - Cancellation reason
   */
  async cancelOrder(id: string, reason: string): Promise<void> {
    const payload: CancelOrderDTO = { reason };
    await apiClient.delete(`/orders/${id}`, { data: payload });
  },

  /**
   * Get order by ID (AC #2, #5)
   * @param id - Order ID
   * @returns Order details
   */
  async getOrderById(id: string): Promise<Order> {
    const response = await apiClient.get<{ data: Order }>(`/orders/${id}`);
    return response.data.data;
  },

  /**
   * Get orders with filtering (AC #7)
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

  /**
   * Calculate lead time for order items (AC #4)
   * @param items - Order items for lead time calculation
   * @returns Lead time calculation with production timeline
   */
  async calculateLeadTime(
    items: Array<{ productType: string; quantity: number }>
  ): Promise<LeadTimeCalculation> {
    const response = await apiClient.post<{ data: LeadTimeCalculation }>(
      '/orders/calculate-lead-time',
      { items }
    );
    return response.data.data;
  },
};
