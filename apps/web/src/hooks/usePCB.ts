import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { pcbService } from '@/services/api/pcbService';
import type { CreatePCBRequest, NextSerialResponse } from '@shared/types';

/**
 * TanStack Query hooks for PCB management
 * Story 2.2: PCB Serial Number Assignment System
 */

// Query keys for caching
export const pcbKeys = {
  all: ['pcbs'] as const,
  nextSerial: () => [...pcbKeys.all, 'nextSerial'] as const,
};

/**
 * Fetch the next available PCB serial number
 */
export function useNextSerial() {
  return useQuery<NextSerialResponse>({
    queryKey: pcbKeys.nextSerial(),
    queryFn: () => pcbService.getNextSerial(),
    staleTime: 0, // Always fetch fresh to prevent duplicates
    gcTime: 0, // Don't cache serial numbers (renamed from cacheTime in v5)
  });
}

/**
 * Create a new PCB record after DFU flashing
 */
export function useCreatePCB() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreatePCBRequest) => pcbService.createPCB(data),
    onSuccess: () => {
      // Invalidate next serial query to get fresh serial number
      queryClient.invalidateQueries({ queryKey: pcbKeys.nextSerial() });
    },
  });
}

/**
 * Bulk create multiple PCB records
 */
export function useBulkCreatePCBs() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (pcbs: CreatePCBRequest[]) => pcbService.createBulkPCBs(pcbs),
    onSuccess: () => {
      // Invalidate next serial query to get fresh serial number
      queryClient.invalidateQueries({ queryKey: pcbKeys.nextSerial() });
    },
  });
}
