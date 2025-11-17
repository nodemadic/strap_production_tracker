# Testing

## Testing Standards [Source: architecture/testing-strategy.md]

**Frontend Testing Framework:** Vitest v1.2+ (Jest-compatible, ESM-native)
**Testing Library:** React Testing Library
**Test Organization:** `apps/web/tests/`

## Test File Locations

**Unit Tests:**
- Primary: `apps/web/tests/unit/pages/Workflows/WorkflowsPage.test.tsx`
- Mock workflowService using `vi.mock()`
- Test React Query integration with mocked service

**Integration Tests (Optional):**
- Location: `apps/web/tests/integration/workflow-loading.test.ts`
- Test actual API integration if needed

## Unit Test Coverage Requirements

**WorkflowsPage Component Tests:**

1. **Loading State Test:**
   ```typescript
   test('displays loading spinner while fetching workflows', () => {
     // Mock workflowService.getWorkflows with delayed promise
     // Render WorkflowsPage
     // Assert loading spinner is visible
   });
   ```

2. **Success State Test:**
   ```typescript
   test('displays workflows after successful fetch', async () => {
     // Mock workflowService.getWorkflows to return test workflows
     // Render WorkflowsPage
     // Wait for workflows to appear
     // Assert workflow cards are rendered
   });
   ```

3. **Error State Test:**
   ```typescript
   test('displays error message on fetch failure', async () => {
     // Mock workflowService.getWorkflows to reject
     // Render WorkflowsPage
     // Wait for error message
     // Assert error message is displayed
   });
   ```

4. **Empty State Test:**
   ```typescript
   test('displays empty state when no workflows exist', async () => {
     // Mock workflowService.getWorkflows to return empty array
     // Render WorkflowsPage
     // Assert empty state message is shown
   });
   ```

5. **Navigation Test:**
   ```typescript
   test('navigates to workflow edit on card click', async () => {
     // Mock workflowService and navigation
     // Render WorkflowsPage with workflows
     // Click on workflow card
     // Assert navigation was called
   });
   ```

## Manual Testing Checklist

### Pre-Test Setup:
- [ ] Start Docker development environment: `COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up`
- [ ] Verify API is running and accessible
- [ ] Verify VITE_API_URL is correctly configured
- [ ] Clear browser cache and localStorage
- [ ] Login with test user credentials

### Test Scenarios:

**Scenario 1: Workflow Loading on /workflows Route**
- [ ] Navigate to http://localhost:5173/workflows (or configured dev port)
- [ ] Verify loading spinner appears briefly
- [ ] Verify workflows load and display correctly
- [ ] Verify workflow cards show: UID, name, steps, status
- [ ] Verify no console errors

**Scenario 2: Workflow Loading on /production Route**
- [ ] Navigate to http://localhost:5173/production
- [ ] Verify loading spinner appears briefly
- [ ] Verify workflows load and display correctly
- [ ] Verify same workflow data as /workflows route
- [ ] Verify no console errors

**Scenario 3: Workflow Card Interaction**
- [ ] Click on a workflow card
- [ ] Verify navigation to workflow edit/kanban view
- [ ] Verify workflow ID is passed correctly
- [ ] Verify no console errors

**Scenario 4: Error Handling - API Server Down**
- [ ] Stop API server: `COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose stop api`
- [ ] Navigate to /workflows route
- [ ] Verify error message displays (not blank page)
- [ ] Verify error message is user-friendly
- [ ] Restart API server

**Scenario 5: Error Handling - Invalid Token**
- [ ] Modify localStorage token to invalid value
- [ ] Navigate to /workflows route
- [ ] Verify authentication error is handled
- [ ] Verify user is redirected to login or error is displayed

**Scenario 6: Existing Functionality Regression**
- [ ] Verify filter functionality (if present) still works
- [ ] Verify workflow menus and action buttons still work
- [ ] Verify navigation between routes works
- [ ] Verify page layout and styling is unchanged

**Scenario 7: Environment Configuration**
- [ ] Verify VITE_API_URL environment variable is used
- [ ] Test with different API URL configurations
- [ ] Verify no hardcoded localhost:3000 URLs remain

### Browser Console Checks:
- [ ] No errors logged during workflow loading
- [ ] No warnings about deprecated APIs
- [ ] Network requests use correct API URL (check Network tab)
- [ ] Authorization header is present in workflow API requests

## Test Execution Commands

**Run Frontend Unit Tests:**
```bash
npm test -w @strap-tracker/web -- WorkflowsPage.test.tsx
```

**Run All Frontend Tests:**
```bash
npm test -w @strap-tracker/web
```

**Run Tests in Watch Mode:**
```bash
npm test -w @strap-tracker/web -- --watch
```

**Run Tests with Coverage:**
```bash
npm test -w @strap-tracker/web -- --coverage
```

## Success Criteria

**All Tests Must Pass:**
- [ ] Unit tests passing (if implemented)
- [ ] Manual test scenarios all passing
- [ ] No console errors
- [ ] No regression in existing functionality
- [ ] Loading states properly displayed
- [ ] Error states properly handled
- [ ] Workflows load on both /workflows and /production routes

---
