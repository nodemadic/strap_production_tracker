# Testing Strategy

> **Database:** SQLite (all test environments)
> **Architecture:** CQRS with write queue
> **Test Runner:** Vitest (unit), Jest (API), Playwright (E2E)

## Testing Pyramid
```text
        E2E Tests (10%)
        /              \
    Integration Tests (30%)
    /                      \
Frontend Unit (30%)  Backend Unit (30%)
```

## Test Organization

**Frontend Tests:**
```text
apps/web/tests/
├── unit/
│   ├── components/
│   │   └── KanbanCard.test.tsx
│   ├── hooks/
│   │   ├── useWebSocket.test.ts
│   │   └── useOptimisticUpdate.test.ts
│   └── stores/
│       └── kanbanStore.test.ts
├── integration/
│   └── websocket-flow.test.tsx
└── setup.ts
```

**Backend Tests:**
```text
apps/api/tests/
├── unit/
│   ├── services/
│   │   ├── strap.service.test.ts
│   │   ├── strap-creation.service.test.ts
│   │   └── workflow.service.test.ts
│   ├── adapters/
│   │   ├── local-write-queue.test.ts
│   │   └── local-ws-adapter.test.ts
│   └── utils/
│       └── optimistic-lock.test.ts
├── integration/
│   ├── api/
│   │   ├── straps.test.ts           # REST API tests
│   │   ├── straps-cqrs.test.ts      # CQRS flow tests
│   │   └── websocket.test.ts        # WebSocket tests
│   └── database/
│       └── sqlite-migrations.test.ts
└── fixtures/
    ├── test-database.ts             # SQLite test setup
    └── mock-adapters.ts             # Mock queue, WS, storage
```

**E2E Tests:**
```text
e2e/tests/
├── production-flow.spec.ts
├── inventory-management.spec.ts
├── pcb-lifecycle.spec.ts
├── order-fulfillment.spec.ts
└── cqrs-sync.spec.ts                # Test optimistic UI + WS sync
```

## CQRS Testing Patterns

### Testing Write Operations (202 Accepted)

```typescript
// tests/integration/api/straps-cqrs.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../../../src/app';
import { LocalWriteQueue } from '../../../src/infrastructure/local-write-queue';
import { waitForWriteCompletion } from '../../helpers/cqrs-helpers';

describe('Strap CQRS Flow', () => {
  let writeQueue: LocalWriteQueue;

  beforeEach(async () => {
    writeQueue = app.get('writeQueue');
    await writeQueue.clear();
  });

  it('should return 202 Accepted for create operation', async () => {
    const response = await request(app)
      .post('/api/v1/straps')
      .set('Authorization', `Bearer ${testToken}`)
      .send({
        workflowId: testWorkflowId,
        priority: 'Normal'
      });

    expect(response.status).toBe(202);
    expect(response.body).toEqual({
      message: 'Accepted',
      status: 'queued'
    });
  });

  it('should process write and broadcast via WebSocket', async () => {
    const wsMessages: any[] = [];
    const ws = await createTestWebSocket(testToken);
    ws.on('message', (data) => wsMessages.push(JSON.parse(data)));
    ws.send(JSON.stringify({ action: 'subscribe', room: `workflow-${testWorkflowId}` }));

    // Create strap (queued)
    await request(app)
      .post('/api/v1/straps')
      .set('Authorization', `Bearer ${testToken}`)
      .send({ workflowId: testWorkflowId });

    // Wait for write to complete
    await waitForWriteCompletion(writeQueue);

    // Verify WebSocket broadcast
    expect(wsMessages).toContainEqual(
      expect.objectContaining({
        type: 'strap.created',
        data: expect.objectContaining({
          workflowId: testWorkflowId
        })
      })
    );
  });

  it('should handle write failures via DLQ', async () => {
    // Simulate write failure
    writeQueue.simulateFailure(true);

    await request(app)
      .post('/api/v1/straps')
      .set('Authorization', `Bearer ${testToken}`)
      .send({ workflowId: testWorkflowId });

    await waitForWriteCompletion(writeQueue);

    // Verify message went to DLQ
    const dlqMessages = writeQueue.getDLQMessages();
    expect(dlqMessages.length).toBe(1);
    expect(dlqMessages[0].type).toBe('CREATE_STRAP');
  });
});
```

### Testing Optimistic Updates

```typescript
// tests/unit/stores/kanbanStore.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { useKanbanStore } from '../../../src/stores/kanbanStore';
import { mockStrap } from '../../fixtures/straps';

describe('KanbanStore Optimistic Updates', () => {
  beforeEach(() => {
    useKanbanStore.getState().reset();
  });

  it('should apply optimistic update immediately', () => {
    const store = useKanbanStore.getState();
    store.addStrap(mockStrap);

    // Move strap optimistically
    store.moveStrapOptimistic(mockStrap.uid, 2);

    // Verify optimistic state
    const strap = store.straps.get(mockStrap.uid);
    expect(strap?.currentStepIndex).toBe(2);
    expect(store.pendingUpdates.has(mockStrap.uid)).toBe(true);
  });

  it('should confirm optimistic update on WebSocket message', () => {
    const store = useKanbanStore.getState();
    store.addStrap(mockStrap);
    store.moveStrapOptimistic(mockStrap.uid, 2);

    // Simulate WebSocket confirmation
    store.applyWebSocketUpdate({
      type: 'strap.advanced',
      data: { ...mockStrap, currentStepIndex: 2, updatedAt: new Date().toISOString() }
    });

    // Verify confirmed state
    expect(store.pendingUpdates.has(mockStrap.uid)).toBe(false);
    expect(store.straps.get(mockStrap.uid)?.currentStepIndex).toBe(2);
  });

  it('should revert optimistic update on error', () => {
    const store = useKanbanStore.getState();
    const originalStrap = { ...mockStrap, currentStepIndex: 1 };
    store.addStrap(originalStrap);
    store.moveStrapOptimistic(mockStrap.uid, 2);

    // Simulate error WebSocket message
    store.applyWebSocketUpdate({
      type: 'strap.error',
      data: { uid: mockStrap.uid, error: 'Write failed' }
    });

    // Store should trigger reload (in real app)
    expect(store.pendingUpdates.has(mockStrap.uid)).toBe(false);
  });
});
```

### Testing WebSocket Connections

```typescript
// tests/integration/api/websocket.test.ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import WebSocket from 'ws';
import { startTestServer, stopTestServer } from '../../helpers/test-server';

describe('WebSocket Integration', () => {
  let serverUrl: string;
  let wsUrl: string;

  beforeAll(async () => {
    const server = await startTestServer();
    serverUrl = `http://localhost:${server.httpPort}`;
    wsUrl = `ws://localhost:${server.wsPort}`;
  });

  afterAll(async () => {
    await stopTestServer();
  });

  it('should authenticate with JWT token', async () => {
    const ws = new WebSocket(`${wsUrl}?token=${testToken}`);

    await new Promise<void>((resolve, reject) => {
      ws.on('open', () => resolve());
      ws.on('error', reject);
    });

    expect(ws.readyState).toBe(WebSocket.OPEN);
    ws.close();
  });

  it('should reject invalid token', async () => {
    const ws = new WebSocket(`${wsUrl}?token=invalid`);

    await new Promise<void>((resolve) => {
      ws.on('close', (code) => {
        expect(code).toBe(4001); // Unauthorized
        resolve();
      });
    });
  });

  it('should subscribe to room and receive updates', async () => {
    const ws = new WebSocket(`${wsUrl}?token=${testToken}`);
    const messages: any[] = [];

    ws.on('message', (data) => {
      messages.push(JSON.parse(data.toString()));
    });

    await new Promise<void>((resolve) => ws.on('open', resolve));

    // Subscribe to room
    ws.send(JSON.stringify({ action: 'subscribe', room: 'workflow-test' }));

    // Trigger update via API
    await fetch(`${serverUrl}/api/v1/straps`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${testToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ workflowId: 'test' })
    });

    // Wait for broadcast
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(messages).toContainEqual(
      expect.objectContaining({ type: 'strap.created' })
    );

    ws.close();
  });
});
```

## SQLite-Specific Testing

### Test Database Setup

```typescript
// tests/fixtures/test-database.ts
import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const TEST_DB_PATH = path.join(__dirname, '../../data/test-db.sqlite');

export async function setupTestDatabase(): Promise<PrismaClient> {
  // Remove existing test database
  if (fs.existsSync(TEST_DB_PATH)) {
    fs.unlinkSync(TEST_DB_PATH);
  }

  // Set test database URL
  process.env.DATABASE_URL = `file:${TEST_DB_PATH}`;

  // Run migrations
  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: `file:${TEST_DB_PATH}` }
  });

  // Create Prisma client
  const prisma = new PrismaClient();
  await prisma.$connect();

  return prisma;
}

export async function cleanupTestDatabase(prisma: PrismaClient): Promise<void> {
  // Delete all data in reverse order of dependencies
  await prisma.auditLog.deleteMany();
  await prisma.inventoryAdjustment.deleteMany();
  await prisma.standingInventoryAdjustment.deleteMany();
  await prisma.standingInventory.deleteMany();
  await prisma.strap.deleteMany();
  await prisma.order.deleteMany();
  await prisma.workflow.deleteMany();
  await prisma.pcb.deleteMany();
  await prisma.componentCompatibility.deleteMany();
  await prisma.component.deleteMany();
  await prisma.user.deleteMany();
}

export async function teardownTestDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$disconnect();
  if (fs.existsSync(TEST_DB_PATH)) {
    fs.unlinkSync(TEST_DB_PATH);
  }
}
```

### Testing Optimistic Locking

```typescript
// tests/unit/utils/optimistic-lock.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { withOptimisticLock } from '../../../src/services/helpers/optimistic-lock.helper';

describe('Optimistic Locking', () => {
  let mockRecord: { id: string; value: number; updatedAt: Date };

  beforeEach(() => {
    mockRecord = { id: '1', value: 10, updatedAt: new Date() };
  });

  it('should succeed on first attempt when no conflict', async () => {
    const getRecord = vi.fn().mockResolvedValue(mockRecord);
    const updateRecord = vi.fn().mockResolvedValue({ ...mockRecord, value: 20 });

    const result = await withOptimisticLock(getRecord, updateRecord);

    expect(result.value).toBe(20);
    expect(getRecord).toHaveBeenCalledTimes(1);
    expect(updateRecord).toHaveBeenCalledTimes(1);
  });

  it('should retry on concurrent modification', async () => {
    const conflictingRecord = { ...mockRecord, updatedAt: new Date(Date.now() + 1000) };
    let attempts = 0;

    const getRecord = vi.fn().mockImplementation(() => {
      attempts++;
      return Promise.resolve(attempts === 1 ? mockRecord : conflictingRecord);
    });

    const updateRecord = vi.fn()
      .mockRejectedValueOnce(new Error('Conflict'))
      .mockResolvedValueOnce({ ...mockRecord, value: 20 });

    const result = await withOptimisticLock(getRecord, updateRecord, { maxRetries: 3 });

    expect(result.value).toBe(20);
    expect(attempts).toBe(2);
  });

  it('should fail after max retries', async () => {
    const getRecord = vi.fn().mockResolvedValue(mockRecord);
    const updateRecord = vi.fn().mockRejectedValue(new Error('Conflict'));

    await expect(
      withOptimisticLock(getRecord, updateRecord, { maxRetries: 3 })
    ).rejects.toThrow('Optimistic lock failed after max retries');

    expect(updateRecord).toHaveBeenCalledTimes(3);
  });
});
```

## Mock Adapters for Testing

```typescript
// tests/fixtures/mock-adapters.ts
import { WriteQueueAdapter, WebSocketAdapter, ConnectionStoreAdapter } from '../../src/infrastructure/adapters';

export class MockWriteQueue implements WriteQueueAdapter {
  private messages: any[] = [];
  private dlq: any[] = [];
  private shouldFail = false;
  private processCallback?: (msg: any) => Promise<void>;

  async enqueue(message: any): Promise<void> {
    this.messages.push(message);

    if (this.processCallback) {
      try {
        if (this.shouldFail) {
          throw new Error('Simulated failure');
        }
        await this.processCallback(message);
      } catch (error) {
        this.dlq.push({ ...message, error });
      }
    }
  }

  onProcess(callback: (msg: any) => Promise<void>): void {
    this.processCallback = callback;
  }

  simulateFailure(fail: boolean): void {
    this.shouldFail = fail;
  }

  getMessages(): any[] {
    return [...this.messages];
  }

  getDLQMessages(): any[] {
    return [...this.dlq];
  }

  clear(): void {
    this.messages = [];
    this.dlq = [];
    this.shouldFail = false;
  }
}

export class MockWebSocketAdapter implements WebSocketAdapter {
  private broadcasts: { room: string; message: any }[] = [];
  private sentMessages: { connectionId: string; message: any }[] = [];

  async broadcast(room: string, message: any): Promise<void> {
    this.broadcasts.push({ room, message });
  }

  async sendToConnection(connectionId: string, message: any): Promise<void> {
    this.sentMessages.push({ connectionId, message });
  }

  getBroadcasts(): { room: string; message: any }[] {
    return [...this.broadcasts];
  }

  getSentMessages(): { connectionId: string; message: any }[] {
    return [...this.sentMessages];
  }

  clear(): void {
    this.broadcasts = [];
    this.sentMessages = [];
  }
}

export class MockConnectionStore implements ConnectionStoreAdapter {
  private connections = new Map<string, { userId: string; room: string }>();

  async add(connectionId: string, userId: string, room: string): Promise<void> {
    this.connections.set(connectionId, { userId, room });
  }

  async remove(connectionId: string): Promise<void> {
    this.connections.delete(connectionId);
  }

  async getByRoom(room: string): Promise<string[]> {
    const result: string[] = [];
    this.connections.forEach((value, key) => {
      if (value.room === room) {
        result.push(key);
      }
    });
    return result;
  }

  clear(): void {
    this.connections.clear();
  }
}
```

## Test Configuration

### Vitest Configuration (Frontend)

```typescript
// apps/web/vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['./tests/**/*.test.{ts,tsx}'],
    coverage: {
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/', 'tests/']
    }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  }
});
```

### Jest Configuration (Backend)

```typescript
// apps/api/jest.config.js
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1'
  },
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  globalSetup: '<rootDir>/tests/global-setup.ts',
  globalTeardown: '<rootDir>/tests/global-teardown.ts',
  testTimeout: 30000,
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/prisma/**'
  ]
};
```

## Running Tests

```bash
# Unit tests
npm run test:unit           # All unit tests
npm run test:unit:web       # Frontend unit tests
npm run test:unit:api       # Backend unit tests

# Integration tests
npm run test:integration    # All integration tests
npm run test:api            # API tests (inside Docker)

# E2E tests
npm run test:e2e            # Playwright E2E tests

# All tests
npm run test:all            # Run all tests

# With coverage
npm run test:coverage       # Generate coverage report
```

## CI/CD Test Pipeline

```yaml
# .github/workflows/test.yml
name: Test
on: [push, pull_request]

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - run: npm run test:unit

  integration-tests:
    runs-on: ubuntu-latest
    services:
      # No PostgreSQL or Redis needed - SQLite is file-based
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - run: npx prisma generate
      - run: npx prisma migrate deploy
      - run: npm run test:integration
        env:
          DATABASE_URL: file:./test-db.sqlite
          QUEUE_PROVIDER: local
          WEBSOCKET_PROVIDER: local
          CONNECTIONS_STORE: local
          AUTH_PROVIDER: mock

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npm ci
      - run: npx playwright install --with-deps
      - run: npm run test:e2e
```
