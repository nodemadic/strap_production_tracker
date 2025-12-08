/**
 * Integration Tests for CQRS Middleware
 *
 * Story 6.6.9: CQRS Route Middleware
 *
 * Tests the middleware integrated with Express app:
 * - GET requests processed synchronously
 * - Auth routes bypass queue
 * - Write operations return 202 Accepted
 * - Request tracing through full flow
 */

import request from 'supertest';
import express, { Application, Request, Response } from 'express';
import {
  createCQRSMiddleware,
  requestIdMiddleware,
  AcceptedResponse,
} from '../../../src/middleware/cqrs.middleware';
import { LocalWriteQueue } from '../../../src/queue/local-write-queue';
import type { WriteMessage, MessageHandler } from '../../../src/queue';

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
    queueProvider: 'local',
  },
}));

// Track queued messages
let queuedMessages: WriteMessage[] = [];
let mockQueue: LocalWriteQueue;

// Mock queue factory
jest.mock('../../../src/queue', () => ({
  getWriteQueue: jest.fn(() => mockQueue),
}));

/**
 * Create test Express app with CQRS middleware
 */
function createTestApp(cqrsEnabled = true): Application {
  const app = express();
  app.use(express.json());
  app.use(requestIdMiddleware());

  if (cqrsEnabled) {
    app.use(
      createCQRSMiddleware({
        enabled: true,
        enableLogging: false,
        syncRoutes: ['/api/v1/auth', '/api/v1/health'],
      })
    );
  }

  // Test routes
  app.get('/api/v1/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.get('/api/v1/straps', (_req: Request, res: Response) => {
    res.json({ straps: [] });
  });

  app.get('/api/v1/straps/:id', (req: Request, res: Response) => {
    res.json({ uid: req.params.id, name: 'Test Strap' });
  });

  app.post('/api/v1/auth/login', (req: Request, res: Response) => {
    res.json({ token: 'test-token', user: req.body });
  });

  app.post('/api/v1/straps', (req: Request, res: Response) => {
    res.status(201).json({ uid: 'new-strap-123', ...req.body });
  });

  app.put('/api/v1/straps/:id', (req: Request, res: Response) => {
    res.json({ uid: req.params.id, ...req.body, updated: true });
  });

  app.delete('/api/v1/straps/:id', (req: Request, res: Response) => {
    res.status(204).send();
  });

  app.post('/api/v1/workflows/:workflowId/straps', (req: Request, res: Response) => {
    res.status(201).json({ uid: 'strap-in-workflow', workflowId: req.params.workflowId });
  });

  return app;
}

describe('CQRS Middleware Integration', () => {
  beforeEach(() => {
    queuedMessages = [];
    mockQueue = new LocalWriteQueue({ maxRetries: 1 });

    // Capture queued messages
    const originalEnqueue = mockQueue.enqueue.bind(mockQueue);
    mockQueue.enqueue = async (message: WriteMessage) => {
      queuedMessages.push(message);
      return originalEnqueue(message);
    };
  });

  afterEach(async () => {
    await mockQueue.stop();
  });

  describe('Request ID tracing', () => {
    it('should generate request ID for all requests', async () => {
      const app = createTestApp(false); // CQRS disabled to test basic ID middleware

      const response = await request(app).get('/api/v1/health');

      expect(response.headers['x-request-id']).toBeDefined();
      expect(response.headers['x-request-id']).toMatch(/^[a-f0-9-]+$/);
    });

    it('should use provided request ID', async () => {
      const app = createTestApp(false);

      const response = await request(app)
        .get('/api/v1/health')
        .set('X-Request-Id', 'custom-request-id');

      expect(response.headers['x-request-id']).toBe('custom-request-id');
    });
  });

  describe('Synchronous routes', () => {
    it('should process GET requests synchronously', async () => {
      const app = createTestApp();

      const response = await request(app).get('/api/v1/straps');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ straps: [] });
      expect(queuedMessages).toHaveLength(0);
    });

    it('should process GET with params synchronously', async () => {
      const app = createTestApp();

      const response = await request(app).get('/api/v1/straps/strap-123');

      expect(response.status).toBe(200);
      expect(response.body.uid).toBe('strap-123');
      expect(queuedMessages).toHaveLength(0);
    });

    it('should process auth routes synchronously', async () => {
      const app = createTestApp();

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'test@test.com', password: 'password' });

      expect(response.status).toBe(200);
      expect(response.body.token).toBe('test-token');
      expect(queuedMessages).toHaveLength(0);
    });

    it('should process health checks synchronously', async () => {
      const app = createTestApp();

      const response = await request(app).get('/api/v1/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
      expect(queuedMessages).toHaveLength(0);
    });
  });

  describe('Asynchronous write operations', () => {
    it('should queue POST requests and return 202', async () => {
      const app = createTestApp();

      const response = await request(app)
        .post('/api/v1/straps')
        .send({ name: 'New Strap' });

      expect(response.status).toBe(202);
      expect(response.body.status).toBe('accepted');
      expect(response.body.requestId).toBeDefined();
      expect(response.body.queuedAt).toBeDefined();
      expect(queuedMessages).toHaveLength(1);
    });

    it('should queue PUT requests and return 202', async () => {
      const app = createTestApp();

      const response = await request(app)
        .put('/api/v1/straps/123')
        .send({ name: 'Updated Strap' });

      expect(response.status).toBe(202);
      expect(queuedMessages).toHaveLength(1);
      expect(queuedMessages[0].operation).toBe('update');
    });

    it('should queue DELETE requests and return 202', async () => {
      const app = createTestApp();

      const response = await request(app).delete('/api/v1/straps/123');

      expect(response.status).toBe(202);
      expect(queuedMessages).toHaveLength(1);
      expect(queuedMessages[0].operation).toBe('delete');
    });

    it('should include Location header for POST requests', async () => {
      const app = createTestApp();

      const response = await request(app)
        .post('/api/v1/straps')
        .send({ name: 'New Strap' });

      expect(response.headers['location']).toMatch(/^\/api\/v1\/straps\//);
    });

    it('should include correct request ID in response', async () => {
      const app = createTestApp();

      const response = await request(app)
        .post('/api/v1/straps')
        .set('X-Request-Id', 'my-trace-id')
        .send({ name: 'New Strap' });

      expect(response.headers['x-request-id']).toBe('my-trace-id');
      const body = response.body as AcceptedResponse;
      expect(body.requestId).toBe('my-trace-id');
    });
  });

  describe('Message content', () => {
    it('should include method in queued message', async () => {
      const app = createTestApp();

      await request(app)
        .post('/api/v1/straps')
        .send({ name: 'Test' });

      expect(queuedMessages[0].payload).toMatchObject({
        method: 'POST',
        path: '/api/v1/straps',
      });
    });

    it('should include body in queued message', async () => {
      const app = createTestApp();

      await request(app)
        .post('/api/v1/straps')
        .send({ name: 'Test Strap', size: 'Large' });

      expect((queuedMessages[0].payload as Record<string, unknown>).body).toEqual({
        name: 'Test Strap',
        size: 'Large',
      });
    });

    it('should include path in queued message', async () => {
      const app = createTestApp();

      await request(app)
        .put('/api/v1/straps/abc-123')
        .send({ name: 'Updated' });

      expect((queuedMessages[0].payload as Record<string, unknown>).path).toBe('/api/v1/straps/abc-123');
    });

    it('should infer broadcast room from workflow path', async () => {
      const app = createTestApp();

      await request(app)
        .post('/api/v1/workflows/wf-999/straps')
        .send({ name: 'Workflow Strap' });

      expect((queuedMessages[0].payload as Record<string, unknown>).broadcastRoom).toBe('workflow:wf-999');
    });

    it('should include entity type in message', async () => {
      const app = createTestApp();

      await request(app)
        .post('/api/v1/straps')
        .send({ name: 'Test' });

      expect(queuedMessages[0].entity).toBe('straps');
    });
  });

  describe('CQRS disabled', () => {
    it('should process all requests synchronously when disabled', async () => {
      const app = createTestApp(false);

      const response = await request(app)
        .post('/api/v1/straps')
        .send({ name: 'New Strap' });

      expect(response.status).toBe(201);
      expect(response.body.uid).toBe('new-strap-123');
      expect(queuedMessages).toHaveLength(0);
    });
  });

  describe('Multiple requests', () => {
    it('should queue multiple write requests independently', async () => {
      const app = createTestApp();

      await Promise.all([
        request(app).post('/api/v1/straps').send({ name: 'Strap 1' }),
        request(app).post('/api/v1/straps').send({ name: 'Strap 2' }),
        request(app).post('/api/v1/straps').send({ name: 'Strap 3' }),
      ]);

      expect(queuedMessages).toHaveLength(3);
    });

    it('should not queue GET requests mixed with writes', async () => {
      const app = createTestApp();

      await Promise.all([
        request(app).get('/api/v1/straps'),
        request(app).post('/api/v1/straps').send({ name: 'New' }),
        request(app).get('/api/v1/straps/123'),
        request(app).put('/api/v1/straps/123').send({ name: 'Updated' }),
      ]);

      // Only POST and PUT should be queued
      expect(queuedMessages).toHaveLength(2);
    });
  });
});
