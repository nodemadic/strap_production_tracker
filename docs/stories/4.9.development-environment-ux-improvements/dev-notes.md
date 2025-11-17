# Dev Notes

## Problem Statement

The current auth implementation stores tokens in memory only (per security requirements). While excellent for production security, this causes significant friction during development:

- Every Vite hot refresh clears the Zustand store
- Developer must re-login after every code change
- Impedes rapid UI iteration and testing

## Solution Approach

Implement environment-aware auth persistence:

1. **Development Mode**: Use Zustand persist middleware with sessionStorage
2. **Production Mode**: Maintain current memory-only implementation
3. **Clear Separation**: Environment detection via `import.meta.env.DEV`

## Technical Details

### Current Auth Store Location
`apps/web/src/stores/authStore.ts:17` - Explicitly documents memory-only storage

### Zustand Persist Middleware
```typescript
import { persist } from 'zustand/middleware';

export const useAuthStore = create<AuthState>()(
  import.meta.env.DEV
    ? persist(
        (set) => ({
          // store implementation
        }),
        {
          name: 'auth-dev-storage',
          storage: createJSONStorage(() => sessionStorage),
        }
      )
    : (set) => ({
        // store implementation (no persistence)
      })
);
```

### Why sessionStorage?
- Cleared when browser tab closes (reasonable security)
- Survives hot refresh (solves our problem)
- Less risky than localStorage (persists across sessions)

## Authorization and Access Control

No authorization changes required - this is purely a development experience enhancement.

## Data Models

No data model changes required.

## API Specifications

No API changes required.

## File Locations

### Files to Modify:
- `apps/web/src/stores/authStore.ts` - Add persist middleware
- `apps/web/src/components/common/DevBadge.tsx` - New component
- `apps/web/src/routes/layouts/MainLayout.tsx` - Add DevBadge
- `README.md` - Update development workflow docs

### Test Files:
- `apps/web/tests/unit/stores/authStore.test.ts` - Update tests
- `apps/web/tests/integration/DevWorkflow.test.tsx` - New integration tests

## Testing Requirements

### Unit Tests:
- Auth store persistence configuration
- Environment detection logic
- DevBadge rendering conditions

### Integration Tests:
- Hot refresh workflow with auth preservation
- Production build verification (no persistence)
- sessionStorage lifecycle (login/logout/close)

### Manual Testing:
- End-to-end developer workflow in Docker
- Production build smoke test

## Technical Constraints

1. **Security**: Production must never persist tokens to storage
2. **Environment Detection**: Must be reliable across Docker and local setups
3. **Backward Compatibility**: Should not break existing dev workflows
4. **Bundle Size**: Persist middleware should tree-shake out in production

## Previous Story Insights

From Story 1.1 (Docker Dev Environment):
- AC #3 specified hot-reload should work
- Vite HMR is properly configured
- Docker volume mounts are correct
- The infrastructure is ready; this is a state management gap

---
