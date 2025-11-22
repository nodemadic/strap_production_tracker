# Epic 4: Production Kanban & Execution

**Goal:** Build the visual production kanban board where straps progress through workflow steps via drag-and-drop interactions, with real-time updates, PCB assignment at the appropriate stage, inline conflict resolution, and complete production tracking from start to finish.

## Story 4.1: Kanban Board Interface

As a technician,
I want a visual kanban board showing all straps in production,
so that I can see status and progress work via drag-and-drop.

**Acceptance Criteria:**
1. Kanban board displays columns for each workflow step
2. Strap cards show: UID, product type, assigned components, current duration
3. Drag-and-drop moves straps between workflow steps
4. Real-time updates via WebSocket when others make changes
5. Color coding indicates status (normal, blocked, urgent)
6. Filtering by product type, date range, or assigned user
7. Board layout customization saved per user

## Story 4.2: Strap Creation and Initialization

As an engineer,
I want to create new straps with defined workflows,
so that production can begin with proper tracking.

**Acceptance Criteria:**
1. Strap creation form selects workflow and initial parameters
2. Unique strap UID generated automatically
3. Component pre-allocation (except PCBs) based on workflow
4. Batch strap creation for multiple units
5. Creation validates inventory availability
6. Initial status set to first workflow step
7. Creation history tracked with timestamp and creator

## Story 4.3: PCB Assignment at Production Stage

As a technician,
I want to assign PCBs at the correct workflow step,
so that PCBs aren't allocated until needed.

**Acceptance Criteria:**
1. PCB assignment triggered only at designated workflow steps
2. Available PCB list filtered by compatibility with strap components
3. PCB serial number entry with auto-complete
4. Conflict detection if PCB previously used
5. Inline prompt to mark old strap as scrapped without page change
6. Assignment history shows PCB-strap relationships
7. Bulk PCB assignment for batch operations

## Story 4.4: Production Step Execution

As a technician,
I want to execute workflow steps with automatic updates,
so that progress tracking and inventory happen seamlessly.

**Acceptance Criteria:**
1. Step completion triggers automatic resource consumption
2. Step timer tracks duration for analytics
3. Step notes capture issues or observations
4. Blocked status with reason when step can't proceed
5. Skip capability (with authorization) for exceptional cases
6. Step undo/rollback within time window
7. Step completion notifications to relevant users

## Story 4.5: Strap Completion and Inventory Entry

As a technician,
I want to complete strap production and add to finished inventory,
so that straps become available for order fulfillment.

**Acceptance Criteria:**
1. Final workflow step marks strap as complete
2. Quality check confirmation before inventory entry
3. Automatic addition to finished goods inventory
4. Serial number and component list recorded
5. Completion triggers availability for order allocation
6. Completion metrics updated for reporting
7. Option to quarantine if quality issues found

## Story 4.6: Scrap and Salvage Operations

As an engineer,
I want to scrap defective straps and salvage PCBs,
so that PCBs can be reused and inventory stays accurate.

**Acceptance Criteria:**
1. Scrap operation with reason selection
2. Prompt for PCB salvage during scrap operation
3. Salvaged PCB returns to available pool with history
4. Component recovery options for other reusable parts
5. Scrap metrics tracked for quality analysis
6. Bulk scrap operation for multiple units
7. Scrap reversal within time window for errors

## Story 4.9: Development Environment UX Improvements

As a developer,
I want persistent auth state during hot refresh and improved development workflow,
so that I can rapidly iterate on frontend changes without constant re-authentication.

**Acceptance Criteria:**
1. Auth state persists through hot refresh in development mode only
2. Production security model remains unchanged (no localStorage tokens in prod)
3. Development environment clearly indicated with visual badge/indicator
4. Hot refresh preserves Zustand store state for auth during development
5. sessionStorage used for dev persistence (cleared on browser close)
6. Environment detection works correctly across Docker and local environments
7. Documentation updated with development workflow best practices
