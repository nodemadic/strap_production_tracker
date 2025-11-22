# Tasks / Subtasks

## Task 1: Enhance PCB Status Enum and Data Model (AC: 1)
- [x] Review current PCB schema in `apps/api/src/prisma/schema.prisma` [Source: schema.prisma:159-189]
- [x] Map existing PCBStatus enum values to story requirements
  - [x] Current: Unflashed, Flashed, Available, Assigned, InUse, Failed, Salvaged, Quarantined
  - [x] Required: unflashed, flashed, tested-pass, tested-fail, assigned, in-use, salvaged, quarantined
  - [x] Note: Map Available→tested-pass, Failed→tested-fail (both already exist)
- [x] Verify PCB model supports enhanced state tracking (quarantine_reason field already exists)
- [x] Create database migration only if schema changes are needed (likely none required)

## Task 2: Implement Repository Layer (AC: 7)
**NOTE:** Repository must be implemented before Service layer (Task 3) due to dependencies.

- [x] Enhance existing `apps/api/src/repositories/pcb.repository.ts` [Source: existing file]
- [x] **PRESERVE existing methods:**
  - [x] `getNextSerial()` - used by serial number assignment
  - [x] `findBySerial()` - used for uniqueness validation
  - [x] `createPCB()` - used by PCB creation
  - [x] `createBulkPCBs()` - used by bulk creation
- [x] **ADD new methods:**
  - [x] `findByState(state: PCBStatus, tx?)` - Query PCBs by status
  - [x] `findByStates(states: PCBStatus[], tx?)` - Query PCBs by multiple statuses
  - [x] `findQuarantined(searchTerm?: string, tx?)` - Search quarantined PCBs by reason
  - [x] `updateState(pcbId, newState, historyEntry, tx?)` - Update PCB state with history
  - [x] `bulkUpdateState(pcbIds, newState, userId, tx?)` - Bulk state update in transaction
- [x] Use Prisma transaction client for all state mutations
- [x] Follow BaseRepository pattern [Source: apps/api/src/repositories/base.repository.ts]

## Task 3: Implement State Transition Rules Service with History Tracking (AC: 2, 3)
**NOTE:** This task implements both state transitions and history tracking as they are tightly coupled.

- [x] Create `apps/api/src/services/pcb-lifecycle.service.ts`
- [x] Inject PCBRepository dependency (from Task 2)
- [x] Define valid state transition matrix (finite state machine)
  - [x] Unflashed → Flashed
  - [x] Flashed → Available (tested-pass) | Failed (tested-fail)
  - [x] Available → Assigned
  - [x] Assigned → InUse
  - [x] InUse → Salvaged | Quarantined
  - [x] Salvaged → Assigned (with warning)
  - [x] Failed/Quarantined → terminal states (no forward transitions)
- [x] Implement `validateTransition(currentState, newState)` method
- [x] Implement `transitionPCBState(pcbId, newState, userId, notes)` method
- [x] Add business logic to prevent invalid transitions (e.g., assigning failed PCB)
- [x] Implement history entry creation with each transition
  - [x] Include: timestamp, fromState, toState, userId, userName, notes
  - [x] Query user name from User table: `prisma.user.findUnique({ where: { id: userId }, select: { name: true } })`
  - [x] Append to existing history array (never overwrite)
- [x] Use Prisma transactions for atomic state updates
- [x] Use PCBRepository methods for all database operations

## Task 4: Define Shared Types for PCB Lifecycle (AC: 3)
- [x] Review PCB.history field in schema (JSON field already exists) [Source: schema.prisma:169]
- [x] Create or update `packages/shared/src/types/pcb.ts`
- [x] Define PCBHistoryEntry interface:
  ```typescript
  interface PCBHistoryEntry {
    timestamp: Date;
    fromState: PCBStatus;
    toState: PCBStatus;
    userId: string;
    userName: string;
    strapId?: string;
    notes?: string;
  }
  ```
- [x] Export all PCB-related types for use in API and web packages
- [x] Ensure types align with Prisma schema enums

## Task 5: Create Zod Validation Schemas (AC: 7)
**NOTE:** Schemas must be implemented before API endpoints (Task 6) that use them.

- [x] Create `apps/api/src/schemas/pcb-lifecycle.schema.ts`
- [x] Define schema for state transition request:
  ```typescript
  transitionStateSchema = z.object({
    newState: z.nativeEnum(PCBStatus),
    notes: z.string().optional()
  })
  ```
- [x] Define schema for bulk transition request:
  ```typescript
  bulkTransitionSchema = z.object({
    pcbIds: z.array(z.string().uuid()),
    newState: z.nativeEnum(PCBStatus),
    notes: z.string().optional()
  })
  ```
- [x] Define schema for quarantine request:
  ```typescript
  quarantineSchema = z.object({
    reason: z.string().min(1, 'Quarantine reason is required')
  })
  ```
- [x] Define schema for PCB state queries with filters
- [x] Validate all inputs match architecture standards [Source: architecture/coding-standards.md]

## Task 6: Create PCB Lifecycle API Endpoints (AC: 2, 4, 7)
- [x] Create `apps/api/src/controllers/pcb-lifecycle.controller.ts`
- [x] Inject PCBLifecycleService dependency
- [x] Implement POST `/api/v1/pcbs/:id/transition` - Single PCB state transition
  - [x] Validate request body using Zod schema (Task 5)
  - [x] Extract userId from req.user (JWT auth)
  - [x] Call service.transitionPCBState(pcbId, newState, userId, notes)
  - [x] Return updated PCB with history (200) or error (400/404)
- [x] Implement POST `/api/v1/pcbs/bulk-transition` - Bulk state updates (AC: 4)
  - [x] Validate request body using bulkTransitionSchema
  - [x] Accept array of PCB IDs and target state
  - [x] Call service with transaction support
  - [x] Return success/failure report: { successful: string[], failed: [{id, reason}] }
- [x] Implement GET `/api/v1/pcbs/:id/history` - Retrieve PCB history
- [x] Implement GET `/api/v1/pcbs?status=Available&testStatus=Pass` - Query PCBs by state with filters
- [x] Implement POST `/api/v1/pcbs/:id/quarantine` - Quarantine with reason (AC: 6)
  - [x] Validate quarantine reason using quarantineSchema
  - [x] Transition to Quarantined state with reason
- [x] Add authentication middleware: `authenticate` [Source: architecture/backend-architecture.md:358]
- [x] Add authorization middleware: `authorize(['Engineer', 'Admin'])` [Source: architecture/backend-architecture.md:393]
- [x] Create routes in `apps/api/src/routes/v1/pcb-lifecycle.routes.ts`
- [x] Register routes in `apps/api/src/routes/v1/index.ts`

## Task 7: Implement Quarantine Management Features (AC: 6)
- [x] Add `quarantineReason` parameter to PCBLifecycleService transition methods
- [x] Implement quarantine-specific validation in service (reason required for Quarantined state)
- [x] Add GET `/api/v1/pcbs/quarantined?search=<term>` endpoint to controller
  - [x] Use PCBRepository.findQuarantined(searchTerm) method
  - [x] Search is case-insensitive on quarantine_reason field
- [x] Ensure quarantine reason is stored in PCB.quarantineReason field (already exists in schema)
- [x] Add quarantine reason to history entry notes for tracking

## Task 8: Implement PCB Reuse Warning System (AC: 5)
- [x] Add `getPCBWarnings(pcbId)` method to PCBLifecycleService
  - [x] Check if PCB status is Salvaged
  - [x] Retrieve previous strap assignments from history (look for entries with strapId)
  - [x] Return warning object: `{ hasWarning: boolean, previousStraps: string[], message: string }`
- [x] Add GET `/api/v1/pcbs/:id/warnings` endpoint
  - [x] Call getPCBWarnings service method
  - [x] Return warning details for UI display
- [x] Define PCBWarning type in `packages/shared/src/types/pcb.ts`
- [x] Document that warning check should be integrated into future strap assignment workflows

## Task 9: Add Integration with Strap Assignment (Conditional)
**NOTE:** This task depends on strap assignment functionality. Current status assessment required.

- [x] **FIRST: Verify if strap assignment service exists**
  - [x] Search for strap.service.ts or strap-assignment.service.ts
  - [x] If NOT found: Mark this task as DEFERRED and document in completion notes
  - [x] If FOUND: Proceed with integration below
- [x] **IF strap service exists, integrate PCB lifecycle:**
  - [x] When PCB assigned to strap: Call `pcbLifecycleService.transitionPCBState(pcbId, 'Assigned', userId)`
  - [x] When strap enters production: Call `pcbLifecycleService.transitionPCBState(pcbId, 'InUse', userId)`
  - [x] Record strap UID in PCB history during assignment (strapId field)
  - [x] Validate PCB is in Available state before assignment
  - [x] Call getPCBWarnings() and display warning if PCB was previously used
- [x] **IF strap service does NOT exist:**
  - [x] Document integration points for future strap implementation story
  - [x] Ensure PCBLifecycleService API is ready for future integration
  - [x] Mark task as deferred in completion notes

## Task 10: Unit Testing (AC: All)
- [x] Create `apps/api/tests/unit/services/pcb-lifecycle.service.test.ts`
  - [x] Test all valid state transitions (Unflashed→Flashed, Flashed→Available, etc.)
  - [x] Test invalid transition rejection (Failed→Assigned should throw error)
  - [x] Test history entry creation (verify timestamp, fromState, toState, userId, userName)
  - [x] Test quarantine reason validation (should require reason for Quarantined state)
  - [x] Test reuse warning generation (Salvaged PCBs should generate warnings)
  - [x] Mock PCBRepository dependency
  - [x] Mock Prisma user queries
- [x] Create `apps/api/tests/unit/repositories/pcb.repository.test.ts`
  - [x] Test findByState returns correct PCBs
  - [x] Test findQuarantined filters by reason
  - [x] Test updateState appends to history correctly
  - [x] Test bulkUpdateState uses transaction
- [x] Create unit tests for validation schemas in `apps/api/tests/unit/schemas/`
- [x] Follow test organization structure [Source: architecture/testing-strategy.md:25-35]
- [x] Achieve >80% code coverage for lifecycle service and repository

## Task 11: Integration Testing (AC: All)
- [x] Create `apps/api/tests/integration/api/pcb-lifecycle.test.ts`
- [x] Set up test database with fixtures (PCBs in various states)
- [x] Test POST `/api/v1/pcbs/:id/transition` endpoint
  - [x] Test successful state transition returns 200 with updated PCB
  - [x] Test invalid transition (e.g., Failed→Assigned) returns 400
  - [x] Test PCB not found returns 404
  - [x] Test unauthorized request (no token) returns 401
  - [x] Test forbidden request (wrong role) returns 403
  - [x] Verify transition appends to history in database
  - [x] Verify userName is populated in history entry
- [x] Test POST `/api/v1/pcbs/bulk-transition` endpoint
  - [x] Test bulk success case (all valid transitions)
  - [x] Test mixed case (some valid, some invalid) - verify all-or-nothing behavior
  - [x] Test transaction rollback on error (database state unchanged)
  - [x] Verify response format: { successful: [], failed: [] }
- [x] Test GET `/api/v1/pcbs/:id/history` endpoint
  - [x] Returns complete history array ordered by timestamp
  - [x] Returns 404 if PCB not found
- [x] Test POST `/api/v1/pcbs/:id/quarantine` endpoint
  - [x] Test with reason succeeds
  - [x] Test without reason returns 400
  - [x] Verify quarantineReason field is set
- [x] Test GET `/api/v1/pcbs/quarantined?search=<term>` endpoint
  - [x] Returns quarantined PCBs matching search term
  - [x] Case-insensitive search works
- [x] Test GET `/api/v1/pcbs?status=Available` endpoint
  - [x] Filters by single status
  - [x] Filters by multiple statuses (if supported)
- [x] Test GET `/api/v1/pcbs/:id/warnings` endpoint
  - [x] Salvaged PCB returns warning with previous strap info
  - [x] Non-salvaged PCB returns no warning
- [x] Use test fixtures from `apps/api/tests/fixtures/` [Source: architecture/testing-strategy.md:34]
- [x] Clean up test data after each test suite
