/**
 * Unit Tests for CQRS Middleware
 *
 * Story 6.6.9: CQRS Route Middleware
 *
 * Tests:
 * - Request ID generation and attachment
 * - Sync route detection (GET, auth, health)
 * - Write operation queueing
 * - 202 Accepted responses
 * - Location header generation
 * - Error handling and fallback
 */

import { Request, Response, NextFunction } from 'express';
import {
  createCQRSMiddleware,
  requestIdMiddleware,
  wasQueued,
  getRequestId,
  __testing,
  DEFAULT_SYNC_ROUTES,
} from '../../../src/middleware/cqrs.middleware';
import type { WriteQueue, WriteMessage, QueueMetrics } from '../../../src/queue';

// Mock dependencies
jest.mock('../../../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    debug: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock('../../../src/utils/config', () => ({
  config: {
    nodeEnv: 'test',
    queueProvider: 'local',
  },
}));

// Mock queue factory
const mockEnqueue = jest.fn();
const mockQueue: WriteQueue = {
  enqueue: mockEnqueue,
  onMessage: jest.fn(),
  start: jest.fn(),
  stop: jest.fn(),
  getMetrics: jest.fn(() => ({
    depth: 0,
    processed: 0,
    failed: 0,
    avgProcessingTimeMs: 0,
    isProcessing: false,
  } as QueueMetrics)),
  isRunning: jest.fn(() => true),
};

jest.mock('../../../src/queue', () => ({
  getWriteQueue: jest.fn(() => mockQueue),
}));

// Mock uuid
jest.mock('uuid', () => ({
  v4: jest.fn(() => 'test-uuid-1234'),
}));

/**
 * Create mock Express request
 */
function createMockRequest(overrides: Partial<Request> = {}): Request {
  return {
    method: 'GET',
    path: '/api/v1/straps',
    body: {},
    headers: {},
    get: jest.fn((header: string) => {
      const headers = overrides.headers as Record<string, string> || {};
      return headers[header.toLowerCase()];
    }),
    user: undefined,
    ...overrides,
  } as unknown as Request;
}

/**
 * Create mock Express response
 */
function createMockResponse(): Response & {
  statusCode: number;
  headers: Record<string, string>;
  body: unknown;
} {
  const res = {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: null as unknown,
    status: jest.fn(function(this: Response & { statusCode: number }, code: number) {
      this.statusCode = code;
      return this;
    }),
    json: jest.fn(function(this: Response & { body: unknown }, data: unknown) {
      this.body = data;
      return this;
    }),
    setHeader: jest.fn(function(this: Response & { headers: Record<string, string> }, name: string, value: string) {
      this.headers[name.toLowerCase()] = value;
      return this;
    }),
  };
  return res as unknown as Response & {
    statusCode: number;
    headers: Record<string, string>;
    body: unknown;
  };
}

describe('CQRS Middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('__testing helpers', () => {
    describe('shouldProcessSync', () => {
      const options = {
        enabled: true,
        syncRoutes: ['/api/v1/auth', '/api/v1/health'],
        asyncRoutes: [],
        enableLogging: false,
      };

      it('should return true for GET requests', () => {
        expect(__testing.shouldProcessSync('GET', '/api/v1/straps', options)).toBe(true);
        expect(__testing.shouldProcessSync('get', '/api/v1/anything', options)).toBe(true);
      });

      it('should return true for OPTIONS requests', () => {
        expect(__testing.shouldProcessSync('OPTIONS', '/api/v1/straps', options)).toBe(true);
      });

      it('should return true for HEAD requests', () => {
        expect(__testing.shouldProcessSync('HEAD', '/api/v1/straps', options)).toBe(true);
      });

      it('should return true for sync routes', () => {
        expect(__testing.shouldProcessSync('POST', '/api/v1/auth/login', options)).toBe(true);
        expect(__testing.shouldProcessSync('POST', '/api/v1/health', options)).toBe(true);
      });

      it('should return false for write operations on non-sync routes', () => {
        expect(__testing.shouldProcessSync('POST', '/api/v1/straps', options)).toBe(false);
        expect(__testing.shouldProcessSync('PUT', '/api/v1/straps/123', options)).toBe(false);
        expect(__testing.shouldProcessSync('PATCH', '/api/v1/straps/123', options)).toBe(false);
        expect(__testing.shouldProcessSync('DELETE', '/api/v1/straps/123', options)).toBe(false);
      });

      it('should respect asyncRoutes override', () => {
        const optsWithAsync = {
          ...options,
          asyncRoutes: ['/api/v1/auth'], // Force auth to be async
        };
        expect(__testing.shouldProcessSync('POST', '/api/v1/auth/login', optsWithAsync)).toBe(false);
      });
    });

    describe('extractEntityFromPath', () => {
      it('should extract entity from standard API path', () => {
        expect(__testing.extractEntityFromPath('/api/v1/straps')).toBe('straps');
        expect(__testing.extractEntityFromPath('/api/v1/components')).toBe('components');
        expect(__testing.extractEntityFromPath('/api/v1/pcbs/123')).toBe('pcbs');
      });

      it('should handle nested paths', () => {
        expect(__testing.extractEntityFromPath('/api/v1/workflows/wf-123/straps')).toBe('workflows');
      });

      it('should return "unknown" for empty paths', () => {
        expect(__testing.extractEntityFromPath('')).toBe('unknown');
        expect(__testing.extractEntityFromPath('/')).toBe('unknown');
      });
    });

    describe('inferBroadcastRoom', () => {
      it('should infer workflow room from path', () => {
        expect(__testing.inferBroadcastRoom('/api/v1/workflows/wf-123/straps')).toBe('workflow:wf-123');
        expect(__testing.inferBroadcastRoom('/api/v1/workflows/abc-def-ghi/anything')).toBe('workflow:abc-def-ghi');
      });

      it('should return undefined for non-workflow paths', () => {
        expect(__testing.inferBroadcastRoom('/api/v1/straps')).toBeUndefined();
        expect(__testing.inferBroadcastRoom('/api/v1/components/123')).toBeUndefined();
      });
    });

    describe('generateLocationHeader', () => {
      it('should generate location for POST requests', () => {
        const req = createMockRequest({ method: 'POST', path: '/api/v1/straps' });
        expect(__testing.generateLocationHeader(req, 'new-123')).toBe('/api/v1/straps/new-123');
      });

      it('should handle trailing slash', () => {
        const req = createMockRequest({ method: 'POST', path: '/api/v1/straps/' });
        expect(__testing.generateLocationHeader(req, 'new-123')).toBe('/api/v1/straps/new-123');
      });

      it('should return undefined for non-POST requests', () => {
        const req = createMockRequest({ method: 'PUT', path: '/api/v1/straps/123' });
        expect(__testing.generateLocationHeader(req, 'new-123')).toBeUndefined();
      });

      it('should return undefined if no entity ID', () => {
        const req = createMockRequest({ method: 'POST', path: '/api/v1/straps' });
        expect(__testing.generateLocationHeader(req, undefined)).toBeUndefined();
      });
    });

    describe('METHOD_TO_OPERATION', () => {
      it('should map HTTP methods to write operations', () => {
        expect(__testing.METHOD_TO_OPERATION.POST).toBe('create');
        expect(__testing.METHOD_TO_OPERATION.PUT).toBe('update');
        expect(__testing.METHOD_TO_OPERATION.PATCH).toBe('update');
        expect(__testing.METHOD_TO_OPERATION.DELETE).toBe('delete');
      });
    });
  });

  describe('requestIdMiddleware', () => {
    it('should generate request ID if not provided', () => {
      const req = createMockRequest();
      const res = createMockResponse();
      const next = jest.fn();

      const middleware = requestIdMiddleware();
      middleware(req, res, next);

      expect(req.requestId).toBe('test-uuid-1234');
      expect(res.setHeader).toHaveBeenCalledWith('X-Request-Id', 'test-uuid-1234');
      expect(next).toHaveBeenCalled();
    });

    it('should use existing request ID if provided', () => {
      const req = createMockRequest({
        headers: { 'x-request-id': 'existing-id' },
      });
      (req.get as jest.Mock).mockImplementation((header: string) => {
        if (header.toLowerCase() === 'x-request-id') return 'existing-id';
        return undefined;
      });
      const res = createMockResponse();
      const next = jest.fn();

      const middleware = requestIdMiddleware();
      middleware(req, res, next);

      expect(req.requestId).toBe('existing-id');
      expect(res.setHeader).toHaveBeenCalledWith('X-Request-Id', 'existing-id');
    });
  });

  describe('createCQRSMiddleware', () => {
    describe('disabled mode', () => {
      it('should pass through when disabled', () => {
        const middleware = createCQRSMiddleware({ enabled: false });
        const req = createMockRequest({ method: 'POST', path: '/api/v1/straps' });
        const res = createMockResponse();
        const next = jest.fn();

        middleware(req, res, next);

        expect(next).toHaveBeenCalled();
        expect(mockEnqueue).not.toHaveBeenCalled();
      });
    });

    describe('sync routes', () => {
      it('should process GET requests synchronously', async () => {
        const middleware = createCQRSMiddleware({ enabled: true });
        const req = createMockRequest({ method: 'GET', path: '/api/v1/straps' });
        const res = createMockResponse();
        const next = jest.fn();

        await middleware(req, res, next);

        expect(next).toHaveBeenCalled();
        expect(mockEnqueue).not.toHaveBeenCalled();
        expect(req.cqrsQueued).toBeUndefined();
      });

      it('should process auth routes synchronously', async () => {
        const middleware = createCQRSMiddleware({ enabled: true });
        const req = createMockRequest({ method: 'POST', path: '/api/v1/auth/login' });
        const res = createMockResponse();
        const next = jest.fn();

        await middleware(req, res, next);

        expect(next).toHaveBeenCalled();
        expect(mockEnqueue).not.toHaveBeenCalled();
      });

      it('should process health routes synchronously', async () => {
        const middleware = createCQRSMiddleware({ enabled: true });
        const req = createMockRequest({ method: 'GET', path: '/api/v1/health' });
        const res = createMockResponse();
        const next = jest.fn();

        await middleware(req, res, next);

        expect(next).toHaveBeenCalled();
      });
    });

    describe('write operations', () => {
      it('should queue POST requests and return 202', async () => {
        const middleware = createCQRSMiddleware({ enabled: true });
        const req = createMockRequest({
          method: 'POST',
          path: '/api/v1/straps',
          body: { name: 'Test Strap' },
        });
        const res = createMockResponse();
        const next = jest.fn();

        await middleware(req, res, next);

        expect(mockEnqueue).toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(202);
        expect(res.body).toMatchObject({
          status: 'accepted',
          requestId: 'test-uuid-1234',
        });
        expect(req.cqrsQueued).toBe(true);
        expect(next).not.toHaveBeenCalled();
      });

      it('should queue PUT requests', async () => {
        const middleware = createCQRSMiddleware({ enabled: true });
        const req = createMockRequest({
          method: 'PUT',
          path: '/api/v1/straps/123',
          body: { name: 'Updated' },
        });
        const res = createMockResponse();
        const next = jest.fn();

        await middleware(req, res, next);

        expect(mockEnqueue).toHaveBeenCalled();
        const message: WriteMessage = mockEnqueue.mock.calls[0][0];
        expect(message.operation).toBe('update');
      });

      it('should queue DELETE requests', async () => {
        const middleware = createCQRSMiddleware({ enabled: true });
        const req = createMockRequest({
          method: 'DELETE',
          path: '/api/v1/straps/123',
        });
        const res = createMockResponse();
        const next = jest.fn();

        await middleware(req, res, next);

        expect(mockEnqueue).toHaveBeenCalled();
        const message: WriteMessage = mockEnqueue.mock.calls[0][0];
        expect(message.operation).toBe('delete');
      });

      it('should add Location header for POST requests', async () => {
        const middleware = createCQRSMiddleware({ enabled: true });
        const req = createMockRequest({
          method: 'POST',
          path: '/api/v1/straps',
        });
        const res = createMockResponse();
        const next = jest.fn();

        await middleware(req, res, next);

        expect(res.setHeader).toHaveBeenCalledWith('Location', '/api/v1/straps/test-uuid-1234');
      });

      it('should include user ID in queued message', async () => {
        const middleware = createCQRSMiddleware({ enabled: true });
        const req = createMockRequest({
          method: 'POST',
          path: '/api/v1/straps',
          user: { id: 'user-123', username: 'user-123', email: 'test@test.com', role: 'Engineer' },
        });
        const res = createMockResponse();
        const next = jest.fn();

        await middleware(req, res, next);

        const message: WriteMessage = mockEnqueue.mock.calls[0][0];
        expect((message.payload as Record<string, unknown>).userId).toBe('user-123');
      });

      it('should infer broadcast room from workflow path', async () => {
        const middleware = createCQRSMiddleware({ enabled: true });
        const req = createMockRequest({
          method: 'POST',
          path: '/api/v1/workflows/wf-abc/straps',
        });
        const res = createMockResponse();
        const next = jest.fn();

        await middleware(req, res, next);

        const message: WriteMessage = mockEnqueue.mock.calls[0][0];
        expect((message.payload as Record<string, unknown>).broadcastRoom).toBe('workflow:wf-abc');
      });
    });

    describe('error handling', () => {
      it('should fall back to sync processing on queue error', async () => {
        mockEnqueue.mockRejectedValueOnce(new Error('Queue error'));

        const middleware = createCQRSMiddleware({ enabled: true });
        const req = createMockRequest({
          method: 'POST',
          path: '/api/v1/straps',
        });
        const res = createMockResponse();
        const next = jest.fn();

        await middleware(req, res, next);

        expect(next).toHaveBeenCalled();
        expect(res.status).not.toHaveBeenCalledWith(202);
      });
    });
  });

  describe('helper functions', () => {
    describe('wasQueued', () => {
      it('should return true if request was queued', () => {
        const req = createMockRequest();
        req.cqrsQueued = true;
        expect(wasQueued(req)).toBe(true);
      });

      it('should return false if request was not queued', () => {
        const req = createMockRequest();
        expect(wasQueued(req)).toBe(false);
      });
    });

    describe('getRequestId', () => {
      it('should return request ID if set', () => {
        const req = createMockRequest();
        req.requestId = 'test-id';
        expect(getRequestId(req)).toBe('test-id');
      });

      it('should return undefined if not set', () => {
        const req = createMockRequest();
        expect(getRequestId(req)).toBeUndefined();
      });
    });
  });

  describe('DEFAULT_SYNC_ROUTES', () => {
    it('should include auth routes', () => {
      expect(DEFAULT_SYNC_ROUTES).toContain('/api/v1/auth');
    });

    it('should include health routes', () => {
      expect(DEFAULT_SYNC_ROUTES).toContain('/api/v1/health');
    });
  });
});
