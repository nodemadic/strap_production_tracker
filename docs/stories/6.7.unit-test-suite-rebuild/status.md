# Story 6.7 Status: Unit Test Suite Enhancement

## Current Status: Draft

## Progress Summary

| Phase | Status | Tasks | Completed |
|-------|--------|-------|-----------|
| Phase 1: Test Worktree Infrastructure | Not Started | 4 | 0 |
| Phase 2: AI-Optimized Configuration | Not Started | 3 | 0 |
| Phase 3: Helper Tests | Not Started | 1 | 0 |
| Phase 4: Strap Service Tests | Not Started | 1 | 0 |
| Phase 5: Workflow Validation Tests | Not Started | 1 | 0 |
| Phase 6: Controller Tests | Not Started | 1 | 0 |
| Phase 7: Web Gap Coverage | Not Started | 3 | 0 |
| Phase 8: Quality Verification | Not Started | 3 | 0 |
| Phase 9: Merge and Cleanup | Not Started | 3 | 0 |
| **Total** | | **20** | **0** |

## Acceptance Criteria Status

### Already Complete from Story 6.6 (Reference)
- ✅ CQRS adapter tests (LocalWriteQueue, LocalReader, LocalWriter)
- ✅ WebSocket adapter tests (LocalWSAdapter, LocalConnectionStore)
- ✅ SQLite-compatible test infrastructure
- ✅ 20 service test files
- ✅ 43 API unit tests total
- ✅ 16 Web unit tests total

### Test Worktree Infrastructure (AC 1-3)
- [ ] AC 1: Separate Docker Compose file for test worktree
- [ ] AC 2: Isolated ports (3100, 5273, 3101)
- [ ] AC 3: Separate SQLite database

### AI-Optimized Output (AC 4-5)
- [ ] AC 4: Minimal verbosity, structured failures, no animations
- [ ] AC 5: Parallel execution enabled

### API Gap Coverage (AC 6-9)
- [ ] AC 6: Helper tests (4 files)
- [ ] AC 7: Strap service tests (5 files)
- [ ] AC 8: Workflow validation tests (3 files)
- [ ] AC 9: Controller tests (5 files)

### Web Gap Coverage (AC 10-12)
- [ ] AC 10: Optimistic update tests for kanbanStore
- [ ] AC 11: useWebSocket hook tests
- [ ] AC 12: WebSocket provider tests

### Quality Gates (AC 13-15)
- [ ] AC 13: All unit tests pass
- [ ] AC 14: Code coverage ≥70%
- [ ] AC 15: Test execution <30 seconds

## Metrics

| Metric | Target | Current |
|--------|--------|---------|
| New test files to add | ~22 | 0 |
| Existing API unit tests | - | 43 |
| Existing Web unit tests | - | 16 |
| Code coverage | ≥70% | 70% (configured) |
| Execution time | <30s | TBD |

## What's Different from Original Scope

Story 6.6 delivered more than expected, significantly reducing 6.7's scope:

| Original Scope | Actual Need |
|----------------|-------------|
| Archive old tests | Not needed - tests updated in place |
| Create new directory structure | Not needed - already matches testing-strategy.md |
| Write CQRS adapter tests | Not needed - already complete |
| Write WebSocket tests | Not needed - already complete |
| Write ~82 test files | Only ~22 new files needed |

## Notes

- Story 6.6 created comprehensive CQRS and WebSocket test coverage
- Focus is now on gap coverage and AI optimization
- Test worktree infrastructure still needed for parallel development

## Last Updated

2025-12-07
