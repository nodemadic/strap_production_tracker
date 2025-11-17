# Testing

## Test Locations and Standards

### Backend Testing

**Unit Tests Location:** apps/api/tests/unit/services/
- Framework: Jest 29.7+
- Files:
  - strap.service.test.ts (test assignPCB method)
  - pcb.service.test.ts (test conflict detection, compatibility filtering)
- Mock all dependencies (repositories, Prisma client)
- Focus on business logic and edge cases

**Integration Tests Location:** apps/api/tests/integration/api/
- Framework: Jest 29.7+ with Supertest
- Files:
  - pcb-assignment.test.ts (test API endpoints with real database)
- Use test database with fixtures
- Clean database between tests
- Test full request/response cycle including authentication

### Frontend Testing

**Unit Tests Location:** apps/web/tests/unit/components/
- Framework: Vitest 1.2+ with React Testing Library
- Files:
  - PCBAssignmentDialog.test.tsx
  - PCBConflictDialog.test.tsx
  - BulkPCBAssignmentDialog.test.tsx
- Test component rendering and user interactions
- Mock API calls with MSW or vitest.mock

**Integration Tests Location:** apps/web/tests/integration/
- Framework: Vitest 1.2+
- Test complete flows with mocked backend
- Test WebSocket event handling
- Test state management updates

## Testing Requirements

### Backend Unit Tests (apps/api/tests/unit/services/)

**strap.service.test.ts**
- Test assignPCB() method with valid PCB
- Test assignPCB() throws error when PCB not found
- Test assignPCB() throws error when PCB incompatible
- Test assignPCB() detects conflict when PCB already assigned
- Test scrap() method updates strap status and salvages PCB
- Mock repositories and Prisma transaction

**pcb.service.test.ts**
- Test findBySerial() returns PCB
- Test findBySerial() returns null when not found
- Test checkCompatibility() returns true for compatible components
- Test checkCompatibility() returns false for incompatible components
- Test getAvailable() filters by status and test_status
- Test getAvailable() filters by component compatibility
- Test updateStatus() updates status and adds history entry

### Backend Integration Tests (apps/api/tests/integration/api/pcb-assignment.test.ts)

**POST /straps/{uid}/assign-pcb**
- Test successful PCB assignment returns 200 with updated strap
- Test PCB status updated to "Assigned" after assignment
- Test PCB history includes assignment entry with userId
- Test strap.pcbId populated after assignment
- Test 404 error when strap not found
- Test 404 error when PCB serial not found
- Test 400 error when current step is not PCBAssignment type
- Test 400 error when PCB not available (wrong status)
- Test 400 error when PCB incompatible with strap components
- Test 409 conflict error when PCB already assigned
- Test forceScrap=true scraps old strap and assigns PCB
- Test transaction rollback on error (no partial state)
- Test WebSocket event broadcasted after assignment

**GET /pcbs/available**
- Test returns only PCBs with status "Available" or "Salvaged"
- Test returns only PCBs with test_status "Pass"
- Test filters by componentIds for compatibility
- Test pagination with limit and offset
- Test returns empty array when no PCBs available

**POST /straps/batch/assign-pcbs**
- Test successful bulk assignment returns all successful
- Test partial failure returns successful and failed arrays
- Test validation fails if any PCB not found before transaction
- Test transaction atomicity (all or nothing for batch)
- Test WebSocket events broadcasted for each successful assignment

### Frontend Unit Tests (apps/web/tests/unit/components/)

**PCBAssignmentDialog.test.tsx**
- Test dialog renders when open=true
- Test dialog fetches available PCBs on mount
- Test autocomplete filters PCBs by serial number input
- Test displays PCB details (firmware, test status)
- Test submit calls strapService.assignPCB with correct data
- Test shows error notification on assignment failure
- Test opens PCBConflictDialog on 409 conflict response
- Test closes dialog and calls onAssigned on success

**PCBConflictDialog.test.tsx**
- Test displays conflict details (PCB serial, old strap UID, status)
- Test scrap reason input is required
- Test "Scrap and Assign" button calls onScrapAndReassign with reason
- Test "Cancel" button calls onCancel
- Test disables submit button when scrap reason is empty

**BulkPCBAssignmentDialog.test.tsx**
- Test displays list of selected straps
- Test CSV import parses serial number mappings
- Test validates all serial numbers before submission
- Test shows batch result with success/failure counts
- Test allows retry of failed assignments

### Frontend Integration Tests (apps/web/tests/integration/)

**PCB Assignment Flow Test**
- Test complete flow: open dialog → select PCB → submit → kanban update
- Test optimistic update on submit
- Test rollback on API error
- Test WebSocket event updates kanban for other users
- Test conflict resolution: 409 → open conflict dialog → scrap → retry → success

### E2E Tests (e2e/tests/)

**production-flow.spec.ts**
- Test drag strap to PCBAssignment step opens assignment dialog
- Test select PCB from autocomplete and submit
- Test PCB appears on strap card after assignment
- Test conflict resolution flow with real backend
- Test bulk assignment for multiple straps
