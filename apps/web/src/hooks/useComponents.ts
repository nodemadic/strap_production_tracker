import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { componentService } from '@/services/api/componentService';
import { useComponentStore } from '@/stores/componentStore';
import type {
  CreateComponentDTO,
  UpdateComponentDTO,
  ComponentQueryParams,
} from '@shared/types';

/**
 * TanStack Query hooks for component management
 * Story 2.1: Component Type Management
 */

// Query keys for caching
export const componentKeys = {
  all: ['components'] as const,
  lists: () => [...componentKeys.all, 'list'] as const,
  list: (params?: ComponentQueryParams) => [...componentKeys.lists(), params] as const,
  details: () => [...componentKeys.all, 'detail'] as const,
  detail: (id: string) => [...componentKeys.details(), id] as const,
  lowStock: () => [...componentKeys.all, 'lowStock'] as const,
  byCategory: (category: string) => [...componentKeys.all, 'category', category] as const,
};

/**
 * Fetch components with filtering, sorting, and pagination
 */
export function useComponents(params?: ComponentQueryParams) {
  return useQuery({
    queryKey: componentKeys.list(params),
    queryFn: () => componentService.getComponents(params),
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

/**
 * Fetch a single component by ID
 */
export function useComponent(id: string) {
  return useQuery({
    queryKey: componentKeys.detail(id),
    queryFn: () => componentService.getComponentById(id),
    enabled: !!id,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}

/**
 * Create a new component
 */
export function useCreateComponent() {
  const queryClient = useQueryClient();
  const addComponent = useComponentStore((state) => state.addComponent);

  return useMutation({
    mutationFn: (data: CreateComponentDTO) => componentService.createComponent(data),
    onMutate: async (_newComponent) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: componentKeys.lists() });

      // Snapshot previous value
      const previousComponents = queryClient.getQueryData(componentKeys.lists());

      return { previousComponents };
    },
    onSuccess: (data) => {
      // Add to local store for immediate UI feedback
      addComponent(data);

      // Mark queries stale immediately so any future mount will refetch
      queryClient.invalidateQueries({ queryKey: componentKeys.lists() });

      // After CQRS write likely completes, actively refetch to update mounted components
      // The Writer Lambda typically takes 300-500ms to process
      setTimeout(() => {
        queryClient.refetchQueries({ queryKey: componentKeys.lists() });
      }, 1500);
    },
    onError: (_err, _newComponent, context) => {
      // Rollback on error
      if (context?.previousComponents) {
        queryClient.setQueryData(componentKeys.lists(), context.previousComponents);
      }
    },
  });
}

/**
 * Update an existing component
 */
export function useUpdateComponent() {
  const queryClient = useQueryClient();
  const updateComponentStore = useComponentStore((state) => state.updateComponent);

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateComponentDTO }) =>
      componentService.updateComponent(id, data),
    onMutate: async ({ id, data }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: componentKeys.detail(id) });

      // Snapshot previous value
      const previousComponent = queryClient.getQueryData(componentKeys.detail(id));

      // Optimistically update component
      queryClient.setQueryData(componentKeys.detail(id), (old: any) => ({
        ...old,
        ...data,
      }));

      return { previousComponent, id };
    },
    onSuccess: (data, variables) => {
      // Invalidate related queries
      queryClient.invalidateQueries({ queryKey: componentKeys.lists() });
      queryClient.setQueryData(componentKeys.detail(variables.id), data);
      // Update local store
      updateComponentStore(variables.id, data);
    },
    onError: (_err, _variables, context) => {
      // Rollback on error
      if (context?.previousComponent) {
        queryClient.setQueryData(
          componentKeys.detail(context.id),
          context.previousComponent
        );
      }
    },
  });
}

/**
 * Delete a component (soft delete)
 */
export function useDeleteComponent() {
  const queryClient = useQueryClient();
  const removeComponent = useComponentStore((state) => state.removeComponent);

  return useMutation({
    mutationFn: (id: string) => componentService.deleteComponent(id),
    onSuccess: (_data, id) => {
      // Invalidate and refetch lists
      queryClient.invalidateQueries({ queryKey: componentKeys.lists() });
      queryClient.removeQueries({ queryKey: componentKeys.detail(id) });
      // Remove from local store
      removeComponent(id);
    },
  });
}

/**
 * Bulk import components from CSV
 */
export function useBulkImportComponents() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (components: CreateComponentDTO[]) =>
      componentService.bulkImportComponents(components),
    onSuccess: () => {
      // Invalidate all component lists to refetch fresh data
      queryClient.invalidateQueries({ queryKey: componentKeys.lists() });
    },
  });
}

/**
 * Fetch low stock components
 */
export function useLowStockComponents() {
  return useQuery({
    queryKey: componentKeys.lowStock(),
    queryFn: () => componentService.getLowStockComponents(),
    staleTime: 1000 * 60 * 2, // 2 minutes (stock levels change more frequently)
  });
}

/**
 * Fetch components by category
 */
export function useComponentsByCategory(category: string) {
  return useQuery({
    queryKey: componentKeys.byCategory(category),
    queryFn: () => componentService.getComponentsByCategory(category),
    enabled: !!category,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}
