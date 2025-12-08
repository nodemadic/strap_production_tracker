# Story 6.7 Tasks: Unit Test Suite Enhancement

## Task Checklist

### Phase 1: Test Worktree Infrastructure (AC 1-3)

- [ ] **Task 1.1: Create docker-compose.test-worktree.yml**
  - [ ] Copy from `docker/dev/docker-compose.yml`
  - [ ] Change container names (`strap-test-api`, `strap-test-web`)
  - [ ] Change API port mapping: `3100:3000`
  - [ ] Change WebSocket port mapping: `3101:3001`
  - [ ] Change Web port mapping: `5273:5173`
  - [ ] Change network name to `strap-test-network`

- [ ] **Task 1.2: Configure test worktree database**
  - [ ] Set `DATABASE_URL=file:./data/test-strap-db.sqlite`
  - [ ] Add `.gitignore` entry for test database file

- [ ] **Task 1.3: Create worktree setup script**
  - [ ] Create `scripts/setup-test-worktree.sh`
  - [ ] Script creates git worktree
  - [ ] Script copies `.env` files with port overrides

- [ ] **Task 1.4: Add package.json scripts**
  - [ ] `test:worktree:up` - Start containers
  - [ ] `test:worktree:down` - Stop containers

---

### Phase 2: AI-Optimized Test Configuration (AC 4-5)

- [ ] **Task 2.1: Configure Jest for AI-friendly output**
  - [ ] Set `verbose: false`
  - [ ] Set `maxWorkers: '50%'`
  - [ ] Set `testTimeout: 5000`
  - [ ] Configure CI mode to disable animations

- [ ] **Task 2.2: Configure Vitest for AI-friendly output**
  - [ ] Set reporters to `['basic']`
  - [ ] Enable thread pool
  - [ ] Set `testTimeout: 5000`
  - [ ] Enable test isolation

- [ ] **Task 2.3: Add optimized test scripts**
  - [ ] `test:unit` - All unit tests, minimal output
  - [ ] `test:unit:api` - API only
  - [ ] `test:unit:web` - Web only
  - [ ] `test:unit:verbose` - Debug mode

---

### Phase 3: API Gap Coverage - Helper Tests (AC 6)

- [ ] **Task 3.1: Strap helper tests**
  - [ ] `strap-validation.helper.test.ts`
  - [ ] `strap-formatting.helper.test.ts`
  - [ ] `strap-inventory.helper.test.ts`
  - [ ] `strap-history.helper.test.ts`

---

### Phase 4: API Gap Coverage - Service Tests (AC 7)

- [ ] **Task 4.1: Missing strap service tests**
  - [ ] `strap-creation.service.test.ts`
  - [ ] `strap-step.service.test.ts`
  - [ ] `strap-scrap.service.test.ts`
  - [ ] `strap-completion.service.test.ts`
  - [ ] `strap-pcb.service.test.ts`

---

### Phase 5: API Gap Coverage - Workflow Validation Tests (AC 8)

- [ ] **Task 5.1: Workflow validation subdirectory tests**
  - [ ] `dry-run-execution.service.test.ts`
  - [ ] `consumption-preview.service.test.ts`
  - [ ] `formula-evaluation.service.test.ts`

---

### Phase 6: API Gap Coverage - Controller Tests (AC 9)

- [ ] **Task 6.1: Additional controller tests**
  - [ ] `workflow.controller.test.ts`
  - [ ] `component.controller.test.ts`
  - [ ] `order.controller.test.ts`
  - [ ] `pcb.controller.test.ts`
  - [ ] `inventory.controller.test.ts`

---

### Phase 7: Web Gap Coverage (AC 10-12)

- [ ] **Task 7.1: Optimistic update tests for kanbanStore**
  - [ ] Test optimistic move applies immediately
  - [ ] Test confirmation clears pending state
  - [ ] Test rollback on error

- [ ] **Task 7.2: useWebSocket hook tests**
  - [ ] `useWebSocket.test.ts`
  - [ ] Test connection, reconnection, messages, errors

- [ ] **Task 7.3: WebSocket provider tests**
  - [ ] `local-ws-provider.test.ts`
  - [ ] `ws-provider-factory.test.ts`

---

### Phase 8: Quality Verification (AC 13-15)

- [ ] **Task 8.1: Verify all tests pass**
  - [ ] Run `npm run test:unit`
  - [ ] Fix any failures

- [ ] **Task 8.2: Verify coverage thresholds**
  - [ ] Run coverage report
  - [ ] Ensure ≥70%

- [ ] **Task 8.3: Verify performance**
  - [ ] Measure execution time
  - [ ] Optimize if >30 seconds

---

### Phase 9: Merge and Cleanup

- [ ] **Task 9.1: Merge to main**
  - [ ] Create PR
  - [ ] CI passes
  - [ ] Merge

- [ ] **Task 9.2: Remove test worktree**
  - [ ] Stop containers
  - [ ] `git worktree remove ../strap-test-worktree`
  - [ ] Remove test database file

- [ ] **Task 9.3: Verify main worktree**
  - [ ] Run tests on main
  - [ ] All pass on standard ports

---

## Summary

| Phase | New Tests | Description |
|-------|-----------|-------------|
| 1 | 0 | Infrastructure setup |
| 2 | 0 | Configuration only |
| 3 | 4 | Helper tests |
| 4 | 5 | Strap service tests |
| 5 | 3 | Workflow validation tests |
| 6 | 5 | Controller tests |
| 7 | 5 | Web gap coverage |
| 8 | 0 | Verification |
| 9 | 0 | Cleanup |
| **Total** | **~22** | New test files |

## What Already Exists (from Story 6.6)

- 43 API unit tests
- 16 Web unit tests
- CQRS adapter tests (LocalWriteQueue, LocalReader, LocalWriter)
- WebSocket adapter tests
- SQLite-compatible test infrastructure
- 20 service test files
- 3 repository tests
- 2 controller tests
- Store tests (auth, workflow)
- Hook tests (useKanbanWebSocket)
