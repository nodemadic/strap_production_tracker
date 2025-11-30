/**
 * TanStack Query hooks for Product Line functionality
 * Story 5.4: Product Line Management
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { productLineService } from '@/services/api/productLineService';
import type {
  ProductLineListQuery,
  CreateProductLineRequest,
  UpdateProductLineRequest,
} from '@shared/types';

// Query keys for caching
export const productLineKeys = {
  all: ['productLines'] as const,
  lists: () => [...productLineKeys.all, 'list'] as const,
  list: (query?: ProductLineListQuery) => [...productLineKeys.lists(), query] as const,
  details: () => [...productLineKeys.all, 'detail'] as const,
  detail: (id: string) => [...productLineKeys.details(), id] as const,
  workflows: (id: string) => [...productLineKeys.detail(id), 'workflows'] as const,
  canDelete: (id: string) => [...productLineKeys.detail(id), 'canDelete'] as const,
};

/**
 * Get all product lines with optional filtering
 * AC #1, #7
 */
export function useProductLines(query?: ProductLineListQuery) {
  return useQuery({
    queryKey: productLineKeys.list(query),
    queryFn: () => productLineService.getProductLines(query),
    staleTime: 1000 * 30, // 30 seconds
  });
}

/**
 * Get a specific product line by ID
 * AC #1
 */
export function useProductLine(id: string | undefined) {
  return useQuery({
    queryKey: productLineKeys.detail(id || ''),
    queryFn: () => productLineService.getProductLineById(id!),
    enabled: !!id,
    staleTime: 1000 * 60, // 1 minute
  });
}

/**
 * Get workflows for a product line
 * AC #3
 */
export function useProductLineWorkflows(id: string | undefined) {
  return useQuery({
    queryKey: productLineKeys.workflows(id || ''),
    queryFn: () => productLineService.getProductLineWorkflows(id!),
    enabled: !!id,
    staleTime: 1000 * 60,
  });
}

/**
 * Check if a product line can be deleted
 * AC #6
 */
export function useCanDeleteProductLine(id: string | undefined) {
  return useQuery({
    queryKey: productLineKeys.canDelete(id || ''),
    queryFn: () => productLineService.checkCanDelete(id!),
    enabled: !!id,
    staleTime: 1000 * 30,
  });
}

/**
 * Create a new product line
 * AC #1
 */
export function useCreateProductLine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateProductLineRequest) =>
      productLineService.createProductLine(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productLineKeys.lists() });
    },
  });
}

/**
 * Update an existing product line
 * AC #1
 */
export function useUpdateProductLine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: UpdateProductLineRequest;
    }) => productLineService.updateProductLine(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: productLineKeys.lists() });
      queryClient.invalidateQueries({
        queryKey: productLineKeys.detail(variables.id),
      });
    },
  });
}

/**
 * Archive (soft delete) a product line
 * AC #1, #6
 */
export function useArchiveProductLine() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => productLineService.archiveProductLine(id),
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: productLineKeys.lists() });
      queryClient.invalidateQueries({ queryKey: productLineKeys.detail(id) });
    },
  });
}
