/**
 * Unit Tests for LocalWSAdapter
 *
 * Story 6.6.10: Local WebSocket Adapter
 *
 * Tests:
 * - Adapter lifecycle (start, stop)
 * - WebSocketBroadcaster interface implementation
 * - Metrics
 */

import { LocalWSAdapter } from '../../../src/websocket/local-ws-adapter';
import { LocalConnectionStore } from '../../../src/websocket/local-connection-store';
import type { ConnectionStore } from '../../../src/websocket/connection-store.interface';

// Mock logger
jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

// Mock config
jest.mock('../../../src/utils/config', () => ({
  config: {
    jwtSecret: 'test-secret',
    nodeEnv: 'test',
  },
}));

describe('LocalWSAdapter', () => {
  let adapter: LocalWSAdapter;
  let mockConnectionStore: ConnectionStore;

  beforeEach(() => {
    mockConnectionStore = new LocalConnectionStore();
    adapter = new LocalWSAdapter({
      connectionStore: mockConnectionStore,
    });
  });

  afterEach(async () => {
    await adapter.stop();
  });

  describe('construction', () => {
    it('should create adapter with default connection store', () => {
      const defaultAdapter = new LocalWSAdapter();
      expect(defaultAdapter).toBeInstanceOf(LocalWSAdapter);
    });

    it('should create adapter with custom connection store', () => {
      expect(adapter.getConnectionStore()).toBe(mockConnectionStore);
    });
  });

  describe('isConnected', () => {
    it('should return false when not started', () => {
      expect(adapter.isConnected()).toBe(false);
    });
  });

  describe('getMetrics', () => {
    it('should return metrics', () => {
      const metrics = adapter.getMetrics();

      expect(metrics).toHaveProperty('isRunning');
      expect(metrics).toHaveProperty('totalConnections');
      expect(metrics).toHaveProperty('connectionsByRoom');
    });

    it('should show not running initially', () => {
      const metrics = adapter.getMetrics();
      expect(metrics.isRunning).toBe(false);
    });
  });

  describe('broadcastToRoom (without connections)', () => {
    it('should handle broadcast to empty room gracefully', async () => {
      await expect(
        adapter.broadcastToRoom('workflow:test', 'strap.created', { uid: 'test' })
      ).resolves.not.toThrow();
    });
  });

  describe('broadcastToUser (without connections)', () => {
    it('should handle broadcast to user with no connections gracefully', async () => {
      await expect(
        adapter.broadcastToUser('user-1', 'notification', { message: 'test' })
      ).resolves.not.toThrow();
    });
  });

  describe('getConnectionStore', () => {
    it('should return the connection store', () => {
      const store = adapter.getConnectionStore();
      expect(store).toBe(mockConnectionStore);
    });
  });

  describe('getConnection', () => {
    it('should return undefined for non-existent connection', () => {
      const connection = adapter.getConnection('non-existent');
      expect(connection).toBeUndefined();
    });
  });
});

describe('LocalWSAdapter with store operations', () => {
  let adapter: LocalWSAdapter;
  let store: LocalConnectionStore;

  beforeEach(() => {
    store = new LocalConnectionStore();
    adapter = new LocalWSAdapter({ connectionStore: store });
  });

  afterEach(async () => {
    await adapter.stop();
    await store.clear();
  });

  describe('broadcastToRoom with populated store', () => {
    it('should query connections from store', async () => {
      // Add a connection to store (simulating established connection)
      await store.storeConnection('conn-1', 'user-1');
      await store.joinRoom('conn-1', 'workflow:test');

      // This won't send (no actual WebSocket) but should query store
      await adapter.broadcastToRoom('workflow:test', 'event', {});

      // Connection should still be in store
      const connections = await store.getConnectionsInRoom('workflow:test');
      expect(connections).toContain('conn-1');
    });
  });

  describe('broadcastToUser with populated store', () => {
    it('should query user connections from store', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.storeConnection('conn-2', 'user-1');

      await adapter.broadcastToUser('user-1', 'event', {});

      const connections = await store.getUserConnections('user-1');
      expect(connections).toHaveLength(2);
    });
  });
});
