# Test Maintenance Runbook

## Overview

This runbook provides step-by-step instructions for debugging and fixing common test failures. Follow these procedures when tests fail locally or in CI/CD.

## Table of Contents

1. [Quick Diagnostic Checklist](#quick-diagnostic-checklist)
2. [Common Test Failures](#common-test-failures)
3. [Docker-Specific Issues](#docker-specific-issues)
4. [Database & Prisma Issues](#database--prisma-issues)
5. [Frontend Test Issues](#frontend-test-issues)
6. [CI/CD Pipeline Failures](#cicd-pipeline-failures)
7. [Emergency Procedures](#emergency-procedures)

## Quick Diagnostic Checklist

Before diving into specific issues, run through this checklist:

```bash
# 1. Check Docker containers are running
docker ps

# 2. Check container health
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose ps

# 3. Try running a simple test
docker exec -w /app/apps/api strap-tracker-api npm test -- --version

# 4. Check recent logs
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose logs --tail=50 api
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose logs --tail=50 web

# 5. Verify test scripts exist
docker exec strap-tracker-api cat /app/apps/api/package.json | grep '"test"'
```

## Common Test Failures

### 1. "Cannot find module '@prisma/client'"

**Symptoms:**
- Tests fail with module not found error
- Error mentions `@prisma/client` or Prisma-related imports

**Root Cause:**
Prisma client not generated in Docker container

**Solution:**
```bash
# Regenerate Prisma client
docker exec -w /app/apps/api strap-tracker-api npx prisma generate --schema=src/prisma/schema.prisma

# Verify generation
docker exec strap-tracker-api ls -la /app/node_modules/.prisma/client

# If still failing, rebuild container
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d --build api
```

### 2. Database Connection Errors

**Symptoms:**
- "Connection refused" or "ECONNREFUSED"
- "Can't reach database server"
- Tests timeout when accessing database

**Root Cause:**
PostgreSQL container not ready or misconfigured

**Solution:**
```bash
# Check database container status
docker ps | grep strap-tracker-db

# Check database logs
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose logs db

# Test database connection
docker exec strap-tracker-db psql -U postgres -d strap_tracker -c "SELECT 1;"

# Restart database if needed
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose restart db

# Wait for health check
docker ps | grep strap-tracker-db  # Look for "(healthy)" status
```

### 3. Redis Connection Errors

**Symptoms:**
- "Redis connection timeout"
- "ECONNREFUSED" on port 6379

**Root Cause:**
Redis container not running or network issue

**Solution:**
```bash
# Check Redis container
docker ps | grep strap-tracker-redis

# Test Redis connection
docker exec strap-tracker-redis redis-cli ping  # Should return "PONG"

# Restart Redis
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose restart redis

# Check Redis logs
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose logs redis
```

### 4. Test Timeout Errors

**Symptoms:**
- "Test exceeded timeout of 5000ms"
- "Async callback was not invoked within the 30000ms timeout"

**Root Cause:**
Slow async operations, database queries, or infinite loops

**Solution:**
```typescript
// Increase timeout for specific test
it('should handle slow operation', async () => {
  jest.setTimeout(60000); // 60 seconds
  await slowOperation();
}, 60000);  // Also set timeout here for Vitest

// Or increase globally in setup.ts
jest.setTimeout(30000);
```

```bash
# Check if containers are responsive
docker exec strap-tracker-api echo "Container is alive"

# Check database query performance
docker exec strap-tracker-db psql -U postgres -d strap_tracker -c "SELECT pg_stat_statements_reset();"
```

### 5. "Module not found" Errors (TypeScript/Path Aliases)

**Symptoms:**
- Cannot find module '@/...' or '@shared/...'
- Import errors in tests

**Root Cause:**
Path alias configuration not matching between tsconfig and Jest/Vitest

**Solution:**
```bash
# Verify tsconfig paths
docker exec strap-tracker-api cat /app/apps/api/tsconfig.json

# Check Jest moduleNameMapper
docker exec strap-tracker-api cat /app/apps/api/jest.config.js

# If paths don't match, update jest.config.js:
# moduleNameMapper: {
#   '^@/(.*)$': '<rootDir>/src/$1',
#   '^@shared/(.*)$': '<rootDir>/../../packages/shared/$1',
# }
```

### 6. Flaky Tests (Intermittent Failures)

**Symptoms:**
- Tests pass locally but fail in CI
- Tests fail randomly without code changes
- "Expected X but received Y" with timing-sensitive values

**Root Causes & Solutions:**

**A. Race Conditions:**
```typescript
// ❌ Bad - Race condition
it('should update state', () => {
  component.onClick();
  expect(component.state).toBe('updated');  // May not be updated yet
});

// ✅ Good - Wait for async operation
it('should update state', async () => {
  component.onClick();
  await waitFor(() => {
    expect(component.state).toBe('updated');
  });
});
```

**B. Shared State Between Tests:**
```typescript
// ❌ Bad - Shared state
let user = { id: '1', name: 'Test' };

it('test 1', () => {
  user.name = 'Modified';  // Affects other tests!
});

// ✅ Good - Clean state
beforeEach(() => {
  user = { id: '1', name: 'Test' };  // Fresh state each test
});
```

**C. Time-Dependent Tests:**
```typescript
// ❌ Bad - Depends on current time
it('should be in the future', () => {
  expect(date.getTime()).toBeGreaterThan(Date.now());
});

// ✅ Good - Mock time
it('should be in the future', () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2025-01-01'));
  expect(date.getTime()).toBeGreaterThan(Date.now());
  jest.useRealTimers();
});
```

### 7. Coverage Threshold Failures

**Symptoms:**
- "Coverage for X (Y%) does not meet global threshold (70%)"
- Build passes tests but fails on coverage

**Solution:**
```bash
# Run tests with coverage to see gaps
docker exec -w /app/apps/api strap-tracker-api npm test -- --coverage

# View HTML report for detailed coverage
open apps/api/coverage/lcov-report/index.html

# Identify uncovered lines and add tests
# Then re-run coverage check
```

## Docker-Specific Issues

### Container Not Running

```bash
# Check what's running
docker ps -a

# Start stopped containers
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d

# View startup errors
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose logs api
```

### Container Crashes on Startup

```bash
# View crash logs
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose logs --tail=100 api

# Common issues:
# 1. Missing environment variables → Check apps/api/.env
# 2. Port conflicts → Check if ports 3000, 5432, 6379 in use
# 3. Dependency installation failed → Rebuild with --build
```

### Out of Date Dependencies in Container

```bash
# Rebuild container with latest dependencies
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose down
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d --build api
```

### Permission Issues

```bash
# If you see EACCES or permission denied
docker exec strap-tracker-api ls -la /app/apps/api

# Fix ownership if needed (run from host)
docker exec strap-tracker-api chown -R node:node /app
```

## Database & Prisma Issues

### Migrations Out of Sync

```bash
# Check migration status
docker exec strap-tracker-api npx prisma migrate status --schema=src/prisma/schema.prisma

# Apply pending migrations
docker exec strap-tracker-api npx prisma migrate dev --schema=src/prisma/schema.prisma

# Reset database (WARNING: Deletes all data)
docker exec strap-tracker-api npx prisma migrate reset --schema=src/prisma/schema.prisma --force
```

### Prisma Client Out of Sync with Schema

```bash
# Regenerate client
docker exec strap-tracker-api npx prisma generate --schema=src/prisma/schema.prisma

# If that fails, rebuild container
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d --build api
```

### Test Database Pollution

**Symptoms:**
- Tests fail due to existing data
- Unique constraint violations
- Unexpected test results

**Solution:**
```typescript
// Add proper cleanup in tests
afterEach(async () => {
  await prisma.user.deleteMany();
  await prisma.item.deleteMany();
  // etc...
});

// Or use transactions that rollback
beforeEach(async () => {
  await prisma.$executeRaw`BEGIN`;
});

afterEach(async () => {
  await prisma.$executeRaw`ROLLBACK`;
});
```

## Frontend Test Issues

### React Testing Library Errors

**"Unable to find element":**
```typescript
// ❌ Bad - Element might not be rendered yet
expect(screen.getByText('Loaded')).toBeInTheDocument();

// ✅ Good - Wait for element
await waitFor(() => {
  expect(screen.getByText('Loaded')).toBeInTheDocument();
});

// Or use findBy (automatically waits)
expect(await screen.findByText('Loaded')).toBeInTheDocument();
```

**"Not wrapped in act(...)":**
```typescript
// Ensure state updates wrapped in act()
await act(async () => {
  fireEvent.click(button);
});

// Or use waitFor
await waitFor(() => {
  expect(screen.getByText('Updated')).toBeInTheDocument();
});
```

### MSW Mock Not Working

**Symptoms:**
- Tests show "Failed to load" or similar errors
- React Query hooks not receiving mocked data

**Solution:**
```typescript
// 1. Ensure MSW server is started in setup.ts
import { server } from './utils/msw/server';

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// 2. Check handler URL matches exactly
http.get('/api/v1/items', ...)  // Must match API call exactly

// 3. Verify MSW is intercepting
server.use(
  http.get('/api/v1/items', ({ request }) => {
    console.log('MSW intercepted:', request.url);
    return HttpResponse.json([...]);
  })
);
```

### Vitest Coverage Issues

```bash
# Install coverage provider if missing
# (Already added in package.json - @vitest/coverage-v8)

# Rebuild web container if just added
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d --build web

# Run with coverage
docker exec -w /app/apps/web strap-tracker-web npm test -- --run --coverage
```

## CI/CD Pipeline Failures

### Pipeline Failing but Tests Pass Locally

**Check:**
1. Are you running tests in Docker locally? (`npm run test:api`, not local npm test)
2. Is your branch up to date with main?
3. Are environment variables set correctly in GitHub Secrets?

```bash
# Run tests exactly as CI does
npm run test:all

# Check if coverage meets thresholds
docker exec -w /app/apps/api strap-tracker-api npm test -- --coverage
docker exec -w /app/apps/web strap-tracker-web npm test -- --run --coverage
```

### GitHub Actions Timeout

```yaml
# Increase timeout in .github/workflows/test.yml
jobs:
  test-api:
    timeout-minutes: 20  # Increase from 15 if needed
```

### Coverage Upload Failing

```bash
# Check if coverage directory exists
docker exec strap-tracker-api ls -la /app/apps/api/coverage

# Ensure coverage reporters are configured
# Check jest.config.js or vite.config.ts
```

## Emergency Procedures

### All Tests Failing - Nuclear Option

```bash
# 1. Stop all containers
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose down

# 2. Remove volumes (WARNING: Deletes all data)
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose down -v

# 3. Rebuild everything from scratch
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d --build

# 4. Wait for containers to be healthy
docker ps  # Check for "(healthy)" status
# Note: API container may show "unhealthy" - this is expected if /health endpoint returns 404
# As long as the API is running (check logs), tests can proceed

# 5. **CRITICAL: Run database seeds**
docker exec -w /app/apps/api strap-tracker-api npm run db:seed
# This populates the database with required test data

# 6. Run tests
npm run test:all
```

### IMPORTANT: Clean Test Run Procedure

**Always use this procedure before creating a PR or when you need a clean test environment:**

This ensures your tests run in the same clean environment as CI/CD:

```bash
# Complete clean rebuild (one-liner)
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose down -v && \
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d --build && \
sleep 30 && \
docker exec -w /app/apps/api strap-tracker-api npm run db:seed && \
npm run test:all
```

**What this does:**
1. Removes all containers and volumes (clean slate)
2. Rebuilds containers with latest code
3. Waits for containers to start
4. Seeds the database with test data
5. Runs the full test suite

**When to use this:**
- Before creating or updating a PR
- After pulling changes from main
- When tests are behaving inconsistently
- After modifying database schema or migrations
- Daily, as a best practice during active development

### Pre-Commit Hook Blocking Commits

```bash
# If hook is incorrectly blocking valid code:

# Option 1: Fix the failing tests (PREFERRED)
npm run test:all

# Option 2: Temporarily bypass hook (USE WITH CAUTION)
git commit --no-verify -m "Your message"

# Option 3: Disable hook temporarily
chmod -x .git/hooks/pre-commit

# Remember to re-enable:
chmod +x .git/hooks/pre-commit
```

### CI/CD Blocking Merge

1. **Check CI logs** in GitHub Actions tab
2. **Reproduce failure locally**: `npm run test:all`
3. **Fix the issue** (don't bypass CI)
4. **Push fix** - CI will re-run automatically

**DO NOT merge with failing CI unless approved by team lead**

## Useful Debug Commands

```bash
# Check test file syntax
docker exec strap-tracker-api npx tsc --noEmit

# Run single test with verbose output
docker exec -w /app/apps/api strap-tracker-api npm test -- path/to/test.ts --verbose

# Check environment variables
docker exec strap-tracker-api env | grep DATABASE_URL

# Interactive shell in container
docker exec -it strap-tracker-api sh

# Copy files from container to host (for inspection)
docker cp strap-tracker-api:/app/apps/api/coverage/. ./local-coverage/

# Check Docker disk usage
docker system df

# Clean up unused Docker resources
docker system prune -a  # WARNING: Removes all unused containers/images
```

## Getting Help

If you've tried everything and tests still fail:

1. **Check recent commits** - Did someone break the tests?
2. **Ask in Slack/Teams** - Someone may have seen this before
3. **Create GitHub Issue** - Document the problem
4. **Review Story 3.6 docs** - This technical debt story fixed many issues

## Lessons Learned (Story 3.6)

Key fixes from Story 3.6 technical debt work:

1. **MSW for React Query**: Use MSW instead of vi.mock() for React Query/TanStack Query tests
2. **Prisma Mock Typing**: Hoist mock functions with explicit `jest.Mock` typing to avoid TypeScript errors
3. **MUI TextField Testing**: Use `fireEvent.change()` instead of `userEvent.clear()` + `userEvent.type()`
4. **AppError Details**: Extended AppError to accept optional 4th parameter for validation error details
5. **Docker-First**: ALL test commands must run inside Docker containers, never locally

## Related Documents

- [Testing Documentation](./testing-documentation.md)
- [Test Coverage Report](./test-coverage-report.md)
- [Docker Workflow](./docker-workflow.md)
- [Definition of Done](./definition-of-done.md)

---

**Last Updated**: Story 3.6
**Maintainer**: Development Team
