# Testing Documentation

## Overview

This document provides comprehensive guidelines for writing, running, and maintaining tests in the Strap Production Tracker project. All tests run inside Docker containers following our Docker-first development workflow.

## Table of Contents

1. [Testing Philosophy](#testing-philosophy)
2. [Test Structure](#test-structure)
3. [Writing Tests](#writing-tests)
4. [Running Tests](#running-tests)
5. [Common Patterns](#common-patterns)
6. [Troubleshooting](#troubleshooting)
7. [Best Practices](#best-practices)

## Testing Philosophy

### Core Principles

1. **Zero Failures Policy**: No test failures allowed in main branch
2. **Docker-First**: All tests run inside Docker containers
3. **Coverage Thresholds**: Minimum 70% coverage for all metrics
4. **Test Pyramid**: Many unit tests, some integration tests, few E2E tests
5. **Fast Feedback**: Unit tests complete in < 30s, integration in < 2min

### Test Types

| Type | Purpose | Location | Tool | Speed |
|------|---------|----------|------|-------|
| **Unit** | Test individual functions/classes | `tests/unit/` | Jest/Vitest | Fast (ms) |
| **Integration** | Test API endpoints + DB | `tests/integration/` | Jest + Supertest | Medium (seconds) |
| **Component** | Test React components | `tests/unit/components/` | Vitest + RTL | Fast (ms) |
| **E2E** | Test full user flows | `tests/e2e/` | Playwright | Slow (seconds) |

## Test Structure

### Backend Test Organization

```
apps/api/tests/
├── unit/
│   ├── services/          # Business logic tests
│   ├── repositories/      # Data access tests
│   ├── middleware/        # Middleware tests
│   └── schemas/           # Validation tests
├── integration/
│   ├── api/               # API endpoint tests
│   └── framework/         # Framework feature tests
├── fixtures/              # Shared test data
└── setup.ts               # Jest configuration
```

### Frontend Test Organization

```
apps/web/tests/
├── unit/
│   ├── components/        # React component tests
│   ├── hooks/             # Custom hook tests
│   └── services/          # Service layer tests
├── integration/           # Integration tests
├── utils/
│   └── msw/               # MSW mock handlers
└── setup.ts               # Vitest configuration
```

## Writing Tests

### Unit Test Template (Backend - Jest)

```typescript
import { describe, it, expect, jest } from '@jest/globals';
import { MyService } from '../services/my.service';
import { MyRepository } from '../repositories/my.repository';

// Mock dependencies
jest.mock('../repositories/my.repository');

describe('MyService', () => {
  let service: MyService;
  let mockRepository: jest.Mocked<MyRepository>;

  beforeEach(() => {
    // Reset mocks before each test
    jest.clearAllMocks();

    // Create mock repository
    mockRepository = {
      findById: jest.fn(),
      create: jest.fn(),
    } as any;

    // Instantiate service with mocked dependencies
    service = new MyService(mockRepository);
  });

  describe('getById', () => {
    it('should return item when found', async () => {
      // Arrange
      const mockItem = { id: '123', name: 'Test' };
      mockRepository.findById.mockResolvedValue(mockItem);

      // Act
      const result = await service.getById('123');

      // Assert
      expect(result).toEqual(mockItem);
      expect(mockRepository.findById).toHaveBeenCalledWith('123');
    });

    it('should throw NotFoundError when item not found', async () => {
      // Arrange
      mockRepository.findById.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getById('999'))
        .rejects
        .toThrow('Item not found');
    });
  });
});
```

### Integration Test Template (Backend - Jest + Supertest)

```typescript
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/utils/prisma';

describe('POST /api/v1/items', () => {
  let authToken: string;

  beforeAll(async () => {
    // Set up test user and get auth token
    const user = await prisma.user.create({
      data: { email: 'test@example.com', name: 'Test User' },
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'test@example.com', password: 'test123' });

    authToken = loginRes.body.token;
  });

  afterAll(async () => {
    // Clean up test data
    await prisma.user.deleteMany({ where: { email: 'test@example.com' } });
  });

  it('should create new item with valid data', async () => {
    const res = await request(app)
      .post('/api/v1/items')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: 'Test Item', quantity: 10 });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.name).toBe('Test Item');
  });

  it('should return 400 for invalid data', async () => {
    const res = await request(app)
      .post('/api/v1/items')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ name: '' }); // Invalid - empty name

    expect(res.status).toBe(400);
    expect(res.body.error).toHaveProperty('code', 'VALIDATION_ERROR');
  });
});
```

### Component Test Template (Frontend - Vitest + React Testing Library)

```typescript
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MyComponent } from '@/components/MyComponent';

// Create test query client
const createTestQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: { retry: false },
    mutations: { retry: false },
  },
});

describe('MyComponent', () => {
  it('should render with initial data', () => {
    const queryClient = createTestQueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <MyComponent initialValue="test" />
      </QueryClientProvider>
    );

    expect(screen.getByText('test')).toBeInTheDocument();
  });

  it('should handle button click', async () => {
    const queryClient = createTestQueryClient();
    const onClickMock = vi.fn();

    render(
      <QueryClientProvider client={queryClient}>
        <MyComponent onClick={onClickMock} />
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /submit/i }));

    await waitFor(() => {
      expect(onClickMock).toHaveBeenCalledTimes(1);
    });
  });
});
```

### MSW Mock Template (Frontend - HTTP Mocking)

```typescript
// apps/web/tests/utils/msw/handlers.ts
import { http, HttpResponse } from 'msw';

export const handlers = [
  // GET request mock
  http.get('/api/v1/items', () => {
    return HttpResponse.json([
      { id: '1', name: 'Item 1' },
      { id: '2', name: 'Item 2' },
    ]);
  }),

  // POST request mock
  http.post('/api/v1/items', async ({ request }) => {
    const body = await request.json();
    return HttpResponse.json(
      { id: '3', ...body },
      { status: 201 }
    );
  }),

  // Error response mock
  http.get('/api/v1/items/:id', ({ params }) => {
    if (params.id === '999') {
      return HttpResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Item not found' } },
        { status: 404 }
      );
    }
    return HttpResponse.json({ id: params.id, name: 'Test Item' });
  }),
];
```

## Running Tests

### IMPORTANT: Full Test Suite Execution

**For a complete, clean test run (recommended before PRs):**

```bash
# 1. Tear down all containers and volumes
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose down -v

# 2. Rebuild containers from scratch
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d --build

# 3. Wait for containers to be healthy (check with docker ps)

# 4. Run database seeds
docker exec -w /app/apps/api strap-tracker-api npm run db:seed

# 5. Run tests
npm run test:all
```

**Why this is necessary:**
- Ensures clean database state
- Prevents test pollution from previous runs
- Verifies migrations work correctly from scratch
- Matches CI/CD environment behavior

### Command Reference

```bash
# Run all tests (both API and Web)
npm run test:all

# Run API tests only
npm run test:api

# Run Web tests only
npm run test:web

# Run specific test file (API)
docker exec -w /app/apps/api strap-tracker-api npm test -- path/to/test.test.ts

# Run specific test file (Web)
docker exec -w /app/apps/web strap-tracker-web npm test -- path/to/test.test.tsx

# Run tests with coverage
docker exec -w /app/apps/api strap-tracker-api npm test -- --coverage
docker exec -w /app/apps/web strap-tracker-web npm test -- --run --coverage

# Run tests in watch mode (for development)
docker exec -w /app/apps/api strap-tracker-api npm test -- --watch
docker exec -w /app/apps/web strap-tracker-web npm test

# Run regression tests
npm run test:regression              # All stories
npm run test:regression:2.2          # Story 2.2 only
npm run test:regression:2.5          # Story 2.5 only
npm run test:regression:3.4          # Story 3.4 only
npm run test:regression:3.5          # Story 3.5 only
```

### Running Tests in CI/CD

Tests run automatically on:
- Every pull request
- Every push to main/develop
- Manual workflow triggers

See `.github/workflows/test.yml` for full configuration.

## Common Patterns

### Mocking Prisma

```typescript
// Create typed mock
const mockPrisma = {
  user: {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
} as any as PrismaClient;

// Use in tests
mockPrisma.user.findUnique.mockResolvedValue({
  id: '123',
  email: 'test@example.com',
});
```

### Mocking Redis

```typescript
const mockRedis = {
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
} as any;

mockRedis.get.mockResolvedValue('cached-value');
```

### Testing Async Operations

```typescript
// Use async/await
it('should handle async operation', async () => {
  const result = await service.asyncMethod();
  expect(result).toBe('expected');
});

// Use waitFor for UI updates
await waitFor(() => {
  expect(screen.getByText('Loaded')).toBeInTheDocument();
});
```

### Testing Error Cases

```typescript
// Test thrown errors
await expect(service.methodThatThrows())
  .rejects
  .toThrow('Expected error message');

// Test error responses
const res = await request(app).get('/api/v1/invalid');
expect(res.status).toBe(404);
expect(res.body.error.code).toBe('NOT_FOUND');
```

### Testing React Query Hooks

```typescript
// Use MSW for HTTP mocking
import { server } from '../utils/msw/server';
import { http, HttpResponse } from 'msw';

it('should fetch data successfully', async () => {
  server.use(
    http.get('/api/v1/data', () => {
      return HttpResponse.json({ data: 'test' });
    })
  );

  render(<MyComponentWithQuery />);

  await waitFor(() => {
    expect(screen.getByText('test')).toBeInTheDocument();
  });
});
```

## Troubleshooting

See [Test Maintenance Runbook](./test-maintenance-runbook.md) for detailed troubleshooting guide.

### Quick Fixes

**Tests not finding modules:**
```bash
# Regenerate Prisma client
docker exec -w /app/apps/api strap-tracker-api npx prisma generate --schema=src/prisma/schema.prisma
```

**Tests timing out:**
- Increase timeout in test file: `jest.setTimeout(30000)`
- Check Docker container health: `docker ps`
- Check database connection in tests

**Coverage failing:**
- Check threshold configuration in jest.config.js / vite.config.ts
- Run tests with coverage to see actual numbers
- Fix coverage gaps before pushing

## Best Practices

### DO

✅ Write tests BEFORE pushing code
✅ Run full test suite before creating PR
✅ Mock external dependencies (DB, Redis, APIs)
✅ Test error cases, not just happy paths
✅ Use descriptive test names (it('should...'))
✅ Follow AAA pattern (Arrange, Act, Assert)
✅ Clean up test data in afterEach/afterAll
✅ Run tests in Docker containers
✅ Keep tests fast (< 100ms for unit tests)
✅ Maintain 70%+ coverage

### DON'T

❌ Skip tests ("it.skip") without documentation
❌ Commit failing tests
❌ Test implementation details
❌ Use setTimeout in tests (use waitFor instead)
❌ Share state between tests
❌ Mock everything (integration tests need real dependencies)
❌ Write tests that depend on execution order
❌ Run tests locally outside Docker
❌ Ignore flaky tests
❌ Push code below coverage thresholds

## Test Naming Conventions

```typescript
// Good test names
it('should return user when ID exists')
it('should throw NotFoundError when user does not exist')
it('should validate email format')
it('should render loading state while fetching')

// Bad test names
it('works')
it('test 1')
it('handles error')
```

## Related Documents

- [Test Maintenance Runbook](./test-maintenance-runbook.md)
- [Test Coverage Report](./test-coverage-report.md)
- [Definition of Done](./definition-of-done.md)
- [Docker Workflow](./docker-workflow.md)

---

**Last Updated**: Story 3.6
**Next Review**: Quarterly or when major testing changes occur
