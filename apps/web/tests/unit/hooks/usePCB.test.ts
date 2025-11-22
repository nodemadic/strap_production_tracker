import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useNextSerial, useCreatePCB, useBulkCreatePCBs } from '@/hooks/usePCB';
import * as pcbService from '@/services/api/pcbService';

// Mock PCB service
vi.mock('@/services/api/pcbService', () => ({
  getNextSerial: vi.fn(),
  createPCB: vi.fn(),
  createBulkPCBs: vi.fn(),
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('usePCB Hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('useNextSerial', () => {
    it('should fetch next serial number successfully', async () => {
      const mockSerial = { serialNumber: '000042' };
      vi.mocked(pcbService.getNextSerial).mockResolvedValue(mockSerial);

      const { result } = renderHook(() => useNextSerial(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockSerial);
      expect(pcbService.getNextSerial).toHaveBeenCalledTimes(1);
    });

    it('should handle error when fetching next serial fails', async () => {
      const error = new Error('Failed to fetch next serial');
      vi.mocked(pcbService.getNextSerial).mockRejectedValue(error);

      const { result } = renderHook(() => useNextSerial(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      expect(result.current.error).toBeTruthy();
    });

    it('should refetch on every mount (no caching)', async () => {
      const mockSerial = { serialNumber: '000001' };
      vi.mocked(pcbService.getNextSerial).mockResolvedValue(mockSerial);

      const { result, rerender } = renderHook(() => useNextSerial(), {
        wrapper: createWrapper(),
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(pcbService.getNextSerial).toHaveBeenCalledTimes(1);

      // Refetch manually
      result.current.refetch();

      await waitFor(() => {
        expect(pcbService.getNextSerial).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe('useCreatePCB', () => {
    it('should create PCB successfully', async () => {
      const mockPCB = {
        id: '1',
        serialNumber: '000001',
        firmwareVersion: 'v1.0.0',
        componentId: 'comp-123',
        status: 'Flashed' as const,
        flashedAt: '2025-10-21T00:00:00Z',
        flashedBy: 'user-123',
        createdAt: '2025-10-21T00:00:00Z',
        updatedAt: '2025-10-21T00:00:00Z',
      };

      const createRequest = {
        serialNumber: '000001',
        firmwareVersion: 'v1.0.0',
        componentId: 'comp-123',
      };

      vi.mocked(pcbService.createPCB).mockResolvedValue(mockPCB);

      const { result } = renderHook(() => useCreatePCB(), {
        wrapper: createWrapper(),
      });

      result.current.mutate(createRequest);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockPCB);
      expect(pcbService.createPCB).toHaveBeenCalledWith(createRequest);
    });

    it('should handle error when PCB creation fails', async () => {
      const error = {
        response: {
          data: {
            error: {
              message: 'Serial number already exists',
            },
          },
        },
      };

      const createRequest = {
        serialNumber: '000001',
        firmwareVersion: 'v1.0.0',
        componentId: 'comp-123',
      };

      vi.mocked(pcbService.createPCB).mockRejectedValue(error);

      const { result } = renderHook(() => useCreatePCB(), {
        wrapper: createWrapper(),
      });

      result.current.mutate(createRequest);

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      expect(result.current.error).toBeTruthy();
    });

    it('should call onSuccess callback when provided', async () => {
      const mockPCB = {
        id: '1',
        serialNumber: '000001',
        firmwareVersion: 'v1.0.0',
        componentId: 'comp-123',
        status: 'Flashed' as const,
        flashedAt: '2025-10-21T00:00:00Z',
        flashedBy: 'user-123',
        createdAt: '2025-10-21T00:00:00Z',
        updatedAt: '2025-10-21T00:00:00Z',
      };

      const createRequest = {
        serialNumber: '000001',
        firmwareVersion: 'v1.0.0',
        componentId: 'comp-123',
      };

      const onSuccess = vi.fn();

      vi.mocked(pcbService.createPCB).mockResolvedValue(mockPCB);

      const { result } = renderHook(() => useCreatePCB(onSuccess), {
        wrapper: createWrapper(),
      });

      result.current.mutate(createRequest);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(onSuccess).toHaveBeenCalledWith(mockPCB);
    });
  });

  describe('useBulkCreatePCBs', () => {
    it('should create multiple PCBs successfully', async () => {
      const mockPCBs = [
        {
          id: '1',
          serialNumber: '000001',
          firmwareVersion: 'v1.0.0',
          componentId: 'comp-123',
          status: 'Flashed' as const,
          flashedAt: '2025-10-21T00:00:00Z',
          flashedBy: 'user-123',
          createdAt: '2025-10-21T00:00:00Z',
          updatedAt: '2025-10-21T00:00:00Z',
        },
        {
          id: '2',
          serialNumber: '000002',
          firmwareVersion: 'v1.0.0',
          componentId: 'comp-123',
          status: 'Flashed' as const,
          flashedAt: '2025-10-21T00:00:00Z',
          flashedBy: 'user-123',
          createdAt: '2025-10-21T00:00:00Z',
          updatedAt: '2025-10-21T00:00:00Z',
        },
      ];

      const bulkRequest = [
        {
          serialNumber: '000001',
          firmwareVersion: 'v1.0.0',
          componentId: 'comp-123',
        },
        {
          serialNumber: '000002',
          firmwareVersion: 'v1.0.0',
          componentId: 'comp-123',
        },
      ];

      vi.mocked(pcbService.createBulkPCBs).mockResolvedValue(mockPCBs);

      const { result } = renderHook(() => useBulkCreatePCBs(), {
        wrapper: createWrapper(),
      });

      result.current.mutate(bulkRequest);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(mockPCBs);
      expect(pcbService.createBulkPCBs).toHaveBeenCalledWith(bulkRequest);
    });

    it('should handle error when bulk creation fails', async () => {
      const error = {
        response: {
          data: {
            error: {
              message: 'Duplicate serial number in batch',
            },
          },
        },
      };

      const bulkRequest = [
        {
          serialNumber: '000001',
          firmwareVersion: 'v1.0.0',
          componentId: 'comp-123',
        },
      ];

      vi.mocked(pcbService.createBulkPCBs).mockRejectedValue(error);

      const { result } = renderHook(() => useBulkCreatePCBs(), {
        wrapper: createWrapper(),
      });

      result.current.mutate(bulkRequest);

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      expect(result.current.error).toBeTruthy();
    });

    it('should call onSuccess callback when provided', async () => {
      const mockPCBs = [
        {
          id: '1',
          serialNumber: '000001',
          firmwareVersion: 'v1.0.0',
          componentId: 'comp-123',
          status: 'Flashed' as const,
          flashedAt: '2025-10-21T00:00:00Z',
          flashedBy: 'user-123',
          createdAt: '2025-10-21T00:00:00Z',
          updatedAt: '2025-10-21T00:00:00Z',
        },
      ];

      const bulkRequest = [
        {
          serialNumber: '000001',
          firmwareVersion: 'v1.0.0',
          componentId: 'comp-123',
        },
      ];

      const onSuccess = vi.fn();

      vi.mocked(pcbService.createBulkPCBs).mockResolvedValue(mockPCBs);

      const { result } = renderHook(() => useBulkCreatePCBs(onSuccess), {
        wrapper: createWrapper(),
      });

      result.current.mutate(bulkRequest);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(onSuccess).toHaveBeenCalledWith(mockPCBs);
    });
  });
});
