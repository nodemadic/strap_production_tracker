# Test Coverage Report
**Generated**: October 24, 2025
**Story**: 3.6 - Test Infrastructure Technical Debt
**Purpose**: Document current test coverage and establish baseline metrics

## Executive Summary

This report provides comprehensive test coverage metrics for the Strap Production Tracker application. Coverage thresholds have been configured at **70%** for all metrics (branches, functions, lines, statements) and are enforced in the CI/CD pipeline.

## Coverage Metrics

### API (Backend) Coverage

**Overall Coverage:**
- **Lines**: 76.34% (1,727 / 2,262) ✅ **PASSING**
- **Statements**: 76.14% (1,759 / 2,310) ✅ **PASSING**
- **Functions**: 81.78% (256 / 313) ✅ **PASSING**
- **Branches**: 53.69% (414 / 771) ❌ **BELOW THRESHOLD**

### Coverage by Module

#### Controllers (High Coverage)
- `pcb.controller.ts`: 96.77% lines ✅
- `auth.controller.ts`: 95.55% lines ✅
- `component.controller.ts`: 93.75% lines ✅
- `inventory.controller.ts`: 87.09% lines ✅
- `pcb-lifecycle.controller.ts`: 84.41% lines ✅
- `compatibility.controller.ts`: 83% lines ✅

**Issue**: `workflow.controller.ts`: 47.14% lines, 4.61% branches ❌ (Needs attention)

#### Services (Excellent Coverage)
- `pcb.service.ts`: 100% lines ✅✅
- `inventory.service.ts`: 100% lines ✅✅
- `workflow-test-data.service.ts`: 97.95% lines ✅
- `component.service.ts`: 96.15% lines ✅
- `compatibility.service.ts`: 95.53% lines ✅
- `pcb-lifecycle.service.ts`: 89.28% lines ✅
- `workflow-validation.service.ts`: 79.67% lines ✅

**Issue**: `workflow.service.ts`: 33.65% lines, 28.9% branches ❌ (Major coverage gap)

#### Repositories (Strong Coverage)
- `pcb.repository.ts`: 100% lines ✅✅
- `workflow.repository.ts`: 100% lines ✅
- `component-compatibility.repository.ts`: 95.83% lines ✅
- `component.repository.ts`: 87.5% lines ✅
- `base.repository.ts`: 85% lines ✅

**Issue**: `snapshot.repository.ts`: 21.42% lines ❌ (Minimal test coverage)

#### Middleware (Good Coverage)
- `LocalAuthProvider.ts`: 98.43% lines ✅✅
- `validation.middleware.ts`: 91.66% lines ✅
- `error.middleware.ts`: 85% lines ✅
- `rateLimit.middleware.ts`: 83.33% lines ✅
- `auth.middleware.ts`: 69.76% lines ⚠️ (Just below threshold)

**Issue**: `MockCompanyAuthProvider.ts`: 12.12% lines ❌ (Mock class, low priority)

#### Routes (100% Coverage) ✅✅
All route files have 100% line coverage (verified)

#### Schemas (Mixed Coverage)
- `pcb-lifecycle.schema.ts`: 93.33% lines ✅
- `compatibility.schema.ts`: 89.47% lines ✅
- `workflow.schema.ts`: 81.57% lines ✅
- `component.schema.ts`: 63.15% lines ⚠️

### Web (Frontend) Coverage

**Status**: Coverage tooling configured (`@vitest/coverage-v8` added)
- Coverage thresholds set to 70% for all metrics
- Configuration complete in `vite.config.ts`

**To Generate Report:**
```bash
npm run test:web -- --coverage
```

**Coverage Configuration:**
- Provider: v8
- Reporters: text, json, html, lcov
- Excludes: node_modules, tests, .test files, .d.ts, config files
- Thresholds: 70% (branches, functions, lines, statements)

## Coverage Gaps Requiring Attention

### Critical (Must Fix)
1. **workflow.service.ts**: 33.65% lines - Core workflow functionality
   - Impact: HIGH - Critical business logic
   - Action: Add comprehensive unit tests

2. **workflow.controller.ts**: 47.14% lines - Workflow API endpoints
   - Impact: HIGH - API coverage gap
   - Action: Add integration tests

3. **snapshot.repository.ts**: 21.42% lines - Snapshot functionality
   - Impact: MEDIUM - Feature incomplete
   - Action: Implement tests or mark as WIP

### Moderate (Should Fix)
4. **auth.middleware.ts**: 69.76% lines - Just below threshold
   - Impact: MEDIUM - Authentication critical path
   - Action: Add edge case tests

5. **component.schema.ts**: 63.15% lines - Validation coverage
   - Impact: LOW - Schema validation
   - Action: Add schema test cases

## How to Generate Coverage Reports

### API Coverage

**Run Tests with Coverage:**
```bash
docker exec -w /app/apps/api strap-tracker-api npm test -- --coverage
```

**View HTML Report:**
```bash
open apps/api/coverage/lcov-report/index.html
```

**View Summary:**
```bash
docker exec -w /app/apps/api strap-tracker-api cat coverage/coverage-summary.json
```

### Web Coverage

**Run Tests with Coverage:**
```bash
docker exec -w /app/apps/web strap-tracker-web npm test -- --run --coverage
```

**View HTML Report:**
```bash
open apps/web/coverage/index.html
```

### Combined Coverage (CI/CD)

The GitHub Actions pipeline automatically:
- Generates coverage for both API and web
- Uploads coverage reports as artifacts
- Enforces 70% thresholds
- Blocks PRs if thresholds not met

## Coverage Enforcement

### Jest Configuration (API)
```javascript
coverageThreshold: {
  global: {
    branches: 70,
    functions: 70,
    lines: 70,
    statements: 70,
  },
}
```

### Vitest Configuration (Web)
```javascript
coverage: {
  thresholds: {
    branches: 70,
    functions: 70,
    lines: 70,
    statements: 70,
  },
}
```

## CI/CD Integration

Coverage is automatically checked on:
- Every pull request
- Every push to main/develop branches
- Manual workflow runs

**Pipeline Stages:**
1. Unit tests run with coverage collection
2. Coverage reports generated (text + lcov)
3. Thresholds enforced (build fails if below 70%)
4. Reports uploaded as artifacts (7-day retention)

## Recommendations

### Short Term (Sprint 1-2)
1. Add tests for `workflow.service.ts` to reach 70% threshold
2. Increase `workflow.controller.ts` coverage to 70%+
3. Fix `auth.middleware.ts` edge cases to exceed 70%

### Medium Term (Sprint 3-4)
4. Complete `snapshot.repository.ts` implementation and tests
5. Improve branch coverage globally (currently 53.69%)
6. Add comprehensive integration tests for workflow features

### Long Term (Ongoing)
7. Maintain 70%+ coverage for all new code
8. Increase global coverage target to 80%
9. Add mutation testing for critical paths
10. Regular coverage audits (quarterly)

## Coverage Trends

**Baseline (Story 3.6):**
- API Lines: 76.34%
- API Functions: 81.78%
- API Branches: 53.69% ⚠️

**Target (End of Q1):**
- API Lines: 80%+
- API Functions: 85%+
- API Branches: 70%+
- Web Coverage: 75%+

## Notes

- Coverage data generated from test suite running in Docker containers
- Some test failures exist but don't impact coverage collection
- MockCompanyAuthProvider intentionally has low coverage (test fixture)
- Routes have 100% coverage due to comprehensive integration tests
- Pre-commit hooks do NOT enforce coverage (tests must pass only)
- CI/CD pipeline DOES enforce coverage thresholds

## Related Documents

- [Definition of Done](./definition-of-done.md)
- [Testing Documentation](./testing-documentation.md)
- [Test Maintenance Runbook](./test-maintenance-runbook.md)
- [Docker Workflow](./docker-workflow.md)

---

**Report Owner**: Dev Agent (Story 3.6)
**Next Update**: End of Sprint / Major Release
