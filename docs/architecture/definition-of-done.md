# Definition of Done

## Overview
This document defines the criteria that must be met before any work (story, task, or bug fix) can be considered complete and ready for production.

## Universal DoD - ALL Work Items

### Code Quality
- [ ] Code follows project coding standards (see `coding-standards.md`)
- [ ] No TypeScript compilation errors (`npx tsc --noEmit`)
- [ ] No ESLint errors or warnings
- [ ] Code has been self-reviewed before creating PR
- [ ] Code uses proper error handling patterns
- [ ] No hardcoded values (use config files)
- [ ] No commented-out code (unless with explanation)

### Testing Requirements (MANDATORY)
- [ ] **All tests pass with 0 failures**
- [ ] Unit tests written for new functionality
- [ ] Integration tests written for new API endpoints
- [ ] Regression tests executed and pass (`npm run test:regression`)
- [ ] Test coverage meets minimum thresholds (70% for all metrics)
- [ ] No unhandled promise rejections in test output
- [ ] Manual testing completed for UI changes

### Test Execution Commands
All tests must be run in Docker containers:
```bash
# RECOMMENDED: Full clean test run (before creating PR)
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose down -v && \
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d --build && \
sleep 30 && \
docker exec -w /app/apps/api strap-tracker-api npm run db:seed && \
npm run test:all

# Quick test suite (assumes containers are already running with seed data)
npm run test:all

# Individual suites
npm run test:api          # Backend tests
npm run test:web          # Frontend tests

# Regression suites
npm run test:regression         # All stories
npm run test:regression:2.2     # Story 2.2
npm run test:regression:2.5     # Story 2.5
npm run test:regression:3.4     # Story 3.4
npm run test:regression:3.5     # Story 3.5
```

**CRITICAL:** When running tests after a container rebuild or volume wipe:
- **MUST** run `docker exec -w /app/apps/api strap-tracker-api npm run db:seed` before tests
- Seed script populates required test data (users, components, workflows, PCBs)
- Tests will fail without seed data

### Documentation
- [ ] Code comments added for complex logic
- [ ] API endpoints documented (OpenAPI/Swagger)
- [ ] README updated if setup changes
- [ ] Architecture docs updated for significant changes
- [ ] Story file updated with implementation notes

### Git & PR Requirements
- [ ] Pre-commit hooks pass locally
- [ ] Commit messages are clear and descriptive
- [ ] PR template fully filled out
- [ ] Test results pasted in PR description
- [ ] CI/CD pipeline passes (GitHub Actions)
- [ ] No merge conflicts with target branch

### Review & Approval
- [ ] Code review completed by at least one team member
- [ ] All review comments addressed
- [ ] QA approval received (if applicable)

## Story-Specific DoD

### New Features
- [ ] Acceptance criteria from story all met
- [ ] Feature works in Docker environment
- [ ] Feature tested with realistic data
- [ ] Error states handled gracefully
- [ ] Loading states implemented (for async operations)
- [ ] Responsive design verified (for UI features)

### Bug Fixes
- [ ] Root cause identified and documented
- [ ] Fix verified to resolve the issue
- [ ] Regression test added to prevent reoccurrence
- [ ] Related bugs checked and fixed if found

### Refactoring
- [ ] All existing tests still pass
- [ ] No functionality changes (behavior identical)
- [ ] Performance impact measured (if relevant)
- [ ] Dependencies updated in package.json if needed

### Database Changes
- [ ] Migration scripts created and tested
- [ ] Rollback plan documented
- [ ] Prisma schema updated
- [ ] Seed data updated (if needed)
- [ ] Migration tested in Docker environment

## Pre-Merge Checklist

Before merging any PR, verify:

1. ✅ **All CI/CD checks pass** (GitHub Actions green)
2. ✅ **Test output shows 0 failures** (pasted in PR)
3. ✅ **Code review approved** by at least one team member
4. ✅ **No unresolved review comments**
5. ✅ **Branch is up to date** with target branch
6. ✅ **Definition of Done checklist complete** (PR template)

## Enforcement

### Pre-Commit Hooks
The project uses git pre-commit hooks that automatically:
- Run full test suite for changed files
- Block commits if tests fail
- Ensure code quality before commits enter history

### CI/CD Pipeline
GitHub Actions automatically:
- Runs full test suite (API + Web)
- Executes regression tests for all stories
- Blocks PRs if any tests fail
- Generates coverage reports
- Enforces coverage thresholds (70% minimum)

### Manual Verification
Developers must:
- Run `npm run test:all` before creating PR
- Run `npm run test:regression` before merging
- Paste test results in PR description
- Self-review code before requesting review

## Test Failure Policy

**Zero Tolerance for Test Failures**

- ❌ No PR can be merged with failing tests
- ❌ No commits can be pushed with failing tests (pre-commit hook)
- ❌ No exceptions for "known failures" or "flaky tests"
- ✅ Fix the test or fix the code - no middle ground
- ✅ If test is incorrect, fix the test with proper justification

## Coverage Thresholds

Minimum coverage requirements (enforced by Jest/Vitest):
- **Branches**: 70%
- **Functions**: 70%
- **Lines**: 70%
- **Statements**: 70%

Projects below these thresholds will fail in CI/CD.

## Exemptions

The following scenarios may bypass certain DoD criteria (requires team lead approval):
- **Hotfixes**: Security or critical production issues (tests still required)
- **Documentation-only changes**: No code changes (tests not required)
- **Configuration changes**: env files, Docker configs (manual testing required)

All exemptions must be documented in PR description with clear justification.

## Questions?

If any DoD criteria is unclear or seems incorrect:
1. Discuss with team lead before implementing
2. Update this document if clarification needed
3. Ensure entire team is notified of DoD changes
