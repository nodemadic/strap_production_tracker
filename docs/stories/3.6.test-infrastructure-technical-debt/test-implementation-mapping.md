# Test-to-Implementation Mapping (Task 6)
**Generated**: 2025-10-24
**Purpose**: Document expected vs actual behavior for each failing test, identify feature regressions vs test issues, and create a decision matrix for each issue.

---

## Summary Statistics

### API Tests (Jest)
- **Total Test Suites**: 29 (11 failed, 18 passed)
- **Total Tests**: 530 (143 failed, 387 passed)
- **Overall Pass Rate**: 73%

### Web Tests (Vitest)
- **Total Test Suites**: 9 (1 failed, 8 passed)
- **Total Tests**: 31 (10 failed, 21 passed)
- **Overall Pass Rate**: 68%

---

## CRITICAL FINDINGS - Test Infrastructure Issues

### 1. TypeScript Compilation Error (BLOCKING) - ✅ FIXED
**File**: `apps/api/src/middleware/validation.middleware.ts:50:13`
**Issue**: `TS2554: Expected 1-3 arguments, but got 4.`
**Impact**: Prevented test suite compilation
**Category**: **CODE BUG - Fix Component**
**Priority**: P0 - Blocks all API tests
**Status**: **RESOLVED**
**Fix Applied**: Extended `AppError` class to accept optional 4th parameter `details: Record<string, any>`. Updated `error.middleware.ts` to extract details from AppError instance.
**Result**: API tests now compile successfully. Reduced from 143 failures (+ compile error) to 122 failures (21 fewer issues).

---

## API Test Failures (By Category)

### Category A: Prisma Schema Violations (Data Model Issues)

#### A1. Workflow Analytics Tests - Missing Required Relation
**Files**:
- `apps/api/tests/integration/api/workflow.test.ts` (2 tests failing)

**Tests Failing**:
1. `GET /api/v1/workflows/:id/analytics (Story 3.5 - AC #5) › should return analytics for workflow with completed straps`
2. `GET /api/v1/workflows/:id/analytics (Story 3.5 - AC #5) › should return 404 for non-existent workflow`

**Expected Behavior**: Tests create Strap records with `workflowId: undefined` to test scenarios
**Actual Behavior**: Prisma validation error - `Argument 'workflow' is missing`
**Root Cause**: Prisma schema requires `workflow` relation when creating Strap (line 2281)

**Error**:
```
PrismaClientValidationError:
Invalid `prisma.strap.create()` invocation
Argument `workflow` is missing.
```

**Analysis**:
- Test code at line 2281-2289 creates straps with `workflowId: undefined`
- Prisma schema enforces required `workflow` relation
- This is likely a test data setup issue, not a regression

**DECISION**: **FIX TEST**
**Rationale**: Tests should use valid data models. Either provide workflow relation or use `workflowId: null` if schema allows optional.

**Fix Strategy**:
1. Review Prisma schema for Strap.workflow relation (required vs optional)
2. Update test to create workflow first, then straps with valid workflowId
3. OR update test to use appropriate null handling if workflow is optional

---

#### A2. Workflow Test Cleanup - Record Not Found
**File**: `apps/api/tests/integration/api/workflow.test.ts`
**Issue**: `PrismaClientKnownRequestError` during user cleanup (line 138)

**Error**:
```
An operation failed because it depends on one or more records that were required but not found.
No record was found for a delete.
```

**Expected Behavior**: Clean up test users after test completion
**Actual Behavior**: User records already deleted or never created
**Root Cause**: Test fixture lifecycle issue - users might be deleted during test or never created

**DECISION**: **FIX TEST**
**Rationale**: Cleanup code should check for existence before delete or use `deleteMany` with where clause

**Fix Strategy**:
1. Use `prisma.user.deleteMany({ where: { id: { in: [userId1, userId2, ...] } } })`
2. OR check existence before delete: `if (engineerUser) { const exists = await prisma.user.findUnique({ where: { id: engineerUser.id } }); if (exists) await prisma.user.delete(...) }`

---

### Category B: Timeout Issues (Performance/Infrastructure)

#### B1. Validation Tests - Timeout
**File**: `apps/api/tests/integration/framework/validation.test.ts`
**Issue**: Test exceeded 5000ms timeout

**Tests Failing**:
- Multiple validation framework tests timing out

**Expected Behavior**: Validation tests complete within 5s
**Actual Behavior**: Tests exceed timeout

**DECISION**: **INVESTIGATE THEN DECIDE**
**Rationale**: Could be actual performance regression OR test infrastructure issue (slow DB, etc.)

**Investigation Steps**:
1. Check if validation.middleware.ts bug (TS2554) is causing hanging
2. Run tests individually to isolate slow tests
3. Check Docker container resources
4. If code issue → fix component; if infrastructure → fix test timeout

---

### Category C: Error Handling Tests (Framework Issues)

#### C1. Error Handling Framework Test - Compilation Blocked
**File**: `apps/api/tests/integration/framework/errorHandling.test.ts`
**Status**: FAIL (22.949s runtime with console logs)

**Console Output Analysis**:
- Redis client connected successfully
- Error handling middleware executing correctly (UnauthorizedError logged)
- Test appears to run but fails

**Note**: Actual failure reason obscured by validation.middleware.ts compilation error

**DECISION**: **BLOCKED - Fix validation.middleware.ts first**

---

## WEB Test Failures (By Category)

### Category D: BulkSerialAssignment Component - Batch Generation Logic

#### D1. Sequential Serial Generation Failures (10 tests)
**File**: `apps/web/tests/unit/components/pcb/BulkSerialAssignment.test.tsx`

**Tests Failing** (All share same root cause):
1. `should auto-populate sequential serial numbers`
2. `should handle serial number wrapping correctly`
3. `should allow setting common firmware version for all rows`
4. `should allow setting common MAC address for all rows`
5. `should allow setting common hardware revision for all rows`
6. `should validate PCB data before submission`
7. `should handle submission errors gracefully`
8. `should disable submit when batch is invalid`
9. `should clear batch data after successful submission`
10. `should allow editing individual rows after batch generation`

**Expected Behavior**:
- Component fetches next serial number from API
- Generates batch of sequential serial numbers (e.g., 000001, 000002, 000003)
- Displays serials in TextField components

**Actual Behavior**:
- Component shows error: "Failed to load next serial number"
- TextField with batch size shows value="3" but is in error state
- NO serial number TextFields rendered
- Tests looking for `getByDisplayValue('000001')` fail - element doesn't exist

**Root Cause Analysis**:
```
Error Alert visible: "Failed to load next serial number"
Batch Size input shows: value="3" with aria-invalid="true" and helper text "Failed to load next serial number"
```

**This indicates**:
1. API call to fetch next serial is failing/rejected in test
2. Component enters error state and never renders batch serial TextFields
3. Test mock setup is incomplete - missing successful API response

**From Previous Work (Completion Notes)**:
> "Task 5 (Partial): Resolved MUI TextField + userEvent.clear() incompatibility. **FIX PATTERN**: Use `fireEvent.change(input, { target: { value: '...' } })` instead of `user.clear()` + `user.type()`. Fixed 2 BulkSerialAssignment tests. **Remaining 10 tests fail due to batch generation logic issues (Task 7 territory)**"

**DECISION**: **FIX TEST** (Mock Setup Issue)
**Rationale**: Component is correctly showing error state when API fails. Tests need proper mock for successful API response.

**Original Story Context**: Story 2.2 - PCB Serial Number Assignment

**Fix Strategy**:
1. Review Story 2.2 acceptance criteria for expected behavior
2. Add proper mock for `fetchNextSerialNumber` API call to return success
3. Ensure mock returns valid serial number (e.g., "000001")
4. Verify component logic matches Story 2.2 requirements
5. If component logic is wrong per AC → fix component; if tests wrong → fix tests

**Files to Review**:
- `apps/web/src/components/pcb/BulkSerialAssignment.tsx` - Component implementation
- `apps/web/tests/unit/components/pcb/BulkSerialAssignment.test.tsx` - Test mocks
- `docs/stories/2.2.*/story.md` - Original acceptance criteria

---

### Category E: Integration Test Issues

#### E1. PCBFlashing Page Integration - No Failures Reported
**File**: `apps/web/tests/integration/PCBFlashing.test.tsx`
**Status**: Tests appear to pass based on available output
**Note**: Some act() warnings present but tests not failing

---

## Decision Matrix Summary

| Category | Issue | Files Affected | Decision | Priority | Story Context |
|----------|-------|----------------|----------|----------|---------------|
| **BLOCKER** | TypeScript compilation error | validation.middleware.ts:50 | FIX COMPONENT | P0 | N/A - Infrastructure |
| A1 | Prisma schema violation - workflow relation | workflow.test.ts (2 tests) | FIX TEST | P1 | Story 3.5 |
| A2 | Cleanup error - user delete | workflow.test.ts (cleanup) | FIX TEST | P2 | Test Infrastructure |
| B1 | Timeout issues | validation.test.ts | INVESTIGATE | P1 | May be blocked by P0 |
| C1 | Error handling test failure | errorHandling.test.ts | BLOCKED | P1 | Blocked by P0 |
| D1 | Batch generation - missing API mock | BulkSerialAssignment.test.tsx (10 tests) | FIX TEST | P1 | Story 2.2 |

---

## Recommendations for Phase 2 Execution

### Immediate Actions (Task 6 Complete, Ready for Task 7-9)

1. **P0 - BLOCKER**: Fix `validation.middleware.ts:50` TypeScript error
   - This blocks ALL API test execution
   - Must be resolved before any other API test work

2. **Task 7 - BulkSerialAssignment** (10 tests):
   - Review Story 2.2 acceptance criteria
   - Fix test mocks to provide successful API response
   - Verify component behavior matches original AC
   - Apply MUI fireEvent.change pattern from Task 5

3. **Task 8 - PCBFlashing Integration** (appears passing):
   - Verify no actual failures
   - Address act() warnings if present

4. **Task 9 - WorkflowBuilder State** (not in current failures):
   - Already completed in Phase 1 Task 4 per Completion Notes
   - Verify setLoadingHistory is properly handled

### API Test Fixes (Post-P0)

1. Fix workflow.test.ts Prisma relation issues (A1)
2. Fix workflow.test.ts cleanup (A2)
3. Investigate validation.test.ts timeout (B1)
4. Re-run errorHandling.test.ts after P0 fix (C1)

---

## Test Files Requiring Attention

### High Priority
- [ ] `apps/api/src/middleware/validation.middleware.ts` (P0 BLOCKER)
- [ ] `apps/web/tests/unit/components/pcb/BulkSerialAssignment.test.tsx` (10 tests - Task 7)
- [ ] `apps/api/tests/integration/api/workflow.test.ts` (Prisma issues)

### Medium Priority
- [ ] `apps/api/tests/integration/framework/validation.test.ts` (timeout investigation)
- [ ] `apps/api/tests/integration/framework/errorHandling.test.ts` (blocked by P0)

### Review Story Context
- [ ] Story 2.2 - PCB Serial Number Assignment (for Task 7 decisions)
- [ ] Story 3.5 - Workflow Library Management (for workflow.test.ts fixes)

---

## Notes for Task 7 (BulkSerialAssignment Audit)

**Key Question to Answer**:
> Does the BulkSerialAssignment component correctly implement Story 2.2 acceptance criteria when the API responds successfully?

**Test Strategy**:
1. Mock successful API call: `fetchNextSerialNumber → { serialNumber: "000001" }`
2. Verify component renders batch inputs
3. Use `fireEvent.change` pattern for MUI TextField interactions
4. Validate sequential number generation logic
5. If component behavior doesn't match Story 2.2 AC → component bug
6. If component behavior matches AC but tests expect different → test bug

**Current Evidence**: Component shows proper error handling when API fails. This is GOOD. Tests just need successful path mocked.
