# Testing

## Test File Locations
[Source: architecture/testing-strategy.md#test-organization]
```plaintext
apps/web/tests/
├── unit/
│   ├── stores/
│   │   └── authStore.test.ts
│   └── components/
│       └── AuthGuard.test.tsx
├── integration/
│   ├── LoginPage.test.tsx
│   └── routing.test.tsx
└── setup.ts
```

## Testing Standards
[Source: architecture/testing-strategy.md#testing-pyramid]
- **Testing Framework**: Vitest 1.2+ (Jest-compatible, ESM-native)
- **Testing Library**: @testing-library/react for component testing
- **Test Pyramid**: 30% frontend unit tests, 30% integration tests
- **Coverage Target**: Focus on critical paths (auth flow, routing, role-based access)

## Testing Requirements for This Story
1. **Unit Tests**:
   - authStore: login, logout, state updates
   - AuthGuard: authentication check, role-based access
   - Role-based menu filtering logic

2. **Integration Tests**:
   - Login page: form submission, error handling, successful login
   - Routing: protected route access, redirects, navigation
   - Dashboard: health check API integration

3. **Test Patterns**:
   - Mock API responses using Vitest `vi.mock()`
   - Mock authStore state for component tests
   - Use `@testing-library/react` for user interaction testing
   - Test accessibility (screen readers, keyboard navigation)

## Vitest Configuration
Create `apps/web/tests/setup.ts`:
```typescript
import { beforeAll, afterEach, afterAll } from 'vitest';
import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom';

beforeAll(() => {
  // Setup
});

afterEach(() => {
  cleanup();
});

afterAll(() => {
  // Teardown
});
```
