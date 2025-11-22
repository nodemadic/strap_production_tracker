import { create } from 'zustand';
import type { Component, ComponentQueryParams } from '@shared/types';

interface ComponentFilters {
  category?: string;
  subCategory?: string;
  search?: string;
  lowStock?: boolean;
  includeInactive?: boolean;
}

interface ComponentState {
  components: Component[];
  selectedComponent: Component | null;
  filters: ComponentFilters;
  loading: boolean;
  error: string | null;

  // Actions
  setComponents: (components: Component[]) => void;
  setSelectedComponent: (component: Component | null) => void;
  setFilters: (filters: ComponentFilters) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearFilters: () => void;
  addComponent: (component: Component) => void;
  updateComponent: (id: string, updates: Partial<Component>) => void;
  removeComponent: (id: string) => void;
}

/**
 * Component store using Zustand
 * Story 2.1: Component Type Management
 *
 * Note: For server state (data fetching, caching), use TanStack Query hooks
 * This store is for UI state (filters, loading, errors, optimistic updates)
 */
export const useComponentStore = create<ComponentState>((set) => ({
  components: [],
  selectedComponent: null,
  filters: {},
  loading: false,
  error: null,

  setComponents: (components) => {
    set({ components, error: null });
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

  addComponent: (component) => {
    set((state) => ({
      components: [component, ...state.components],
    }));
  },

  updateComponent: (id, updates) => {
    set((state) => ({
      components: state.components.map((comp) =>
        comp.id === id ? { ...comp, ...updates } : comp
      ),
      selectedComponent:
        state.selectedComponent?.id === id
          ? { ...state.selectedComponent, ...updates }
          : state.selectedComponent,
    }));
  },

  removeComponent: (id) => {
    set((state) => ({
      components: state.components.filter((comp) => comp.id !== id),
      selectedComponent:
        state.selectedComponent?.id === id ? null : state.selectedComponent,
    }));
  },
}));
