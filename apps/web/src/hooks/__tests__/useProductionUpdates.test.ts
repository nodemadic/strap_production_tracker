/**
 * useProductionUpdates Hook Tests
 * Story 4.5.2: Dashboard & Production Page Enhancements
 * Tests AC #6 (Real-time updates)
 * Updated for native WebSocket (Story 6.0.5)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useProductionUpdates } from '../useProductionUpdates';
import { useAuthStore } from '@/stores/authStore';

// Mock WebSocket
class MockWebSocket {
  static instances: MockWebSocket[] = [];

  url: string;
  readyState: number = WebSocket.CONNECTING;
  onopen: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;

  send = vi.fn();
  close = vi.fn();

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  // Helper to simulate connection open
  simulateOpen() {
    this.readyState = WebSocket.OPEN;
    this.onopen?.(new Event('open'));
  }

  // Helper to simulate message
  simulateMessage(data: any) {
    this.onmessage?.(new MessageEvent('message', { data: JSON.stringify(data) }));
  }

  // Helper to simulate close
  simulateClose(code = 1000, reason = '') {
    this.readyState = WebSocket.CLOSED;
    this.onclose?.(new CloseEvent('close', { code, reason }));
  }

  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
}

// Mock auth store
vi.mock('@/stores/authStore', () => ({
  useAuthStore: vi.fn(() => ({
    token: 'test-token-123',
  })),
}));

describe('useProductionUpdates - Story 4.5.2 (AC 6)', () => {
  beforeEach(() => {
    MockWebSocket.instances = [];
    vi.stubGlobal('WebSocket', MockWebSocket);
  });

  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  describe('WebSocket Connection', () => {
    it('should connect to WebSocket server with auth token in query string', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      expect(MockWebSocket.instances).toHaveLength(1);
      expect(MockWebSocket.instances[0].url).toContain('token=test-token-123');
    });

    it('should not connect when enabled is false', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: false,
        })
      );

      expect(MockWebSocket.instances).toHaveLength(0);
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

      expect(MockWebSocket.instances).toHaveLength(0);
    });

    it('should close socket on unmount', () => {
      const { unmount } = renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      unmount();

      expect(ws.close).toHaveBeenCalled();
    });
  });

  describe('Workflow Room Management', () => {
    it('should send joinRoom action when workflowId provided', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
          workflowId: 'workflow-123',
        })
      );

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      expect(ws.send).toHaveBeenCalledWith(
        JSON.stringify({
          action: 'joinRoom',
          roomId: 'workflow:workflow-123',
        })
      );
    });

    it('should not send joinRoom when workflowId not provided', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      expect(ws.send).not.toHaveBeenCalled();
    });

    it('should send leaveRoom on unmount when workflowId provided', () => {
      const { unmount } = renderHook(() =>
        useProductionUpdates({
          enabled: true,
          workflowId: 'workflow-123',
        })
      );

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();
      ws.send.mockClear();

      unmount();

      expect(ws.send).toHaveBeenCalledWith(
        JSON.stringify({ action: 'leaveRoom' })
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

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      await act(async () => {
        ws.simulateMessage({ event: 'strap.completed', data: { strapId: 'strap-123' } });
      });

      expect(onStrapCompleted).toHaveBeenCalled();
    });

    it('should call onStrapMoved when strap.moved event fires', async () => {
      const onStrapMoved = vi.fn();

      renderHook(() =>
        useProductionUpdates({
          enabled: true,
          onStrapMoved,
        })
      );

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      await act(async () => {
        ws.simulateMessage({ event: 'strap.moved', data: { strapId: 'strap-123' } });
      });

      expect(onStrapMoved).toHaveBeenCalled();
    });

    it('should call onStrapCreated when strap.created event fires', async () => {
      const onStrapCreated = vi.fn();

      renderHook(() =>
        useProductionUpdates({
          enabled: true,
          onStrapCreated,
        })
      );

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      await act(async () => {
        ws.simulateMessage({ event: 'strap.created', data: { strapId: 'strap-123' } });
      });

      expect(onStrapCreated).toHaveBeenCalled();
    });

    it('should call onStrapScrapped when strap.scrapped event fires', async () => {
      const onStrapScrapped = vi.fn();

      renderHook(() =>
        useProductionUpdates({
          enabled: true,
          onStrapScrapped,
        })
      );

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      await act(async () => {
        ws.simulateMessage({ event: 'strap.scrapped', data: { strapId: 'strap-123' } });
      });

      expect(onStrapScrapped).toHaveBeenCalled();
    });

    it('should not error when callbacks are not provided', async () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      // Should not throw when events fire without callbacks
      await act(async () => {
        expect(() => {
          ws.simulateMessage({ event: 'strap.completed', data: {} });
          ws.simulateMessage({ event: 'strap.moved', data: {} });
          ws.simulateMessage({ event: 'strap.created', data: {} });
          ws.simulateMessage({ event: 'strap.scrapped', data: {} });
        }).not.toThrow();
      });
    });
  });

  describe('Return Value', () => {
    it('should return socket instance after connection', async () => {
      const { result, rerender } = renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      // Force a rerender to get the updated ref value
      rerender();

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

      const ws1 = MockWebSocket.instances[0];
      ws1.simulateOpen();

      // Change workflowId
      rerender({ workflowId: 'workflow-2' });

      // Should close old socket and create new one
      expect(ws1.close).toHaveBeenCalled();
      expect(MockWebSocket.instances).toHaveLength(2);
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

      expect(MockWebSocket.instances).toHaveLength(0);

      // Enable the hook
      rerender({ enabled: true });

      expect(MockWebSocket.instances).toHaveLength(1);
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

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      // Disable the hook
      rerender({ enabled: false });

      expect(ws.close).toHaveBeenCalled();
    });
  });

  describe('Console Logging', () => {
    beforeEach(() => {
      vi.spyOn(console, 'log').mockImplementation(() => {});
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should log strap completed event data', async () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      const eventData = { strapId: 'strap-123', workflowId: 'workflow-1' };

      await act(async () => {
        ws.simulateMessage({ event: 'strap.completed', data: eventData });
      });

      expect(console.log).toHaveBeenCalledWith('Strap completed:', eventData);
    });

    it('should log strap moved event data', async () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      const eventData = { strapId: 'strap-123', fromColumn: 'A', toColumn: 'B' };

      await act(async () => {
        ws.simulateMessage({ event: 'strap.moved', data: eventData });
      });

      expect(console.log).toHaveBeenCalledWith('Strap moved:', eventData);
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

      const ws = MockWebSocket.instances[0];
      ws.simulateOpen();

      await act(async () => {
        ws.simulateMessage({ event: 'strap.completed', data: {} });
        ws.simulateMessage({ event: 'strap.moved', data: {} });
        ws.simulateMessage({ event: 'strap.created', data: {} });
        ws.simulateMessage({ event: 'strap.scrapped', data: {} });
      });

      expect(onStrapCompleted).toHaveBeenCalled();
      expect(onStrapMoved).toHaveBeenCalled();
      expect(onStrapCreated).toHaveBeenCalled();
      expect(onStrapScrapped).toHaveBeenCalled();
    });
  });

  describe('Reconnection', () => {
    it('should attempt reconnection after disconnect', async () => {
      vi.useFakeTimers();

      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      const ws1 = MockWebSocket.instances[0];
      ws1.simulateOpen();
      ws1.simulateClose(1006); // Abnormal closure

      // Advance timer for reconnection
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });

      // Should create a new WebSocket
      expect(MockWebSocket.instances).toHaveLength(2);

      vi.useRealTimers();
    });
  });

  describe('Environment Configuration', () => {
    it('should connect to WebSocket URL from environment', () => {
      renderHook(() =>
        useProductionUpdates({
          enabled: true,
        })
      );

      // Just verify it connects to some WebSocket URL
      expect(MockWebSocket.instances[0].url).toMatch(/^ws:\/\//);
    });
  });
});
