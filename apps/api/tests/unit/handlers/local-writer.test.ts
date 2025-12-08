/**
 * Unit Tests for LocalWriterHandler
 *
 * Story 6.6.8: Local Writer Handler
 *
 * Tests:
 * - Queue connection and message handling
 * - Write operation execution through Express
 * - WebSocket broadcasting after writes
 * - Error handling and metrics
 * - Single-threaded processing
 */

import { LocalWriterHandler, WriteOperationContext } from '../../../src/handlers/local-writer';
import type { WriteQueue, WriteMessage, ProcessResult, MessageHandler } from '../../../src/queue';
import type { WebSocketBroadcaster } from '../../../src/websocket/broadcaster.interface';

// Mock the app module
jest.mock('../../../src/app', () => ({
  createApp: jest.fn(() => {
    // Return a mock Express app that handles requests
    return (req: unknown, res: { status: (code: number) => { json: (data: unknown) => void }; json: (data: unknown) => void }) => {
      const mockReq = req as { method: string; path: string; body?: Record<string, unknown> };

      // Simulate route handling
      if (mockReq.path === '/api/v1/straps' && mockReq.method === 'POST') {
        res.status(201).json({ uid: 'strap-123', ...(mockReq.body || {}) });
      } else if (mockReq.path === '/api/v1/straps/123' && mockReq.method === 'PUT') {
        res.json({ uid: '123', updated: true });
      } else if (mockReq.path === '/api/v1/straps/123' && mockReq.method === 'DELETE') {
        res.status(204).json({});
      } else if (mockReq.path === '/api/v1/error') {
        res.status(500).json({ error: 'Internal Server Error' });
      } else {
        res.status(404).json({ error: 'Not Found' });
      }
    };
  }),
}));

// Mock logger to avoid console output during tests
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

/**
 * Create a mock WriteQueue for testing
 */
function createMockQueue(): WriteQueue & { registeredHandler: MessageHandler | null; triggerMessage: (msg: WriteMessage) => Promise<ProcessResult> } {
  let registeredHandler: MessageHandler | null = null;

  return {
    registeredHandler: null,
    async enqueue(): Promise<void> {},
    onMessage(handler: MessageHandler): void {
      registeredHandler = handler;
      this.registeredHandler = handler;
    },
    async start(): Promise<void> {},
    async stop(): Promise<void> {},
    getMetrics() {
      return { depth: 0, processed: 0, failed: 0, avgProcessingTimeMs: 0, isProcessing: false };
    },
    isRunning() {
      return true;
    },
    async triggerMessage(msg: WriteMessage): Promise<ProcessResult> {
      if (!registeredHandler) {
        throw new Error('No handler registered');
      }
      return registeredHandler(msg);
    },
  };
}

/**
 * Create a mock WebSocketBroadcaster
 */
function createMockBroadcaster(): WebSocketBroadcaster & { broadcasts: Array<{ room: string; event: string; data: unknown }> } {
  const broadcasts: Array<{ room: string; event: string; data: unknown }> = [];

  return {
    broadcasts,
    async broadcastToRoom(room: string, event: string, data: unknown): Promise<void> {
      broadcasts.push({ room, event, data });
    },
    async broadcastToUser(): Promise<void> {},
    isConnected() {
      return true;
    },
  };
}

describe('LocalWriterHandler', () => {
  let handler: LocalWriterHandler;
  let mockQueue: ReturnType<typeof createMockQueue>;
  let mockBroadcaster: ReturnType<typeof createMockBroadcaster>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockQueue = createMockQueue();
    mockBroadcaster = createMockBroadcaster();
    handler = new LocalWriterHandler({
      enableDetailedLogging: false,
      broadcaster: mockBroadcaster,
    });
  });

  afterEach(async () => {
    await handler.stop();
  });

  describe('initialization', () => {
    it('should initialize without error', async () => {
      await expect(handler.connectToQueue(mockQueue)).resolves.not.toThrow();
    });

    it('should register message handler with queue', async () => {
      await handler.connectToQueue(mockQueue);
      expect(mockQueue.registeredHandler).not.toBeNull();
    });

    it('should warn if already connected to queue', async () => {
      const { logger } = jest.requireMock('../../../src/utils/logger');

      await handler.connectToQueue(mockQueue);
      await handler.connectToQueue(mockQueue);

      expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('already connected'));
    });
  });

  describe('write operation execution', () => {
    beforeEach(async () => {
      await handler.connectToQueue(mockQueue);
    });

    it('should process POST write operations', async () => {
      const message: WriteMessage = {
        id: 'msg-001',
        operation: 'create',
        entity: 'strap',
        payload: {
          method: 'POST',
          path: '/api/v1/straps',
          body: { name: 'Test Strap' },
          userId: 'user-123',
        },
        timestamp: new Date(),
      };

      const result = await mockQueue.triggerMessage(message);

      expect(result.success).toBe(true);
      expect(result.data).toHaveProperty('uid', 'strap-123');
    });

    it('should process PUT write operations', async () => {
      const message: WriteMessage = {
        id: 'msg-002',
        operation: 'update',
        entity: 'strap',
        payload: {
          method: 'PUT',
          path: '/api/v1/straps/123',
          body: { name: 'Updated Strap' },
          userId: 'user-123',
        },
        timestamp: new Date(),
      };

      const result = await mockQueue.triggerMessage(message);

      expect(result.success).toBe(true);
      expect(result.data).toHaveProperty('updated', true);
    });

    it('should process DELETE write operations', async () => {
      const message: WriteMessage = {
        id: 'msg-003',
        operation: 'delete',
        entity: 'strap',
        payload: {
          method: 'DELETE',
          path: '/api/v1/straps/123',
          userId: 'user-123',
        },
        timestamp: new Date(),
      };

      const result = await mockQueue.triggerMessage(message);

      expect(result.success).toBe(true);
    });

    it('should return failure for failed operations', async () => {
      const message: WriteMessage = {
        id: 'msg-004',
        operation: 'create',
        entity: 'error',
        payload: {
          method: 'POST',
          path: '/api/v1/error',
          userId: 'user-123',
        },
        timestamp: new Date(),
      };

      const result = await mockQueue.triggerMessage(message);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('executeWriteOperation direct calls', () => {
    beforeEach(async () => {
      await handler.connectToQueue(mockQueue);
    });

    it('should execute write operations directly', async () => {
      const operation: WriteOperationContext = {
        operationId: 'op-001',
        method: 'POST',
        path: '/api/v1/straps',
        body: { name: 'Direct Test' },
        userId: 'user-123',
        timestamp: new Date().toISOString(),
      };

      const result = await handler.executeWriteOperation(operation);

      expect(result.success).toBe(true);
      expect(result.statusCode).toBe(201);
    });
  });

  describe('WebSocket broadcasting', () => {
    beforeEach(async () => {
      await handler.connectToQueue(mockQueue);
    });

    it('should broadcast after successful write with explicit room', async () => {
      const message: WriteMessage = {
        id: 'msg-005',
        operation: 'create',
        entity: 'strap',
        payload: {
          method: 'POST',
          path: '/api/v1/straps',
          body: { name: 'Broadcast Test' },
          userId: 'user-123',
          broadcastRoom: 'workflow:abc-123',
          broadcastEvent: 'strap.created',
        },
        timestamp: new Date(),
      };

      await mockQueue.triggerMessage(message);

      expect(mockBroadcaster.broadcasts).toHaveLength(1);
      expect(mockBroadcaster.broadcasts[0].room).toBe('workflow:abc-123');
      expect(mockBroadcaster.broadcasts[0].event).toBe('strap.created');
    });

    it('should infer broadcast room from workflow path', async () => {
      const message: WriteMessage = {
        id: 'msg-006',
        operation: 'create',
        entity: 'strap',
        payload: {
          method: 'POST',
          path: '/api/v1/workflows/wf-456/straps',
          body: { name: 'Inferred Room Test' },
          userId: 'user-123',
        },
        timestamp: new Date(),
      };

      // Override mock to handle this path
      const { createApp } = jest.requireMock('../../../src/app');
      createApp.mockImplementationOnce(() => {
        return (req: unknown, res: { status: (code: number) => { json: (data: unknown) => void } }) => {
          res.status(201).json({ uid: 'strap-new' });
        };
      });

      // Re-initialize handler with new mock
      handler = new LocalWriterHandler({
        enableDetailedLogging: false,
        broadcaster: mockBroadcaster,
      });
      await handler.connectToQueue(mockQueue);

      await mockQueue.triggerMessage(message);

      expect(mockBroadcaster.broadcasts.length).toBeGreaterThan(0);
      expect(mockBroadcaster.broadcasts[0].room).toBe('workflow:wf-456');
    });

    it('should not broadcast if no broadcaster available', async () => {
      // Create handler without broadcaster
      const handlerNoBroadcaster = new LocalWriterHandler({
        enableDetailedLogging: false,
        broadcaster: undefined,
      });

      const noBroadcastQueue = createMockQueue();
      await handlerNoBroadcaster.connectToQueue(noBroadcastQueue);

      const message: WriteMessage = {
        id: 'msg-007',
        operation: 'create',
        entity: 'strap',
        payload: {
          method: 'POST',
          path: '/api/v1/straps',
          body: { name: 'No Broadcast Test' },
          userId: 'user-123',
          broadcastRoom: 'workflow:abc',
        },
        timestamp: new Date(),
      };

      // Should not throw
      await expect(noBroadcastQueue.triggerMessage(message)).resolves.toBeDefined();

      await handlerNoBroadcaster.stop();
    });
  });

  describe('metrics', () => {
    beforeEach(async () => {
      await handler.connectToQueue(mockQueue);
    });

    it('should track total writes', async () => {
      const message: WriteMessage = {
        id: 'msg-008',
        operation: 'create',
        entity: 'strap',
        payload: {
          method: 'POST',
          path: '/api/v1/straps',
          body: { name: 'Metrics Test' },
          userId: 'user-123',
        },
        timestamp: new Date(),
      };

      await mockQueue.triggerMessage(message);
      await mockQueue.triggerMessage({ ...message, id: 'msg-009' });

      const metrics = handler.getMetrics();
      expect(metrics.totalWrites).toBe(2);
    });

    it('should track successful writes', async () => {
      const message: WriteMessage = {
        id: 'msg-010',
        operation: 'create',
        entity: 'strap',
        payload: {
          method: 'POST',
          path: '/api/v1/straps',
          body: { name: 'Success Test' },
          userId: 'user-123',
        },
        timestamp: new Date(),
      };

      await mockQueue.triggerMessage(message);

      const metrics = handler.getMetrics();
      expect(metrics.successfulWrites).toBe(1);
    });

    it('should track failed writes', async () => {
      const message: WriteMessage = {
        id: 'msg-011',
        operation: 'create',
        entity: 'error',
        payload: {
          method: 'POST',
          path: '/api/v1/error',
          userId: 'user-123',
        },
        timestamp: new Date(),
      };

      await mockQueue.triggerMessage(message);

      const metrics = handler.getMetrics();
      expect(metrics.failedWrites).toBe(1);
    });

    it('should calculate average duration', async () => {
      const message: WriteMessage = {
        id: 'msg-012',
        operation: 'create',
        entity: 'strap',
        payload: {
          method: 'POST',
          path: '/api/v1/straps',
          body: { name: 'Duration Test' },
          userId: 'user-123',
        },
        timestamp: new Date(),
      };

      await mockQueue.triggerMessage(message);

      const metrics = handler.getMetrics();
      expect(metrics.avgDurationMs).toBeGreaterThanOrEqual(0);
    });

    it('should track broadcasts sent', async () => {
      const message: WriteMessage = {
        id: 'msg-013',
        operation: 'create',
        entity: 'strap',
        payload: {
          method: 'POST',
          path: '/api/v1/straps',
          body: { name: 'Broadcast Metric Test' },
          userId: 'user-123',
          broadcastRoom: 'workflow:test',
        },
        timestamp: new Date(),
      };

      await mockQueue.triggerMessage(message);

      const metrics = handler.getMetrics();
      expect(metrics.broadcastsSent).toBe(1);
    });
  });

  describe('lifecycle', () => {
    it('should report running status correctly', async () => {
      expect(handler.isRunning()).toBe(false);

      await handler.connectToQueue(mockQueue);
      expect(handler.isRunning()).toBe(true);

      await handler.stop();
      expect(handler.isRunning()).toBe(false);
    });

    it('should stop gracefully', async () => {
      await handler.connectToQueue(mockQueue);
      await expect(handler.stop()).resolves.not.toThrow();
    });

    it('should handle stop when not running', async () => {
      await expect(handler.stop()).resolves.not.toThrow();
    });
  });

  describe('setBroadcaster', () => {
    it('should allow setting custom broadcaster', async () => {
      const customBroadcaster = createMockBroadcaster();
      handler.setBroadcaster(customBroadcaster);

      await handler.connectToQueue(mockQueue);

      const message: WriteMessage = {
        id: 'msg-014',
        operation: 'create',
        entity: 'strap',
        payload: {
          method: 'POST',
          path: '/api/v1/straps',
          body: { name: 'Custom Broadcaster Test' },
          userId: 'user-123',
          broadcastRoom: 'workflow:custom',
        },
        timestamp: new Date(),
      };

      await mockQueue.triggerMessage(message);

      expect(customBroadcaster.broadcasts).toHaveLength(1);
    });

    it('should allow clearing broadcaster', () => {
      handler.setBroadcaster(null);
      // Should not throw
    });
  });
});

describe('LocalWriterHandler singleton', () => {
  it('should export singleton instance', async () => {
    const { localWriterHandler } = await import('../../../src/handlers/local-writer');
    expect(localWriterHandler).toBeDefined();
    expect(localWriterHandler).toBeInstanceOf(LocalWriterHandler);
  });
});
