# Tasks / Subtasks

## Backend Implementation

- [x] **Task 1: Implement PCB Assignment API Endpoint** (AC: 1, 2, 3, 4)
  - [x] Create POST /straps/{uid}/assign-pcb endpoint in apps/api/src/routes/v1/strap.routes.ts
  - [x] Implement assignPCB method in apps/api/src/controllers/strap.controller.ts
  - [x] Add PCB assignment business logic to apps/api/src/services/strap.service.ts
  - [x] Implement compatibility filtering logic in apps/api/src/services/pcb.service.ts
  - [x] Create Zod validation schema for PCB assignment in packages/shared/src/schemas/strap.schema.ts
  - [x] Define PCBAssignment interface in packages/shared/src/types/strap.ts

- [x] **Task 2: Implement PCB Conflict Detection** (AC: 4, 5)
  - [x] Add conflict detection logic in apps/api/src/services/pcb.service.ts
  - [x] Check if PCB is currently assigned to another active strap
  - [x] Return conflict details including old strap UID if conflict exists
  - [x] Implement database query to check pcbs.current_strap_id and strap status

- [x] **Task 3: Implement Inline Scrap Operation** (AC: 5)
  - [x] Add scrapStrap method to apps/api/src/services/strap.service.ts
  - [x] Update PCB status from "Assigned" to "Salvaged" when old strap is scrapped
  - [x] Use database transaction to ensure atomic scrap + PCB reassignment
  - [x] Record scrap reason and timestamp in straps table
  - [x] Add PCB history entry for salvage operation

- [x] **Task 4: Implement PCB Assignment History Tracking** (AC: 6)
  - [x] Update pcbs.history JSONB array with assignment entry
  - [x] Record: timestamp, action: "assigned", strapId, userId
  - [x] Update pcbs.current_strap_id to link to new strap
  - [x] Set pcb.status to "Assigned"
  - [x] Update straps.pcb_id to link strap to PCB

- [x] **Task 5: Implement Bulk PCB Assignment Endpoint** (AC: 7)
  - [x] Create POST /straps/batch/assign-pcbs endpoint
  - [x] Accept array of {strapUid, pcbSerialNumber} pairs
  - [x] Use database transaction for atomic bulk assignment
  - [x] Validate all PCBs available before starting transaction
  - [x] Return batch result with successful and failed assignments

- [x] **Task 6: Implement GET Available PCBs Endpoint** (AC: 2)
  - [x] Create GET /pcbs/available endpoint
  - [x] Accept query params: componentIds (for compatibility filtering)
  - [x] Return PCBs with status "Available" or "Salvaged" and test_status "Pass"
  - [x] Filter by compatibility_rules in components table
  - [x] Use available_pcbs view from database schema

## Frontend Implementation

- [x] **Task 7: Create PCB Assignment Dialog Component** (AC: 1, 2, 3)
  - [x] Create apps/web/src/components/production/PCBAssignmentDialog.tsx
  - [x] Use Material-UI Dialog component
  - [x] Implement autocomplete for PCB serial number entry using Material-UI Autocomplete
  - [x] Fetch available PCBs from GET /pcbs/available with strap component IDs
  - [x] Display PCB details: serial number, firmware version, test status
  - [x] Use React Hook Form for form management

- [x] **Task 8: Implement Conflict Resolution UI** (AC: 4, 5)
  - [x] Create apps/web/src/components/production/PCBConflictDialog.tsx
  - [x] Show conflict details: PCB serial, current strap UID, strap status
  - [x] Add "Mark old strap as scrapped" action button
  - [x] Add "Cancel" action to select different PCB
  - [x] Handle scrap operation inline without closing dialog
  - [x] Show scrap reason input field when user confirms scrap

- [x] **Task 9: Integrate PCB Assignment into Kanban Workflow** (AC: 1)
  - [x] Detect PCBAssignment step type in workflow steps
  - [x] Show PCB assignment icon/indicator on strap cards at PCBAssignment steps
  - [x] Trigger PCBAssignmentDialog when advancing to PCBAssignment step
  - [x] Block step advancement until PCB is assigned
  - [x] Update kanban card to display assigned PCB serial number

- [x] **Task 10: Implement PCB Assignment History View** (AC: 6)
  - [x] Create apps/web/src/components/pcb/PCBAssignmentHistory.tsx
  - [x] Display PCB history from pcbs.history JSONB field
  - [x] Show timeline of assignments: timestamp, strap UID, user name
  - [x] Link to strap details from history entries
  - [x] Add filtering by date range

- [x] **Task 11: Implement Bulk PCB Assignment UI** (AC: 7)
  - [x] Create apps/web/src/components/production/BulkPCBAssignmentDialog.tsx
  - [x] Show list of selected straps requiring PCB assignment
  - [x] Allow CSV import of serial number mappings
  - [x] Validate all serial numbers before submission
  - [x] Show batch result with success/failure counts
  - [x] Handle partial failures with retry option

- [x] **Task 12: Add PCB Assignment Service Methods** (AC: All)
  - [x] Add assignPCB method to apps/web/src/services/api/strapService.ts
  - [x] Add getAvailablePCBs method to apps/web/src/services/api/pcbService.ts
  - [x] Add scrapWithReason method to apps/web/src/services/api/strapService.ts
  - [x] Add bulkAssignPCBs method to apps/web/src/services/api/strapService.ts
  - [x] Use apiClient from apps/web/src/services/api/client.ts

## State Management & Real-time Updates

- [x] **Task 13: Update Zustand Store for PCB Assignment** (AC: All)
  - [x] Add updateStrapPCB action to apps/web/src/stores/kanbanStore.ts
  - [x] Add optimistic update for PCB assignment
  - [x] Add rollback logic on assignment failure
  - [x] Subscribe to 'strap.pcb_assigned' WebSocket event
  - [x] Update strap card display when PCB assigned by other users

- [x] **Task 14: Implement WebSocket Events for PCB Assignment** (AC: All)
  - [x] Broadcast 'strap.pcb_assigned' event after successful assignment
  - [x] Include strap UID, PCB serial number, and workflow ID in event data
  - [x] Define event type in packages/shared/src/types/websocket.ts
  - [x] Update WebSocketManager to handle PCB assignment events

## Testing

- [x] **Task 15: Backend Unit Tests**
  - [x] Test strap.service.ts assignPCB method with mocked dependencies
  - [x] Test pcb.service.ts conflict detection logic
  - [x] Test compatibility filtering logic
  - [x] Test transaction rollback on assignment failure
  - [x] Test bulk assignment with partial failures
  - [x] Location: apps/api/tests/unit/services/

- [x] **Task 16: Backend Integration Tests**
  - [x] Test POST /straps/{uid}/assign-pcb endpoint
  - [x] Test PCB conflict detection and resolution flow
  - [x] Test GET /pcbs/available with compatibility filtering
  - [x] Test bulk PCB assignment endpoint
  - [x] Test WebSocket event broadcasting
  - [x] Location: apps/api/tests/integration/api/pcb-assignment.test.ts

- [x] **Task 17: Frontend Unit Tests**
  - [x] Test PCBAssignmentDialog component rendering and interaction
  - [x] Test PCBConflictDialog component behavior
  - [x] Test autocomplete filtering logic
  - [x] Test kanbanStore PCB assignment actions
  - [x] Location: apps/web/tests/unit/components/

- [x] **Task 18: Frontend Integration Tests**
  - [x] Test complete PCB assignment flow with API mocks
  - [x] Test conflict resolution flow
  - [x] Test WebSocket update handling
  - [x] Location: apps/web/tests/integration/
