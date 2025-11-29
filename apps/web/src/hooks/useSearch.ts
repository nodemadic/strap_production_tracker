/**
 * TanStack Query hooks for search functionality
 * Story 5.3: Advanced Component Search
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { searchService, type SearchStrapsParams } from '@/services/api/searchService';
import type { CreateSavedSearchRequest } from '@shared/types';

// Query keys for caching
export const searchKeys = {
  all: ['search'] as const,
  straps: () => [...searchKeys.all, 'straps'] as const,
  strapsList: (params: SearchStrapsParams) =>
    [...searchKeys.straps(), params] as const,
  savedSearches: () => [...searchKeys.all, 'savedSearches'] as const,
  savedSearch: (id: string) => [...searchKeys.savedSearches(), id] as const,
};

/**
 * Search straps by component combinations
 * AC #1, #2, #3, #7
 */
export function useStrapSearch(params: SearchStrapsParams, enabled = true) {
  return useQuery({
    queryKey: searchKeys.strapsList(params),
    queryFn: () => searchService.searchStraps(params),
    enabled,
    staleTime: 1000 * 30, // 30 seconds
  });
}

/**
 * Export search results to CSV
 * AC #4
 */
export function useExportSearchResults() {
  return useMutation({
    mutationFn: async (params: SearchStrapsParams) => {
      const blob = await searchService.exportToCSV(params);
      // Create download link
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `strap-search-export-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    },
  });
}

/**
 * Get all saved searches for current user
 * AC #5
 */
export function useSavedSearches() {
  return useQuery({
    queryKey: searchKeys.savedSearches(),
    queryFn: () => searchService.getSavedSearches(),
    staleTime: 1000 * 60, // 1 minute
  });
}

/**
 * Get a specific saved search
 */
export function useSavedSearch(id: string | undefined) {
  return useQuery({
    queryKey: searchKeys.savedSearch(id || ''),
    queryFn: () => searchService.getSavedSearchById(id!),
    enabled: !!id,
    staleTime: 1000 * 60,
  });
}

/**
 * Create a new saved search
 * AC #5
 */
export function useCreateSavedSearch() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateSavedSearchRequest) =>
      searchService.createSavedSearch(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: searchKeys.savedSearches() });
    },
  });
}

/**
 * Update an existing saved search
 */
export function useUpdateSavedSearch() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: Partial<CreateSavedSearchRequest>;
    }) => searchService.updateSavedSearch(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: searchKeys.savedSearches() });
      queryClient.invalidateQueries({
        queryKey: searchKeys.savedSearch(variables.id),
      });
    },
  });
}

/**
 * Delete a saved search
 */
export function useDeleteSavedSearch() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => searchService.deleteSavedSearch(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: searchKeys.savedSearches() });
    },
  });
}
