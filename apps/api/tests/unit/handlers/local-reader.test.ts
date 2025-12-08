/**
 * Unit Tests for LocalReaderHandler
 *
 * Story 6.6.7: Local Reader Handler
 *
 * Tests:
 * - Read operation detection logic
 * - Request routing through Express
 * - Response format matching Lambda output
 * - Performance logging and metrics
 * - Error handling
 */

import { LocalReaderHandler, LocalReaderResponse } from '../../../src/handlers/local-reader';
import {
  HandlerFactory,
  getReadHandler,
  isReadOperation,
} from '../../../src/handlers/handler-factory';

// Mock the app module
jest.mock('../../../src/app', () => ({
  createApp: jest.fn(() => {
    // Return a mock Express app that handles requests
    return (req: unknown, res: { status: (code: number) => { json: (data: unknown) => void }; json: (data: unknown) => void }) => {
      const mockReq = req as { method: string; path: string };

      // Simulate route handling
      if (mockReq.path === '/api/v1/health') {
        res.json({ status: 'healthy' });
      } else if (mockReq.path === '/api/v1/straps') {
        res.json({ straps: [], total: 0 });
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

describe('LocalReaderHandler', () => {
  let handler: LocalReaderHandler;

  beforeEach(() => {
    jest.clearAllMocks();
    handler = new LocalReaderHandler({
      enablePerformanceLogging: false,
      slowQueryThresholdMs: 100,
    });
  });

  describe('isReadOperation', () => {
    it('should identify GET requests as read operations', () => {
      expect(LocalReaderHandler.isReadOperation('GET', '/api/v1/straps')).toBe(true);
      expect(LocalReaderHandler.isReadOperation('get', '/api/v1/straps')).toBe(true);
    });

    it('should NOT identify POST/PUT/PATCH/DELETE as read operations', () => {
      expect(LocalReaderHandler.isReadOperation('POST', '/api/v1/straps')).toBe(false);
      expect(LocalReaderHandler.isReadOperation('PUT', '/api/v1/straps/123')).toBe(false);
      expect(LocalReaderHandler.isReadOperation('PATCH', '/api/v1/straps/123')).toBe(false);
      expect(LocalReaderHandler.isReadOperation('DELETE', '/api/v1/straps/123')).toBe(false);
    });

    it('should treat OPTIONS (CORS preflight) as read operation', () => {
      expect(LocalReaderHandler.isReadOperation('OPTIONS', '/api/v1/straps')).toBe(true);
    });

    it('should treat auth routes as read operations (synchronous handling)', () => {
      expect(LocalReaderHandler.isReadOperation('POST', '/api/v1/auth/login')).toBe(true);
      expect(LocalReaderHandler.isReadOperation('POST', '/api/v1/auth/logout')).toBe(true);
      expect(LocalReaderHandler.isReadOperation('POST', '/api/v1/auth/refresh')).toBe(true);
    });

    it('should treat health check routes as read operations', () => {
      expect(LocalReaderHandler.isReadOperation('GET', '/api/v1/health')).toBe(true);
    });
  });

  describe('handleRequest', () => {
    it('should return response matching Lambda format', async () => {
      const response = await handler.handleRequest('GET', '/api/v1/health');

      expect(response).toHaveProperty('statusCode');
      expect(response).toHaveProperty('headers');
      expect(response).toHaveProperty('body');
      expect(typeof response.statusCode).toBe('number');
      expect(typeof response.body).toBe('string');
    });

    it('should include CORS headers in response', async () => {
      const response = await handler.handleRequest('GET', '/api/v1/health');

      expect(response.headers['Access-Control-Allow-Origin']).toBe('*');
    });

    it('should include request ID in response headers', async () => {
      const response = await handler.handleRequest('GET', '/api/v1/health');

      expect(response.headers['X-Request-Id']).toBeDefined();
      expect(response.headers['X-Request-Id']).toMatch(/^local-/);
    });

    it('should return JSON body for successful requests', async () => {
      const response = await handler.handleRequest('GET', '/api/v1/straps');

      expect(() => JSON.parse(response.body)).not.toThrow();
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('straps');
    });

    it('should pass headers to the Express app', async () => {
      const response = await handler.handleRequest('GET', '/api/v1/straps', {
        headers: {
          'Authorization': 'Bearer test-token',
          'X-Custom-Header': 'custom-value',
        },
      });

      expect(response.statusCode).toBeDefined();
    });
  });

  describe('metrics', () => {
    it('should track total requests', async () => {
      expect(handler.getMetrics().totalRequests).toBe(0);

      await handler.handleRequest('GET', '/api/v1/health');
      await handler.handleRequest('GET', '/api/v1/straps');

      const metrics = handler.getMetrics();
      expect(metrics.totalRequests).toBe(2);
    });

    it('should calculate average duration', async () => {
      await handler.handleRequest('GET', '/api/v1/health');
      await handler.handleRequest('GET', '/api/v1/straps');

      const metrics = handler.getMetrics();
      expect(metrics.avgDurationMs).toBeGreaterThanOrEqual(0);
    });

    it('should return zero avg duration when no requests', () => {
      const metrics = handler.getMetrics();
      expect(metrics.avgDurationMs).toBe(0);
    });
  });

  describe('error handling', () => {
    it('should return 500 status for errors', async () => {
      // Request a path that triggers an error in our mock
      const response = await handler.handleRequest('GET', '/api/v1/error');

      expect(response.statusCode).toBe(500);
    });

    it('should return JSON error body', async () => {
      const response = await handler.handleRequest('GET', '/api/v1/error');

      expect(() => JSON.parse(response.body)).not.toThrow();
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('error');
    });
  });
});

describe('HandlerFactory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getProvider', () => {
    it('should return "local" when storageProvider is "local"', () => {
      const factory = new HandlerFactory();
      expect(factory.getProvider()).toBe('local');
    });

    it('should return forced provider when specified', () => {
      const factory = new HandlerFactory({ forceProvider: 'lambda' });
      expect(factory.getProvider()).toBe('lambda');
    });
  });

  describe('isLocalMode', () => {
    it('should return true in local mode', () => {
      const factory = new HandlerFactory();
      expect(factory.isLocalMode()).toBe(true);
    });

    it('should return false in lambda mode', () => {
      const factory = new HandlerFactory({ forceProvider: 'lambda' });
      expect(factory.isLocalMode()).toBe(false);
    });
  });

  describe('isLambdaMode', () => {
    it('should return false in local mode', () => {
      const factory = new HandlerFactory();
      expect(factory.isLambdaMode()).toBe(false);
    });

    it('should return true in lambda mode', () => {
      const factory = new HandlerFactory({ forceProvider: 'lambda' });
      expect(factory.isLambdaMode()).toBe(true);
    });
  });

  describe('getReadHandler', () => {
    it('should return a read handler', () => {
      const factory = new HandlerFactory();
      const handler = factory.getReadHandler();

      expect(handler).toBeDefined();
      expect(typeof handler.handleRequest).toBe('function');
      expect(typeof handler.isReadOperation).toBe('function');
      expect(typeof handler.getMetrics).toBe('function');
    });

    it('should return the same handler instance on multiple calls', () => {
      const factory = new HandlerFactory();
      const handler1 = factory.getReadHandler();
      const handler2 = factory.getReadHandler();

      expect(handler1).toBe(handler2);
    });
  });

  describe('getHandlerInfo', () => {
    it('should return handler configuration info', () => {
      const factory = new HandlerFactory();
      const info = factory.getHandlerInfo();

      expect(info).toHaveProperty('provider');
      expect(info).toHaveProperty('storageProvider');
      expect(info).toHaveProperty('queueProvider');
      expect(info).toHaveProperty('environment');
    });
  });
});

describe('Exported convenience functions', () => {
  it('getReadHandler should return a handler', () => {
    const handler = getReadHandler();
    expect(handler).toBeDefined();
    expect(typeof handler.handleRequest).toBe('function');
  });

  it('isReadOperation should delegate to LocalReaderHandler', () => {
    expect(isReadOperation('GET', '/api/v1/straps')).toBe(true);
    expect(isReadOperation('POST', '/api/v1/straps')).toBe(false);
    expect(isReadOperation('POST', '/api/v1/auth/login')).toBe(true);
  });
});
