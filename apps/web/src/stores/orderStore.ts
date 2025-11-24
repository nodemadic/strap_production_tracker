/**
 * Order Store
 * Story 5.1: Order Entry and Management
 *
 * Zustand store for order state management with WebSocket support
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { orderService } from '@/services/api/orderService';
import type {
  Order,
  CreateOrderDTO,
  UpdateOrderDTO,
  OrderFilterParams,
  OrderStatus,
} from '@shared/types';

interface OrderState {
  // Data
  orders: Order[];
  selectedOrder: Order | null;
  filters: OrderFilterParams;

  // Pagination
  total: number;
  page: number;
  limit: number;

  // Loading states
  isLoading: boolean;
  isCreating: boolean;
  isUpdating: boolean;
  error: string | null;

  // Actions
  fetchOrders: (filters?: OrderFilterParams) => Promise<void>;
  fetchOrderById: (id: string) => Promise<void>;
  createOrder: (payload: CreateOrderDTO) => Promise<Order>;
  updateOrder: (id: string, payload: UpdateOrderDTO) => Promise<Order>;
  cancelOrder: (id: string, reason: string) => Promise<void>;
  setFilters: (filters: Partial<OrderFilterParams>) => void;
  clearFilters: () => void;
  setSelectedOrder: (order: Order | null) => void;

  // Real-time updates (for WebSocket integration)
  handleOrderCreated: (order: Order) => void;
  handleOrderUpdated: (order: Order) => void;
  handleOrderCancelled: (orderId: string) => void;
}

export const useOrderStore = create<OrderState>()(
  immer((set, get) => ({
    // Initial state
    orders: [],
    selectedOrder: null,
    filters: {
      page: 1,
      limit: 20,
    },
    total: 0,
    page: 1,
    limit: 20,
    isLoading: false,
    isCreating: false,
    isUpdating: false,
    error: null,

    // Fetch orders with filtering (AC #7)
    fetchOrders: async (filters?: OrderFilterParams) => {
      set({ isLoading: true, error: null });

      try {
        const finalFilters = filters || get().filters;
        const response = await orderService.getOrders(finalFilters);

        set({
          orders: response.orders,
          total: response.total,
          page: response.page,
          limit: response.limit,
          isLoading: false,
        });
      } catch (err: any) {
        const errorMessage =
          err.response?.data?.message ||
          err.message ||
          'Failed to fetch orders';
        set({ error: errorMessage, isLoading: false });
        throw err;
      }
    },

    // Fetch single order by ID (AC #2, #5)
    fetchOrderById: async (id: string) => {
      set({ isLoading: true, error: null });

      try {
        const order = await orderService.getOrderById(id);
        set({ selectedOrder: order, isLoading: false });
      } catch (err: any) {
        const errorMessage =
          err.response?.data?.message ||
          err.message ||
          'Failed to fetch order';
        set({ error: errorMessage, isLoading: false });
        throw err;
      }
    },

    // Create new order (AC #1)
    createOrder: async (payload: CreateOrderDTO) => {
      set({ isCreating: true, error: null });

      try {
        const order = await orderService.createOrder(payload);
        set((state) => {
          state.orders.unshift(order); // Add to beginning of list
          state.total += 1;
          state.isCreating = false;
        });
        return order;
      } catch (err: any) {
        const errorMessage =
          err.response?.data?.message ||
          err.message ||
          'Failed to create order';
        set({ error: errorMessage, isCreating: false });
        throw err;
      }
    },

    // Update existing order (AC #5)
    updateOrder: async (id: string, payload: UpdateOrderDTO) => {
      set({ isUpdating: true, error: null });

      try {
        const updatedOrder = await orderService.updateOrder(id, payload);

        set((state) => {
          // Update in orders list
          const index = state.orders.findIndex((o) => o.id === id);
          if (index !== -1) {
            state.orders[index] = updatedOrder;
          }

          // Update selected order if it's the same
          if (state.selectedOrder?.id === id) {
            state.selectedOrder = updatedOrder;
          }

          state.isUpdating = false;
        });

        return updatedOrder;
      } catch (err: any) {
        const errorMessage =
          err.response?.data?.message ||
          err.message ||
          'Failed to update order';
        set({ error: errorMessage, isUpdating: false });
        throw err;
      }
    },

    // Cancel order (AC #6)
    cancelOrder: async (id: string, reason: string) => {
      set({ isUpdating: true, error: null });

      try {
        await orderService.cancelOrder(id, reason);

        set((state) => {
          // Update order status to Cancelled in local state
          const index = state.orders.findIndex((o) => o.id === id);
          if (index !== -1) {
            state.orders[index].status = 'Cancelled' as OrderStatus;
          }

          // Update selected order if it's the same
          if (state.selectedOrder?.id === id) {
            state.selectedOrder.status = 'Cancelled' as OrderStatus;
          }

          state.isUpdating = false;
        });
      } catch (err: any) {
        const errorMessage =
          err.response?.data?.message ||
          err.message ||
          'Failed to cancel order';
        set({ error: errorMessage, isUpdating: false });
        throw err;
      }
    },

    // Set filters (AC #7)
    setFilters: (filters: Partial<OrderFilterParams>) => {
      set((state) => {
        state.filters = { ...state.filters, ...filters };
      });

      // Re-fetch with new filters
      get().fetchOrders();
    },

    // Clear all filters (AC #7)
    clearFilters: () => {
      set({
        filters: {
          page: 1,
          limit: 20,
        },
      });

      // Re-fetch with cleared filters
      get().fetchOrders();
    },

    // Set selected order
    setSelectedOrder: (order: Order | null) => {
      set({ selectedOrder: order });
    },

    // Real-time update handlers (for WebSocket)
    handleOrderCreated: (order: Order) => {
      set((state) => {
        // Add to orders list if not already present
        if (!state.orders.find((o) => o.id === order.id)) {
          state.orders.unshift(order);
          state.total += 1;
        }
      });
    },

    handleOrderUpdated: (order: Order) => {
      set((state) => {
        // Update in orders list
        const index = state.orders.findIndex((o) => o.id === order.id);
        if (index !== -1) {
          state.orders[index] = order;
        }

        // Update selected order if it's the same
        if (state.selectedOrder?.id === order.id) {
          state.selectedOrder = order;
        }
      });
    },

    handleOrderCancelled: (orderId: string) => {
      set((state) => {
        // Update order status to Cancelled
        const index = state.orders.findIndex((o) => o.id === orderId);
        if (index !== -1) {
          state.orders[index].status = 'Cancelled' as OrderStatus;
        }

        // Update selected order if it's the same
        if (state.selectedOrder?.id === orderId) {
          state.selectedOrder.status = 'Cancelled' as OrderStatus;
        }
      });
    },
  }))
);
