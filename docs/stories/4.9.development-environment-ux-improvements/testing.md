# Testing

## Test Strategy

This story focuses on developer experience improvements that must not compromise production security. Testing must verify:

1. Development mode persistence works correctly
2. Production mode remains unchanged and secure
3. Environment detection is reliable

## Unit Tests

### Auth Store Tests (`apps/web/tests/unit/stores/authStore.test.ts`)

```typescript
describe('authStore - Development Persistence', () => {
  it('should apply persist middleware in development mode', () => {
    // Mock import.meta.env.DEV = true
    // Verify persist middleware is active
  });

  it('should NOT apply persist middleware in production mode', () => {
    // Mock import.meta.env.DEV = false
    // Verify no persistence
  });

  it('should use sessionStorage in development', () => {
    // Verify storage type is sessionStorage
  });

  it('should handle store migration on version changes', () => {
    // Test migration logic
  });
});
```

### DevBadge Component Tests

```typescript
describe('DevBadge', () => {
  it('should render in development mode', () => {
    // Mock import.meta.env.DEV = true
    // Verify badge renders
  });

  it('should NOT render in production mode', () => {
    // Mock import.meta.env.DEV = false
    // Verify badge does not render
  });
});
```

## Integration Tests

### Development Workflow Test

```typescript
describe('Hot Refresh Auth Persistence', () => {
  it('should preserve auth state after simulated hot refresh', () => {
    // 1. Login user
    // 2. Store auth state
    // 3. Simulate Vite HMR by reloading store
    // 4. Verify auth state restored from sessionStorage
  });

  it('should clear auth on logout', () => {
    // 1. Login user
    // 2. Logout
    // 3. Verify sessionStorage cleared
  });
});
```

### Production Build Verification

```typescript
describe('Production Build Security', () => {
  it('should not include persist middleware in production bundle', () => {
    // Build production bundle
    // Analyze bundle - verify persist code tree-shaken
  });

  it('should use memory-only storage in production', () => {
    // Mock production environment
    // Verify no sessionStorage usage
  });
});
```

## Manual Test Plan

### Development Workflow Test

**Objective**: Verify hot refresh preserves auth state

**Steps**:
1. Start dev environment: `docker-compose -f docker/dev/docker-compose.yml up`
2. Navigate to `http://localhost:5173`
3. Login with test credentials
4. Open browser DevTools → Application → Session Storage
5. Verify `auth-dev-storage` entry exists
6. Make a small frontend code change (e.g., change button text)
7. Save file and observe hot refresh
8. ✅ **Expected**: Still logged in, no re-authentication required
9. Close browser tab
10. Reopen `http://localhost:5173`
11. ✅ **Expected**: Logged out (sessionStorage cleared)

### Production Security Test

**Objective**: Verify production build has no persistence

**Steps**:
1. Build production bundle: `npm run build --workspace=apps/web`
2. Serve production build: `npm run preview --workspace=apps/web`
3. Login to production build
4. Open browser DevTools → Application → Session Storage
5. ✅ **Expected**: No `auth-dev-storage` entry
6. Refresh page
7. ✅ **Expected**: Logged out (memory-only storage)

### Environment Indicator Test

**Objective**: Verify DEV badge appears correctly

**Steps**:
1. Start dev environment
2. Login
3. ✅ **Expected**: DEV MODE badge visible in UI
4. Build and serve production
5. ✅ **Expected**: No DEV MODE badge in production

---

## Test Coverage Goals

- Unit tests: 100% coverage for new code
- Integration tests: Cover both dev and prod scenarios
- Manual tests: Document expected behavior for future verification

---
