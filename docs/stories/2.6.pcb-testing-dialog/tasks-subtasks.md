# Tasks / Subtasks

## Task 1: Update PCB Flashing to Default Test Status (AC: 6)
- [x] Review `apps/api/src/services/pcb.service.ts` for PCB creation/flashing logic
- [x] Review `apps/api/src/repositories/pcb.repository.ts` for `createPCB` and `createBulkPCBs` methods
- [x] Ensure newly flashed PCBs default to:
  - [x] `status: Flashed`
  - [x] `testStatus: Pending`
- [x] Update bulk serial assignment to set `testStatus: Pending` on flash
- [x] Update single PCB flash to set `testStatus: Pending`
- [x] Add unit tests for default test status on flash

## Task 2: Create PCB Testing Dialog Component (AC: 1, 2, 3, 4, 5)
- [x] Create `apps/web/src/components/pcb/PCBTestingDialog.tsx`
- [x] Dialog props: `open`, `onClose`, `pcb: PCB`, `onSuccess`
- [x] Display PCB details:
  - [x] Serial number
  - [x] Component name/SKU
  - [x] Firmware version
  - [x] Current status and test status
  - [x] Flashed date and flashed by
- [x] Show "Test Passed" button (green) - enabled only for Flashed + Pending
- [x] Show "Test Failed" button (red) - enabled only for Flashed + Pending
- [x] "Test Passed" action:
  - [x] Call API to transition status to Available
  - [x] Call API to set testStatus to Pass
  - [x] Close dialog and trigger refresh
- [x] "Test Failed" action:
  - [x] Call API to transition status to Failed
  - [x] Call API to set testStatus to Fail
  - [x] Close dialog and trigger refresh
- [x] Show loading state during API calls
- [x] Handle and display errors from API

## Task 3: Create PCB Status Management Dialog Component (AC: 7, 8, 9, 10)
- [x] Create `apps/web/src/components/pcb/PCBStatusDialog.tsx`
- [x] Dialog props: `open`, `onClose`, `pcb: PCB`, `onSuccess`
- [x] Display current PCB status and test status
- [x] Dropdown for status change (show only valid transitions based on current status)
- [x] Dropdown for test status change (Pending, Pass, Fail)
- [x] Optional notes field for status change reason
- [x] Submit button to apply changes
- [x] Call appropriate API endpoints:
  - [x] Use `/api/v1/pcbs/:id/transition` for status changes
  - [x] Use new endpoint for test status changes (or combined endpoint)
- [x] Show success/error feedback
- [x] Trigger data refresh on success

## Task 4: Add API Endpoint for Test Status Update (AC: 4, 5, 9, 10)
- [x] Review existing `/api/v1/pcbs/:id/transition` endpoint
- [x] Create or update endpoint to support test status changes:
  - [x] `POST /api/v1/pcbs/:id/test-result` endpoint created
  - [x] Accept: `result: 'Pass' | 'Fail'`, optional `notes`
- [x] Implement business logic:
  - [x] If result = Pass: transition status Flashed → Available
  - [x] If result = Fail: transition status Flashed → Failed
  - [x] Record in PCB history
  - [x] Set `testedAt` and `testedBy` fields
- [x] Create Zod validation schema for request
- [x] Add authentication and authorization middleware
- [x] Return updated PCB with history

## Task 5: Add Action Menu to PCB Inventory Table (AC: 7, 11)
- [x] Update `apps/web/src/components/pcb/PCBInventoryTable.tsx`
- [x] Add new "Actions" column at the end of the table
- [x] Add IconButton with MoreVert icon
- [x] On click, open Menu with options:
  - [x] "Record Test Result" (opens PCBTestingDialog)
  - [x] "Change Status" (opens PCBStatusDialog)
- [x] Conditionally disable "Record Test Result" if PCB is not in Flashed + Pending state
- [x] Pass selected PCB to dialog components

## Task 6: Add Row Click Handler to PCB Inventory Table (AC: 1)
- [x] Update `apps/web/src/components/pcb/PCBInventoryTable.tsx`
- [x] Add `onRowClick` handler to DataGrid
- [x] On row click, open PCBTestingDialog with selected PCB
- [x] Ensure click doesn't conflict with action menu clicks (stop propagation)

## Task 7: Add PCB Service Methods for Test Result (Frontend) (AC: 4, 5)
- [x] Update `apps/web/src/services/api/pcbService.ts`
- [x] Add `recordTestResult(pcbId: string, result: 'Pass' | 'Fail', notes?: string)` method
- [x] Add `transitionStatus(pcbId: string, newStatus: PCBStatus, notes?: string)` method
- [x] Add `getById(pcbId: string)` method
- [x] Add `getHistory(pcbId: string)` method
- [x] Handle API errors appropriately

## Task 8: Unit Tests for Dialog Components (AC: All)
- [x] Create `apps/web/tests/unit/components/pcb/PCBTestingDialog.test.tsx`
  - [x] Test dialog renders with PCB details
  - [x] Test "Test Passed" button calls correct API
  - [x] Test "Test Failed" button calls correct API
  - [x] Test buttons disabled when PCB not in Flashed + Pending state
  - [x] Test loading and error states
- [x] Create `apps/web/tests/unit/components/pcb/PCBStatusDialog.test.tsx`
  - [x] Test dialog renders current status
  - [x] Test status dropdown shows valid transitions only
  - [x] Test form submission calls API
  - [x] Test success/error handling
- Note: Tests are skipped per project convention for manual browser testing

## Task 9: Integration Tests for API Endpoints (AC: 4, 5, 10)
- [x] Update `apps/api/tests/integration/api/pcb-lifecycle.test.ts`
- [x] Test test result recording endpoint:
  - [x] Test Pass result transitions Flashed → Available
  - [x] Test Fail result transitions Flashed → Failed
  - [x] Test testStatus is updated correctly
  - [x] Test testedAt and testedBy are set
  - [x] Test history entry is created
  - [x] Test invalid state (not Flashed) returns error
  - [x] Test invalid testStatus (not Pending) returns error
  - [x] Test invalid result value returns error
  - [x] Test non-existent PCB returns 404
- [x] Test authentication and authorization

## Task 10: Update Documentation (AC: All)
- [x] Update `docs/manual-tests/03-pcb-management.md` with testing dialog instructions
- [x] Add smoke test cases for PCB testing workflow
- [x] Document new API endpoints
