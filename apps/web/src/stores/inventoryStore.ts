import { create } from 'zustand';
import type { Component, InventoryAdjustment } from '@shared/types';

interface InventoryFilters {
  category?: string;
  lowStock?: boolean;
  componentId?: string;
  startDate?: string;
  endDate?: string;
  userId?: string;
}

interface InventoryState {
  inventoryLevels: Component[];
  adjustmentHistory: InventoryAdjustment[];
  selectedComponent: Component | null;
  filters: InventoryFilters;
  loading: boolean;
  error: string | null;

  // Actions
  setInventoryLevels: (levels: Component[]) => void;
  setAdjustmentHistory: (history: InventoryAdjustment[]) => void;
  setSelectedComponent: (component: Component | null) => void;
  setFilters: (filters: InventoryFilters) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearFilters: () => void;
  updateComponentStock: (componentId: string, newStock: number) => void;
  addAdjustment: (adjustment: InventoryAdjustment) => void;
}

/**
 * Inventory store using Zustand
 * Story 2.3: Inventory Tracking and Adjustments
 *
 * Note: For server state (data fetching, caching), use TanStack Query hooks
 * This store is for UI state (filters, loading, errors, optimistic updates)
 */
export const useInventoryStore = create<InventoryState>((set) => ({
  inventoryLevels: [],
  adjustmentHistory: [],
  selectedComponent: null,
  filters: {},
  loading: false,
  error: null,

  setInventoryLevels: (levels) => {
    set({ inventoryLevels: levels, error: null });
  },

  setAdjustmentHistory: (history) => {
    set({ adjustmentHistory: history, error: null });
  },

  setSelectedComponent: (component) => {
    set({ selectedComponent: component });
  },

  setFilters: (filters) => {
    set({ filters });
  },

  setLoading: (loading) => {
    set({ loading });
  },

  setError: (error) => {
    set({ error });
  },

  clearFilters: () => {
    set({ filters: {} });
  },

  updateComponentStock: (componentId, newStock) => {
    set((state) => ({
      inventoryLevels: state.inventoryLevels.map((component) =>
        component.id === componentId
          ? { ...component, currentStock: newStock }
          : component
      ),
      selectedComponent:
        state.selectedComponent?.id === componentId
          ? { ...state.selectedComponent, currentStock: newStock }
          : state.selectedComponent,
    }));
  },

  addAdjustment: (adjustment) => {
    set((state) => ({
      adjustmentHistory: [adjustment, ...state.adjustmentHistory],
    }));
  },
}));
