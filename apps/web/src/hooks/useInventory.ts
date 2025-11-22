import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  inventoryService,
  type AdjustInventoryInput,
  type BulkAdjustmentItem,
  type CreateSnapshotInput,
  type AdjustmentHistoryParams,
  type InventoryLevelsParams,
} from '@/services/api/inventoryService';
import { useInventoryStore } from '@/stores/inventoryStore';

/**
 * TanStack Query hooks for inventory management
 * Story 2.3: Inventory Tracking and Adjustments
 */

// Query keys for caching
export const inventoryKeys = {
  all: ['inventory'] as const,
  levels: () => [...inventoryKeys.all, 'levels'] as const,
  levelsList: (params?: InventoryLevelsParams) =>
    [...inventoryKeys.levels(), params] as const,
  adjustments: () => [...inventoryKeys.all, 'adjustments'] as const,
  adjustmentsList: (params?: AdjustmentHistoryParams) =>
    [...inventoryKeys.adjustments(), params] as const,
  lowStock: () => [...inventoryKeys.all, 'lowStock'] as const,
};

/**
 * Fetch inventory levels with filtering
 */
export function useInventoryLevels(params?: InventoryLevelsParams) {
  return useQuery({
    queryKey: inventoryKeys.levelsList(params),
    queryFn: () => inventoryService.getInventoryLevels(params),
    staleTime: 1000 * 30, // 30 seconds (more frequent updates for inventory)
  });
}

/**
 * Fetch low stock components
 */
export function useLowStockComponents() {
  return useQuery({
    queryKey: inventoryKeys.lowStock(),
    queryFn: () => inventoryService.getLowStockComponents(),
    staleTime: 1000 * 30, // 30 seconds
  });
}

/**
 * Fetch adjustment history with filtering and pagination
 */
export function useAdjustmentHistory(params?: AdjustmentHistoryParams) {
  return useQuery({
    queryKey: inventoryKeys.adjustmentsList(params),
    queryFn: () => inventoryService.getAdjustmentHistory(params),
    staleTime: 1000 * 60, // 1 minute
  });
}

/**
 * Adjust inventory for a single component
 */
export function useAdjustInventory() {
  const queryClient = useQueryClient();
  const updateComponentStock = useInventoryStore((state) => state.updateComponentStock);
  const addAdjustment = useInventoryStore((state) => state.addAdjustment);

  return useMutation({
    mutationFn: ({
      componentId,
      data,
    }: {
      componentId: string;
      data: AdjustInventoryInput;
    }) => inventoryService.adjustInventory(componentId, data),
    onMutate: async ({ componentId, data }) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: inventoryKeys.levels() });

      // Snapshot previous value
      const previousLevels = queryClient.getQueryData(inventoryKeys.levels());

      // Optimistic update (calculate new stock based on adjustment type)
      // This will be overwritten by the server response

      return { previousLevels };
    },
    onSuccess: (updatedComponent, variables) => {
      // Update local store with actual server response
      updateComponentStock(variables.componentId, updatedComponent.currentStock);

      // Invalidate and refetch inventory levels
      queryClient.invalidateQueries({ queryKey: inventoryKeys.levels() });

      // Invalidate adjustment history to show new adjustment
      queryClient.invalidateQueries({ queryKey: inventoryKeys.adjustments() });
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousLevels) {
        queryClient.setQueryData(inventoryKeys.levels(), context.previousLevels);
      }
    },
  });
}

/**
 * Bulk adjust inventory for multiple components
 */
export function useBulkAdjustInventory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (adjustments: BulkAdjustmentItem[]) =>
      inventoryService.bulkAdjustInventory(adjustments),
    onSuccess: () => {
      // Invalidate all inventory-related queries
      queryClient.invalidateQueries({ queryKey: inventoryKeys.levels() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.adjustments() });
      queryClient.invalidateQueries({ queryKey: inventoryKeys.lowStock() });
    },
  });
}

/**
 * Create an inventory snapshot/checkpoint
 */
export function useCreateSnapshot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateSnapshotInput) => inventoryService.createSnapshot(data),
    onSuccess: () => {
      // Snapshots don't affect current inventory, but might want to invalidate snapshot list
      // when that feature is added
    },
  });
}
