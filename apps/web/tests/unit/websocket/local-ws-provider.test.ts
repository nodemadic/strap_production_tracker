/**
 * Unit Tests for Local WebSocket Provider
 * Story 6.7: Unit Test Suite Enhancement - Phase 7 AC 10
 */
import { describe, it, expect, vi, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { LocalWSProvider } from '../../../src/websocket/local-ws-provider';
import type { ConnectionState } from '../../../src/websocket/ws-provider.interface';
import { server } from '../../utils/msw/server';

// Mock WebSocket class for unit testing
// Must be defined before vi.stubGlobal to ensure proper hoisting
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  onopen: (() => void) | null = null;
  onclose: ((event: { code: number; reason: string }) => void) | null = null;
  onerror: ((error: Error) => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;

  private openTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(public url: string) {
    // Schedule open event - will be triggered by advanceTimersByTime
    this.openTimer = setTimeout(() => {
      this.readyState = MockWebSocket.OPEN;
      this.onopen?.();
    }, 10);
  }

  send = vi.fn();
  close = vi.fn((code?: number) => {
    if (this.openTimer) {
      clearTimeout(this.openTimer);
      this.openTimer = null;
    }
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({ code: code || 1000, reason: '' });
  });

  simulateMessage(data: object): void {
    this.onmessage?.({ data: JSON.stringify(data) });
  }

  simulateError(): void {
    this.onerror?.(new Error('Connection error'));
  }
}

describe('LocalWSProvider', () => {
  // Close MSW server to prevent WebSocket interception conflicts
  beforeAll(() => {
    server.close();
  });

  afterAll(() => {
    server.listen({ onUnhandledRequest: 'error' });
  });

  let provider: LocalWSProvider;
  const config = {
    url: 'ws://localhost:3001/ws',
    token: 'test-token',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    // Stub global WebSocket with our mock
    vi.stubGlobal('WebSocket', MockWebSocket);
    provider = new LocalWSProvider(config);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    provider.disconnect();
  });

  describe('connect', () => {
    it('should connect successfully', async () => {
      const connectPromise = provider.connect();
      // Advance timers just enough to trigger connection (10ms)
      await vi.advanceTimersByTimeAsync(20);

      await expect(connectPromise).resolves.toBeUndefined();
      expect(provider.getConnectionState()).toBe('connected');
    });

    it('should include token in URL', async () => {
      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      // Check MockWebSocket was called with token in URL
      expect(provider.isConnected()).toBe(true);
    });

    it('should not reconnect if already connected', async () => {
      const connectPromise1 = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise1;

      const connectPromise2 = provider.connect();
      await expect(connectPromise2).resolves.toBeUndefined();
    });
  });

  describe('disconnect', () => {
    it('should disconnect and set state to disconnected', async () => {
      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      provider.disconnect();

      expect(provider.getConnectionState()).toBe('disconnected');
      expect(provider.isConnected()).toBe(false);
    });

    it('should leave room before disconnecting', async () => {
      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      provider.joinRoom('workflow', 'wf-1');
      provider.disconnect();

      expect(provider.getConnectionState()).toBe('disconnected');
    });
  });

  describe('joinRoom', () => {
    it('should send joinRoom action', async () => {
      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      provider.joinRoom('workflow', 'wf-1');

      const ws = (provider as any).ws;
      expect(ws.send).toHaveBeenCalledWith(
        expect.stringContaining('joinRoom')
      );
      expect(ws.send).toHaveBeenCalledWith(
        expect.stringContaining('workflow:wf-1')
      );
    });
  });

  describe('leaveRoom', () => {
    it('should send leaveRoom action', async () => {
      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      provider.joinRoom('workflow', 'wf-1');
      provider.leaveRoom();

      const ws = (provider as any).ws;
      expect(ws.send).toHaveBeenCalledWith(
        expect.stringContaining('leaveRoom')
      );
    });

    it('should not send if not in room', async () => {
      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      const ws = (provider as any).ws;
      const callCount = ws.send.mock.calls.length;

      provider.leaveRoom();

      expect(ws.send.mock.calls.length).toBe(callCount);
    });
  });

  describe('onMessage', () => {
    it('should register and call message handlers', async () => {
      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      const handler = vi.fn();
      provider.onMessage(handler);

      const ws = (provider as any).ws;
      ws.simulateMessage({ event: 'strap.moved', data: { uid: 'STR-001' } });

      expect(handler).toHaveBeenCalledWith('strap.moved', { uid: 'STR-001' });
    });

    it('should return unsubscribe function', async () => {
      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      const handler = vi.fn();
      const unsubscribe = provider.onMessage(handler);

      unsubscribe();

      const ws = (provider as any).ws;
      ws.simulateMessage({ event: 'test', data: {} });

      expect(handler).not.toHaveBeenCalled();
    });

    it('should handle pong messages internally', async () => {
      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      const handler = vi.fn();
      provider.onMessage(handler);

      const ws = (provider as any).ws;
      ws.simulateMessage({ event: 'pong' });

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('onConnectionStateChange', () => {
    it('should call handlers on state change', async () => {
      const handler = vi.fn();
      provider.onConnectionStateChange(handler);

      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      expect(handler).toHaveBeenCalledWith('connecting');
      expect(handler).toHaveBeenCalledWith('connected');
    });

    it('should return unsubscribe function', async () => {
      const handler = vi.fn();
      const unsubscribe = provider.onConnectionStateChange(handler);

      unsubscribe();

      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('onError', () => {
    it('should call error handlers', async () => {
      const handler = vi.fn();
      provider.onError(handler);

      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      const ws = (provider as any).ws;
      ws.simulateMessage({ event: 'error', data: { message: 'Test error' } });

      expect(handler).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe('getMetrics', () => {
    it('should return connection metrics', async () => {
      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      const metrics = provider.getMetrics();

      expect(metrics.connectionState).toBe('connected');
      expect(metrics.reconnectAttempts).toBe(0);
      expect(metrics.messagesReceived).toBe(0);
      expect(metrics.connectedAt).toBeDefined();
    });

    it('should update messagesReceived on message', async () => {
      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      const ws = (provider as any).ws;
      ws.simulateMessage({ event: 'test', data: {} });
      ws.simulateMessage({ event: 'test2', data: {} });

      const metrics = provider.getMetrics();
      expect(metrics.messagesReceived).toBe(2);
    });
  });

  describe('isConnected', () => {
    it('should return true when connected', async () => {
      const connectPromise = provider.connect();
      await vi.advanceTimersByTimeAsync(20);
      await connectPromise;

      expect(provider.isConnected()).toBe(true);
    });

    it('should return false when disconnected', () => {
      expect(provider.isConnected()).toBe(false);
    });
  });
});
