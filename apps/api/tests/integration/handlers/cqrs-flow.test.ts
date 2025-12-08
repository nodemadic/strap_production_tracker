/**
 * Integration Tests for CQRS Flow
 *
 * Story 6.6.8: Local Writer Handler
 *
 * Tests the complete CQRS flow:
 * Queue → Writer → Database → Broadcast
 *
 * This tests the local CQRS implementation that mirrors AWS Lambda behavior.
 */

import { LocalWriteQueue } from '../../../src/queue/local-write-queue';
import { LocalWriterHandler } from '../../../src/handlers/local-writer';
import type { WriteMessage } from '../../../src/queue';
import type { WebSocketBroadcaster } from '../../../src/websocket/broadcaster.interface';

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
    nodeEnv: 'test',
    storageProvider: 'local',
    queueProvider: 'local',
  },
}));

// Mock broadcaster factory
jest.mock('../../../src/websocket/broadcaster-factory', () => ({
  getBroadcaster: jest.fn(() => null),
}));

// Track Express app calls for verification
let expressAppCalls: Array<{ method: string; path: string; body: unknown }> = [];

// Mock the app module with tracking
jest.mock('../../../src/app', () => ({
  createApp: jest.fn(() => {
    return (req: unknown, res: { status: (code: number) => { json: (data: unknown) => void }; json: (data: unknown) => void }) => {
      const mockReq = req as { method: string; path: string; body?: Record<string, unknown> };

      // Track the call
      expressAppCalls.push({
        method: mockReq.method,
        path: mockReq.path,
        body: mockReq.body,
      });

      // Simulate successful responses
      if (mockReq.method === 'POST') {
        res.status(201).json({ uid: `created-${Date.now()}`, ...mockReq.body });
      } else if (mockReq.method === 'PUT' || mockReq.method === 'PATCH') {
        res.json({ uid: 'updated', updated: true });
      } else if (mockReq.method === 'DELETE') {
        res.status(204).json({});
      } else {
        res.status(404).json({ error: 'Not Found' });
      }
    };
  }),
}));

/**
 * Create a mock WebSocketBroadcaster that tracks broadcasts
 */
function createMockBroadcaster(): WebSocketBroadcaster & {
  broadcasts: Array<{ room: string; event: string; data: unknown }>;
  clear: () => void;
} {
  const broadcasts: Array<{ room: string; event: string; data: unknown }> = [];

  return {
    broadcasts,
    clear: () => {
      broadcasts.length = 0;
    },
    async broadcastToRoom(room: string, event: string, data: unknown): Promise<void> {
      broadcasts.push({ room, event, data });
    },
    async broadcastToUser(): Promise<void> {},
    isConnected() {
      return true;
    },
  };
}

describe('CQRS Flow Integration', () => {
  let queue: LocalWriteQueue;
  let writer: LocalWriterHandler;
  let broadcaster: ReturnType<typeof createMockBroadcaster>;

  beforeEach(async () => {
    // Clear tracking
    expressAppCalls = [];

    // Create fresh instances
    broadcaster = createMockBroadcaster();
    queue = new LocalWriteQueue({
      maxRetries: 3,
      retryDelayMs: 10, // Fast retries for testing
    });
    writer = new LocalWriterHandler({
      enableDetailedLogging: false,
      broadcaster,
    });

    // Connect writer to queue
    await writer.connectToQueue(queue);

    // Start queue processing
    await queue.start();
  });

  afterEach(async () => {
    await queue.stop();
    await writer.stop();
  });

  describe('Queue → Writer → Express flow', () => {
    it('should process POST message through entire flow', async () => {
      const message: WriteMessage = {
        id: 'msg-create-001',
        operation: 'create',
        entity: 'strap',
        payload: {
          method: 'POST',
          path: '/api/v1/straps',
          body: { name: 'Integration Test Strap' },
          userId: 'test-user',
          broadcastRoom: 'workflow:test-123',
        },
        timestamp: new Date(),
      };

      // Enqueue the message
      await queue.enqueue(message);

      // Wait for processing
      await waitForProcessing(queue);

      // Verify Express was called
      expect(expressAppCalls).toHaveLength(1);
      expect(expressAppCalls[0].method).toBe('POST');
      expect(expressAppCalls[0].path).toBe('/api/v1/straps');

      // Verify broadcast was sent
      expect(broadcaster.broadcasts).toHaveLength(1);
      expect(broadcaster.broadcasts[0].room).toBe('workflow:test-123');

      // Verify metrics
      const metrics = writer.getMetrics();
      expect(metrics.successfulWrites).toBe(1);
      expect(metrics.broadcastsSent).toBe(1);
    });

    it('should process PUT message through entire flow', async () => {
      const message: WriteMessage = {
        id: 'msg-update-001',
        operation: 'update',
        entity: 'strap',
        payload: {
          method: 'PUT',
          path: '/api/v1/straps/123',
          body: { name: 'Updated Strap' },
          userId: 'test-user',
          broadcastRoom: 'workflow:test-456',
        },
        timestamp: new Date(),
      };

      await queue.enqueue(message);
      await waitForProcessing(queue);

      expect(expressAppCalls).toHaveLength(1);
      expect(expressAppCalls[0].method).toBe('PUT');

      expect(broadcaster.broadcasts).toHaveLength(1);
      expect(broadcaster.broadcasts[0].room).toBe('workflow:test-456');
    });

    it('should process DELETE message through entire flow', async () => {
      const message: WriteMessage = {
        id: 'msg-delete-001',
        operation: 'delete',
        entity: 'strap',
        payload: {
          method: 'DELETE',
          path: '/api/v1/straps/456',
          userId: 'test-user',
          broadcastRoom: 'workflow:test-789',
        },
        timestamp: new Date(),
      };

      await queue.enqueue(message);
      await waitForProcessing(queue);

      expect(expressAppCalls).toHaveLength(1);
      expect(expressAppCalls[0].method).toBe('DELETE');

      expect(broadcaster.broadcasts).toHaveLength(1);
    });
  });

  describe('FIFO ordering', () => {
    it('should process messages in order', async () => {
      const messages: WriteMessage[] = [
        {
          id: 'msg-order-1',
          operation: 'create',
          entity: 'strap',
          payload: { method: 'POST', path: '/api/v1/straps', body: { order: 1 }, userId: 'user' },
          timestamp: new Date(),
        },
        {
          id: 'msg-order-2',
          operation: 'create',
          entity: 'strap',
          payload: { method: 'POST', path: '/api/v1/straps', body: { order: 2 }, userId: 'user' },
          timestamp: new Date(),
        },
        {
          id: 'msg-order-3',
          operation: 'create',
          entity: 'strap',
          payload: { method: 'POST', path: '/api/v1/straps', body: { order: 3 }, userId: 'user' },
          timestamp: new Date(),
        },
      ];

      // Enqueue all messages
      for (const msg of messages) {
        await queue.enqueue(msg);
      }

      // Wait for all processing
      await waitForProcessing(queue, 3);

      // Verify order
      expect(expressAppCalls).toHaveLength(3);
      expect((expressAppCalls[0].body as { order: number }).order).toBe(1);
      expect((expressAppCalls[1].body as { order: number }).order).toBe(2);
      expect((expressAppCalls[2].body as { order: number }).order).toBe(3);
    });
  });

  describe('Single-threaded processing', () => {
    it('should process only one message at a time', async () => {
      let maxConcurrent = 0;
      let currentConcurrent = 0;

      // Override mock to track concurrency
      const { createApp } = jest.requireMock('../../../src/app');
      createApp.mockImplementation(() => {
        return async (req: unknown, res: { status: (code: number) => { json: (data: unknown) => void } }) => {
          currentConcurrent++;
          maxConcurrent = Math.max(maxConcurrent, currentConcurrent);

          // Simulate some async work
          await new Promise((resolve) => setTimeout(resolve, 10));

          currentConcurrent--;
          res.status(201).json({ created: true });
        };
      });

      // Re-initialize writer with new mock
      writer = new LocalWriterHandler({
        enableDetailedLogging: false,
        broadcaster,
      });
      await writer.connectToQueue(queue);

      // Enqueue multiple messages quickly
      for (let i = 0; i < 5; i++) {
        await queue.enqueue({
          id: `concurrent-${i}`,
          operation: 'create',
          entity: 'test',
          payload: { method: 'POST', path: '/api/v1/test', userId: 'user' },
          timestamp: new Date(),
        });
      }

      // Wait for all processing
      await waitForProcessing(queue, 5);

      // Verify only one at a time was processed
      expect(maxConcurrent).toBe(1);
    });
  });

  describe('Metrics tracking', () => {
    it('should track all metrics correctly', async () => {
      // Enqueue several messages
      for (let i = 0; i < 5; i++) {
        await queue.enqueue({
          id: `metrics-${i}`,
          operation: 'create',
          entity: 'strap',
          payload: {
            method: 'POST',
            path: '/api/v1/straps',
            body: { index: i },
            userId: 'user',
            broadcastRoom: 'workflow:metrics',
          },
          timestamp: new Date(),
        });
      }

      await waitForProcessing(queue, 5);

      const writerMetrics = writer.getMetrics();
      expect(writerMetrics.totalWrites).toBe(5);
      expect(writerMetrics.successfulWrites).toBe(5);
      expect(writerMetrics.failedWrites).toBe(0);
      expect(writerMetrics.broadcastsSent).toBe(5);
      expect(writerMetrics.avgDurationMs).toBeGreaterThanOrEqual(0);

      const queueMetrics = queue.getMetrics();
      expect(queueMetrics.processed).toBe(5);
      expect(queueMetrics.failed).toBe(0);
      expect(queueMetrics.depth).toBe(0);
    });
  });
});

/**
 * Helper to wait for queue processing to complete
 */
async function waitForProcessing(queue: LocalWriteQueue, expectedCount = 1): Promise<void> {
  const maxWait = 5000;
  const startTime = Date.now();

  while (Date.now() - startTime < maxWait) {
    const metrics = queue.getMetrics();
    if (metrics.processed >= expectedCount && !metrics.isProcessing && metrics.depth === 0) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }

  throw new Error(`Timeout waiting for queue processing. Expected ${expectedCount} messages.`);
}
