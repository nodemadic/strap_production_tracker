/**
 * Unit Tests for LocalConnectionStore
 *
 * Story 6.6.10: Local WebSocket Adapter
 *
 * Tests:
 * - Connection storage and retrieval
 * - Room management (join, leave, query)
 * - User connection tracking
 * - TTL expiration
 * - Metrics
 */

import { LocalConnectionStore } from '../../../src/websocket/local-connection-store';
import { LOBBY_ROOM } from '../../../src/websocket/connection-store.interface';

// Mock logger
jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

describe('LocalConnectionStore', () => {
  let store: LocalConnectionStore;

  beforeEach(() => {
    store = new LocalConnectionStore({ ttlHours: 24 });
  });

  afterEach(async () => {
    await store.clear();
  });

  describe('storeConnection', () => {
    it('should store a new connection', async () => {
      await store.storeConnection('conn-1', 'user-1');

      const record = await store.getConnection('conn-1');
      expect(record).not.toBeNull();
      expect(record?.connectionId).toBe('conn-1');
      expect(record?.userId).toBe('user-1');
    });

    it('should set roomId to lobby initially', async () => {
      await store.storeConnection('conn-1', 'user-1');

      const record = await store.getConnection('conn-1');
      expect(record?.roomId).toBe(LOBBY_ROOM);
    });

    it('should set connectedAt timestamp', async () => {
      const before = Date.now();
      await store.storeConnection('conn-1', 'user-1');
      const after = Date.now();

      const record = await store.getConnection('conn-1');
      expect(record?.connectedAt).toBeGreaterThanOrEqual(before);
      expect(record?.connectedAt).toBeLessThanOrEqual(after);
    });

    it('should set TTL based on config', async () => {
      await store.storeConnection('conn-1', 'user-1');

      const record = await store.getConnection('conn-1');
      const expectedTTL = Math.floor(Date.now() / 1000) + 24 * 3600;
      expect(record?.ttl).toBeCloseTo(expectedTTL, -2); // Within 100 seconds
    });

    it('should increment connection count', async () => {
      expect(await store.getConnectionCount()).toBe(0);

      await store.storeConnection('conn-1', 'user-1');
      expect(await store.getConnectionCount()).toBe(1);

      await store.storeConnection('conn-2', 'user-2');
      expect(await store.getConnectionCount()).toBe(2);
    });
  });

  describe('removeConnection', () => {
    it('should remove an existing connection', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.removeConnection('conn-1');

      const record = await store.getConnection('conn-1');
      expect(record).toBeNull();
    });

    it('should handle removing non-existent connection gracefully', async () => {
      await expect(store.removeConnection('non-existent')).resolves.not.toThrow();
    });

    it('should decrement connection count', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.storeConnection('conn-2', 'user-2');
      expect(await store.getConnectionCount()).toBe(2);

      await store.removeConnection('conn-1');
      expect(await store.getConnectionCount()).toBe(1);
    });

    it('should remove from room index', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.joinRoom('conn-1', 'workflow:test');

      await store.removeConnection('conn-1');

      const connections = await store.getConnectionsInRoom('workflow:test');
      expect(connections).not.toContain('conn-1');
    });

    it('should remove from user index', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.removeConnection('conn-1');

      const connections = await store.getUserConnections('user-1');
      expect(connections).not.toContain('conn-1');
    });
  });

  describe('joinRoom', () => {
    it('should update connection room', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.joinRoom('conn-1', 'workflow:abc');

      const record = await store.getConnection('conn-1');
      expect(record?.roomId).toBe('workflow:abc');
    });

    it('should add connection to room index', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.joinRoom('conn-1', 'workflow:abc');

      const connections = await store.getConnectionsInRoom('workflow:abc');
      expect(connections).toContain('conn-1');
    });

    it('should remove from previous room when joining new room', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.joinRoom('conn-1', 'workflow:first');
      await store.joinRoom('conn-1', 'workflow:second');

      const firstRoomConnections = await store.getConnectionsInRoom('workflow:first');
      const secondRoomConnections = await store.getConnectionsInRoom('workflow:second');

      expect(firstRoomConnections).not.toContain('conn-1');
      expect(secondRoomConnections).toContain('conn-1');
    });

    it('should handle non-existent connection gracefully', async () => {
      await expect(store.joinRoom('non-existent', 'workflow:abc')).resolves.not.toThrow();
    });
  });

  describe('leaveRoom', () => {
    it('should set room back to lobby', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.joinRoom('conn-1', 'workflow:abc');
      await store.leaveRoom('conn-1');

      const record = await store.getConnection('conn-1');
      expect(record?.roomId).toBe(LOBBY_ROOM);
    });

    it('should remove from room index', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.joinRoom('conn-1', 'workflow:abc');
      await store.leaveRoom('conn-1');

      const connections = await store.getConnectionsInRoom('workflow:abc');
      expect(connections).not.toContain('conn-1');
    });

    it('should add to lobby room', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.joinRoom('conn-1', 'workflow:abc');
      await store.leaveRoom('conn-1');

      const lobbyConnections = await store.getConnectionsInRoom(LOBBY_ROOM);
      expect(lobbyConnections).toContain('conn-1');
    });

    it('should handle non-existent connection gracefully', async () => {
      await expect(store.leaveRoom('non-existent')).resolves.not.toThrow();
    });
  });

  describe('getConnectionsInRoom', () => {
    it('should return empty array for empty room', async () => {
      const connections = await store.getConnectionsInRoom('workflow:empty');
      expect(connections).toEqual([]);
    });

    it('should return all connections in room', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.storeConnection('conn-2', 'user-2');
      await store.storeConnection('conn-3', 'user-3');

      await store.joinRoom('conn-1', 'workflow:abc');
      await store.joinRoom('conn-2', 'workflow:abc');
      await store.joinRoom('conn-3', 'workflow:xyz');

      const abcConnections = await store.getConnectionsInRoom('workflow:abc');
      expect(abcConnections).toHaveLength(2);
      expect(abcConnections).toContain('conn-1');
      expect(abcConnections).toContain('conn-2');

      const xyzConnections = await store.getConnectionsInRoom('workflow:xyz');
      expect(xyzConnections).toHaveLength(1);
      expect(xyzConnections).toContain('conn-3');
    });
  });

  describe('getUserConnections', () => {
    it('should return empty array for user with no connections', async () => {
      const connections = await store.getUserConnections('unknown-user');
      expect(connections).toEqual([]);
    });

    it('should return all connections for user', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.storeConnection('conn-2', 'user-1');
      await store.storeConnection('conn-3', 'user-2');

      const user1Connections = await store.getUserConnections('user-1');
      expect(user1Connections).toHaveLength(2);
      expect(user1Connections).toContain('conn-1');
      expect(user1Connections).toContain('conn-2');

      const user2Connections = await store.getUserConnections('user-2');
      expect(user2Connections).toHaveLength(1);
      expect(user2Connections).toContain('conn-3');
    });
  });

  describe('getConnection', () => {
    it('should return null for non-existent connection', async () => {
      const record = await store.getConnection('non-existent');
      expect(record).toBeNull();
    });

    it('should return connection record', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.joinRoom('conn-1', 'workflow:abc');

      const record = await store.getConnection('conn-1');
      expect(record).not.toBeNull();
      expect(record?.connectionId).toBe('conn-1');
      expect(record?.userId).toBe('user-1');
      expect(record?.roomId).toBe('workflow:abc');
    });
  });

  describe('clear', () => {
    it('should remove all connections', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.storeConnection('conn-2', 'user-2');

      await store.clear();

      expect(await store.getConnectionCount()).toBe(0);
      expect(await store.getConnection('conn-1')).toBeNull();
      expect(await store.getConnection('conn-2')).toBeNull();
    });

    it('should clear room index', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.joinRoom('conn-1', 'workflow:abc');

      await store.clear();

      const connections = await store.getConnectionsInRoom('workflow:abc');
      expect(connections).toEqual([]);
    });

    it('should clear user index', async () => {
      await store.storeConnection('conn-1', 'user-1');

      await store.clear();

      const connections = await store.getUserConnections('user-1');
      expect(connections).toEqual([]);
    });
  });

  describe('getMetrics', () => {
    it('should return metrics', async () => {
      await store.storeConnection('conn-1', 'user-1');
      await store.storeConnection('conn-2', 'user-2');
      await store.joinRoom('conn-1', 'workflow:abc');

      const metrics = store.getMetrics();

      expect(metrics.totalConnections).toBe(2);
      expect(metrics.totalUsers).toBe(2);
      expect(metrics.connectionsByRoom['workflow:abc']).toBe(1);
      expect(metrics.connectionsByRoom[LOBBY_ROOM]).toBe(1);
    });
  });

  describe('TTL expiration', () => {
    it('should filter expired connections from room queries', async () => {
      // Create store with very short TTL (0 hours = expires immediately)
      const shortTTLStore = new LocalConnectionStore({ ttlHours: 0 });

      await shortTTLStore.storeConnection('conn-1', 'user-1');
      await shortTTLStore.joinRoom('conn-1', 'workflow:abc');

      // Wait for at least 1 full second for TTL to expire
      // TTL is stored in seconds, so need to cross the second boundary
      await new Promise((resolve) => setTimeout(resolve, 1100));

      const connections = await shortTTLStore.getConnectionsInRoom('workflow:abc');
      expect(connections).toEqual([]);
    });
  });
});
