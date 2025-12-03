/**
 * NoOpBroadcaster Unit Tests
 * Story 6.0.1: WebSocket Abstraction Layer
 */

import { NoOpBroadcaster } from '../../../src/websocket/noop-broadcaster';

// Mock the logger
jest.mock('../../../src/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

describe('NoOpBroadcaster', () => {
  let broadcaster: NoOpBroadcaster;

  beforeEach(() => {
    broadcaster = new NoOpBroadcaster();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create instance successfully', () => {
      expect(broadcaster).toBeInstanceOf(NoOpBroadcaster);
    });
  });

  describe('broadcastToRoom', () => {
    it('should execute without error', async () => {
      await expect(
        broadcaster.broadcastToRoom('workflow:123', 'strap.moved', { strapUid: 'S001' })
      ).resolves.toBeUndefined();
    });

    it('should handle various event types without error', async () => {
      const testCases = [
        { room: 'workflow:123', event: 'strap.created', data: { strap: { uid: 'S001' } } },
        { room: 'workflow:456', event: 'strap.scrapped', data: { strapUid: 'S001' } },
        { room: 'workflow:789', event: 'strap.step.completed', data: { stepIndex: 2 } },
      ];

      for (const { room, event, data } of testCases) {
        await expect(broadcaster.broadcastToRoom(room, event, data)).resolves.toBeUndefined();
      }
    });

    it('should handle null and undefined data', async () => {
      await expect(
        broadcaster.broadcastToRoom('workflow:123', 'test', null)
      ).resolves.toBeUndefined();

      await expect(
        broadcaster.broadcastToRoom('workflow:123', 'test', undefined)
      ).resolves.toBeUndefined();
    });

    it('should handle complex data objects without side effects', async () => {
      const complexData = {
        type: 'strap.batch.created',
        workflowId: 'wf-123',
        count: 100,
        uids: Array.from({ length: 100 }, (_, i) => `S${String(i).padStart(5, '0')}`),
      };

      await expect(
        broadcaster.broadcastToRoom('workflow:123', 'strap.batch.created', complexData)
      ).resolves.toBeUndefined();
    });
  });

  describe('broadcastToUser', () => {
    it('should execute without error', async () => {
      await expect(
        broadcaster.broadcastToUser('user-123', 'notification', { message: 'test' })
      ).resolves.toBeUndefined();
    });

    it('should handle various user IDs', async () => {
      const userIds = ['user-123', 'uuid-abc-def', 'admin@example.com'];

      for (const userId of userIds) {
        await expect(
          broadcaster.broadcastToUser(userId, 'event', { data: 'test' })
        ).resolves.toBeUndefined();
      }
    });
  });

  describe('isConnected', () => {
    it('should return false', () => {
      expect(broadcaster.isConnected()).toBe(false);
    });

    it('should consistently return false across multiple calls', () => {
      expect(broadcaster.isConnected()).toBe(false);
      expect(broadcaster.isConnected()).toBe(false);
      expect(broadcaster.isConnected()).toBe(false);
    });
  });

  describe('no side effects', () => {
    it('should not throw errors even with malformed inputs', async () => {
      // Empty strings
      await expect(broadcaster.broadcastToRoom('', '', '')).resolves.toBeUndefined();

      // Very long strings
      const longString = 'x'.repeat(10000);
      await expect(
        broadcaster.broadcastToRoom(longString, longString, { data: longString })
      ).resolves.toBeUndefined();
    });

    it('should be safe to call many times rapidly', async () => {
      const promises = Array.from({ length: 1000 }, (_, i) =>
        broadcaster.broadcastToRoom(`workflow:${i}`, 'test.event', { index: i })
      );

      await expect(Promise.all(promises)).resolves.toHaveLength(1000);
    });
  });
});
