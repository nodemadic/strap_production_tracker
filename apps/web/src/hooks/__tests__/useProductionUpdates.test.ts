/**
 * useProductionUpdates Hook Tests
 * Story 4.5.2: Dashboard & Production Page Enhancements
 * Tests AC #6 (Real-time updates)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useProductionUpdates } from '../useProductionUpdates';
import { io } from 'socket.io-client';
import { useAuthStore } from '@/stores/authStore';
import type { Mock } from 'vitest';

// Mock socket.io-client
vi.mock('socket.io-client', () => ({
  io: vi.fn(),
}));

// Mock auth store
vi.mock('@/stores/authStore', () => ({
  useAuthStore: vi.fn(() => ({
    token: 'test-token-123',
  })),
}));

describe('useProductionUpdates - Story 4.5.2 (AC 6)', () => {
  let mockSocket: any;

  beforeEach(() => {
    // Create a mock socket with all necessary methods
    mockSocket = {
      on: vi.fn(),
      emit: vi.fn(),
      disconnect: vi.fn(),
      connected: true,
    };

    vi.mocked(io).mockReturnValue(mockSocket as any);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Socket Connection', () => {
    it('should connect to WebSocket server with auth token', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      expect(io).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          auth: {
            token: 'test-token-123',
          },
          transports: ['websocket'],
        })
      );
    });

    it('should not connect when enabled is false', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: false,
        })
      );

      expect(io).not.toHaveBeenCalled();
    });

    it('should not connect when token is missing', () => {
      // Mock auth store to return no token
      vi.mocked(useAuthStore).mockReturnValueOnce({
        token: null,
      });

      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      expect(io).not.toHaveBeenCalled();
    });

    it('should disconnect socket on unmount', () => {
      const { unmount } = renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      unmount();

      expect(mockSocket.disconnect).toHaveBeenCalled();
    });
  });

  describe('Workflow Room Management', () => {
    it('should join workflow room when workflowId provided', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
          workflowId: 'workflow-123',
        })
      );

      expect(mockSocket.emit).toHaveBeenCalledWith('join-workflow', {
        workflowId: 'workflow-123',
      });
    });

    it('should not join workflow room when workflowId not provided', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      expect(mockSocket.emit).not.toHaveBeenCalledWith(
        'join-workflow',
        expect.anything()
      );
    });

    it('should leave workflow room on unmount', () => {
      const { unmount } = renderHook(() =>
        useProductionUpdates({
          enabled: true,
          workflowId: 'workflow-123',
        })
      );

      unmount();

      expect(mockSocket.emit).toHaveBeenCalledWith('leave-workflow', {
        workflowId: 'workflow-123',
      });
    });
  });

  describe('Event Listeners (AC #6)', () => {
    it('should register listener for strap.completed event', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      expect(mockSocket.on).toHaveBeenCalledWith(
        'strap.completed',
        expect.any(Function)
      );
    });

    it('should register listener for strap.moved event', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      expect(mockSocket.on).toHaveBeenCalledWith(
        'strap.moved',
        expect.any(Function)
      );
    });

    it('should register listener for strap.created event', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      expect(mockSocket.on).toHaveBeenCalledWith(
        'strap.created',
        expect.any(Function)
      );
    });

    it('should register listener for strap.scrapped event', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      expect(mockSocket.on).toHaveBeenCalledWith(
        'strap.scrapped',
        expect.any(Function)
      );
    });
  });

  describe('Event Callbacks (AC #6)', () => {
    it('should call onStrapCompleted when strap.completed event fires', async () => {
      const onStrapCompleted = vi.fn();

      renderHook(() =>
        useProductionUpdates({
          enabled: true,
          onStrapCompleted,
        })
      );

      // Get the registered callback for strap.completed
      const completedCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.completed'
      )?.[1];

      expect(completedCallback).toBeDefined();

      // Simulate the event
      completedCallback?.({ strapId: 'strap-123' });

      await waitFor(() => {
        expect(onStrapCompleted).toHaveBeenCalled();
      });
    });

    it('should call onStrapMoved when strap.moved event fires', async () => {
      const onStrapMoved = vi.fn();

      renderHook(() =>
        useProductionUpdates({
          enabled: true,
          onStrapMoved,
        })
      );

      // Get the registered callback for strap.moved
      const movedCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.moved'
      )?.[1];

      expect(movedCallback).toBeDefined();

      // Simulate the event
      movedCallback?.({ strapId: 'strap-123', fromColumn: 'A', toColumn: 'B' });

      await waitFor(() => {
        expect(onStrapMoved).toHaveBeenCalled();
      });
    });

    it('should call onStrapCreated when strap.created event fires', async () => {
      const onStrapCreated = vi.fn();

      renderHook(() =>
        useProductionUpdates({
          enabled: true,
          onStrapCreated,
        })
      );

      // Get the registered callback for strap.created
      const createdCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.created'
      )?.[1];

      expect(createdCallback).toBeDefined();

      // Simulate the event
      createdCallback?.({ strapId: 'strap-123' });

      await waitFor(() => {
        expect(onStrapCreated).toHaveBeenCalled();
      });
    });

    it('should call onStrapScrapped when strap.scrapped event fires', async () => {
      const onStrapScrapped = vi.fn();

      renderHook(() =>
        useProductionUpdates({
          enabled: true,
          onStrapScrapped,
        })
      );

      // Get the registered callback for strap.scrapped
      const scrappedCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.scrapped'
      )?.[1];

      expect(scrappedCallback).toBeDefined();

      // Simulate the event
      scrappedCallback?.({ strapId: 'strap-123' });

      await waitFor(() => {
        expect(onStrapScrapped).toHaveBeenCalled();
      });
    });

    it('should not error when callbacks are not provided', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      // Get callbacks and execute them without errors
      const completedCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.completed'
      )?.[1];

      const movedCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.moved'
      )?.[1];

      const createdCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.created'
      )?.[1];

      const scrappedCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.scrapped'
      )?.[1];

      // Should not throw when called without callbacks
      expect(() => completedCallback?.({ strapId: 'strap-123' })).not.toThrow();
      expect(() => movedCallback?.({ strapId: 'strap-123' })).not.toThrow();
      expect(() => createdCallback?.({ strapId: 'strap-123' })).not.toThrow();
      expect(() => scrappedCallback?.({ strapId: 'strap-123' })).not.toThrow();
    });
  });

  describe('Return Value', () => {
    it('should return socket instance after connection', async () => {
      const { result, rerender } = renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      // Wait for the effect to run (io to be called)
      await waitFor(() => {
        expect(io).toHaveBeenCalled();
      });

      // Force a rerender to get the updated ref value
      rerender();

      // Now the socket ref should be populated
      expect(result.current.socket).toBeTruthy();
    });

    it('should return null socket when not connected', () => {
      const { result } = renderHook(() =>
        useProductionUpdates({
          enabled: false,
        })
      );

      expect(result.current.socket).toBeNull();
    });
  });

  describe('Hook Dependency Updates', () => {
    it('should reconnect when workflowId changes', () => {
      const { rerender } = renderHook(
        ({ workflowId }) =>
          useProductionUpdates({
            enabled: true,
            workflowId,
          }),
        {
          initialProps: { workflowId: 'workflow-1' },
        }
      );

      // Clear previous calls
      vi.clearAllMocks();

      // Change workflowId
      rerender({ workflowId: 'workflow-2' });

      // Should disconnect old socket and create new one
      expect(mockSocket.disconnect).toHaveBeenCalled();
      expect(io).toHaveBeenCalled();
    });

    it('should reconnect when enabled changes from false to true', () => {
      const { rerender } = renderHook(
        ({ enabled }) =>
          useProductionUpdates({
            enabled,
          }),
        {
          initialProps: { enabled: false },
        }
      );

      expect(io).not.toHaveBeenCalled();

      // Enable the hook
      rerender({ enabled: true });

      expect(io).toHaveBeenCalled();
    });

    it('should disconnect when enabled changes from true to false', () => {
      const { rerender } = renderHook(
        ({ enabled }) =>
          useProductionUpdates({
            enabled,
          }),
        {
          initialProps: { enabled: true },
        }
      );

      expect(io).toHaveBeenCalled();

      // Disable the hook
      rerender({ enabled: false });

      expect(mockSocket.disconnect).toHaveBeenCalled();
    });
  });

  describe('Console Logging', () => {
    beforeEach(() => {
      vi.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should log strap completed event data', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      const completedCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.completed'
      )?.[1];

      const eventData = { strapId: 'strap-123', workflowId: 'workflow-1' };
      completedCallback?.(eventData);

      expect(console.log).toHaveBeenCalledWith('Strap completed:', eventData);
    });

    it('should log strap moved event data', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      const movedCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.moved'
      )?.[1];

      const eventData = { strapId: 'strap-123', fromColumn: 'A', toColumn: 'B' };
      movedCallback?.(eventData);

      expect(console.log).toHaveBeenCalledWith('Strap moved:', eventData);
    });

    it('should log strap created event data', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      const createdCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.created'
      )?.[1];

      const eventData = { strapId: 'strap-123', workflowId: 'workflow-1' };
      createdCallback?.(eventData);

      expect(console.log).toHaveBeenCalledWith('Strap created:', eventData);
    });

    it('should log strap scrapped event data', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      const scrappedCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.scrapped'
      )?.[1];

      const eventData = { strapId: 'strap-123', reason: 'defective' };
      scrappedCallback?.(eventData);

      expect(console.log).toHaveBeenCalledWith('Strap scrapped:', eventData);
    });
  });

  describe('Multiple Callbacks', () => {
    it('should handle all callbacks being provided', async () => {
      const onStrapCompleted = vi.fn();
      const onStrapMoved = vi.fn();
      const onStrapCreated = vi.fn();
      const onStrapScrapped = vi.fn();

      renderHook(() =>
        useProductionUpdates({
          enabled: true,
          onStrapCompleted,
          onStrapMoved,
          onStrapCreated,
          onStrapScrapped,
        })
      );

      // Trigger all events
      const completedCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.completed'
      )?.[1];
      const movedCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.moved'
      )?.[1];
      const createdCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.created'
      )?.[1];
      const scrappedCallback = mockSocket.on.mock.calls.find(
        (call: any) => call[0] === 'strap.scrapped'
      )?.[1];

      completedCallback?.({});
      movedCallback?.({});
      createdCallback?.({});
      scrappedCallback?.({});

      await waitFor(() => {
        expect(onStrapCompleted).toHaveBeenCalled();
        expect(onStrapMoved).toHaveBeenCalled();
        expect(onStrapCreated).toHaveBeenCalled();
        expect(onStrapScrapped).toHaveBeenCalled();
      });
    });
  });

  describe('Environment Configuration', () => {
    it('should connect to WebSocket URL (environment-dependent)', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      // Just verify it connects to some WebSocket URL
      // The actual URL is determined by import.meta.env.VITE_WS_URL at module load time
      expect(io).toHaveBeenCalledWith(
        expect.stringMatching(/^(http|ws):\/\//),
        expect.any(Object)
      );
    });

    it('should use default localhost when no env var set', () => {
      // This test verifies the behavior seen in test environment
      // where VITE_WS_URL is not set, so it uses ws://localhost:3000
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      const callArgs = vi.mocked(io).mock.calls[0];
      expect(callArgs[0]).toMatch(/localhost:3000/);
    });
  });
});
