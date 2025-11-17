# Tasks / Subtasks

- [x] Task 1: Define Shared Types and Schemas (AC: All)
  - [x] Create packages/shared/src/types/strap.ts with StrapCreate interface
  - [x] Add StrapCreateBatch interface
  - [x] Add StrapComponent interface with componentId, quantity, consumedAt fields
  - [x] Add StrapStatus enum ('Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped')
  - [x] Add StrapPriority enum ('Normal', 'High', 'Urgent')
  - [x] Ensure types match data-models.md Strap interface exactly
  - [x] Create packages/shared/src/schemas/strap.schema.ts with Zod validation schemas
  - [x] Export StrapCreateSchema for strap creation request validation
  - [x] Export StrapCreateBatchSchema for batch creation request validation
  - [x] Share schemas between frontend form validation and backend request validation

- [x] Task 2: Create Strap Repository Layer (AC: All)
  - [x] Create strap.repository.ts extending BaseRepository in apps/api/src/repositories/
  - [x] Implement findByUid() method for unique lookups
  - [x] Implement findByWorkflow() method with filtering by status
  - [x] Implement getMaxUid() method for UID generation
  - [x] Implement createWithTransaction() method supporting Prisma transaction client
  - [x] Add proper TypeScript types for all repository methods

- [x] Task 3: Create Strap Service Layer (AC: 1, 2, 3, 5, 6, 7)
  - [x] Create strap.service.ts with StrapService class in apps/api/src/services/
  - [x] Implement create() method with transaction support
  - [x] Implement generateUID() method querying max UID and incrementing
  - [x] Implement validateWorkflowAndInventory() helper method
  - [x] Implement preAllocateComponents() method extracting from workflow snapshot
  - [x] Use StrapRepository for all database operations
  - [x] Add error handling for duplicate UIDs, invalid workflows, insufficient inventory

- [x] Task 4: Create Strap Controller with API Endpoints (AC: 1, 2, 3, 5, 6, 7)
  - [x] Create strap.controller.ts in apps/api/src/controllers/ following controller template pattern
  - [x] Inject StrapService, WorkflowService, InventoryService, WebSocketManager dependencies
  - [x] Implement POST /straps endpoint (create method)
  - [x] Import and use StrapCreateSchema from packages/shared/src/schemas/strap.schema.ts for request validation
  - [x] Generate unique strap UID using format "STR-{YYYY}-{###}" with auto-increment
  - [x] Validate workflow exists and is active via WorkflowService
  - [x] Check inventory availability for workflow step 0 components using InventoryService.checkAvailability()
  - [x] Pre-allocate non-PCB components from workflow step definitions to strap.components array
  - [x] Set initial status to 'Queued' and currentStepIndex to 0
  - [x] Store workflow snapshot in workflowSnapshot field for immutability
  - [x] Set createdBy field to req.user.id for audit trail (startedAt and updatedAt set automatically)
  - [x] Return error if insufficient inventory with specific missing components list
  - [x] Broadcast WebSocket event 'strap.created' to workflow room subscribers
  - [x] Pass all errors to next(error) for centralized error handling

- [x] Task 5: Implement Batch Strap Creation Endpoint (AC: 4, 5)
  - [x] Add POST /straps/batch endpoint (createBatch method) in strap.controller.ts
  - [x] Import and use StrapCreateBatchSchema from packages/shared/src/schemas/strap.schema.ts
  - [x] Wrap batch operation in database transaction for atomicity
  - [x] Validate total inventory availability for all straps in batch BEFORE creating any
  - [x] If inventory validation fails, return 400 error with missing components (no transaction needed)
  - [x] Generate sequential unique UIDs for batch within transaction
  - [x] Create all straps within single transaction
  - [x] If ANY strap creation fails during transaction, rollback ALL and return 500 error
  - [x] Broadcast batch creation event via WebSocket after successful transaction commit

- [x] Task 6: Create API Routes Configuration (AC: All)
  - [x] Create strap.routes.ts in apps/api/src/routes/v1/
  - [x] Import StrapController and instantiate with required dependencies
  - [x] Register POST /straps endpoint mapped to controller.create method
  - [x] Register POST /straps/batch endpoint mapped to controller.createBatch method
  - [x] Apply authenticate middleware to all strap routes
  - [x] Export strap router for registration in main router
  - [x] Register strap router in apps/api/src/routes/v1/index.ts with '/straps' prefix

- [x] Task 7: Create Frontend Strap Service (AC: All)
  - [x] Create strapService.ts in apps/web/src/services/api/
  - [x] Implement create(payload: StrapCreate): Promise<Strap> method
  - [x] Implement createBatch(workflowId, quantity, params): Promise<BatchResult> method
  - [x] Add proper error handling and error notification triggers
  - [x] Use apiClient with automatic auth token injection

- [x] Task 8: Integrate with Kanban Store (AC: 6)
  - [x] Update kanbanStore.ts to handle strap.created WebSocket events
  - [x] Add new strap to column 0 (first workflow step) in kanbanStore.columns Map
  - [x] Update kanbanStore.straps Map with new strap data
  - [x] Implement optimistic UI update before API response
  - [x] Add reconciliation logic: on API error after optimistic update, remove strap from Maps and show retry option
  - [x] Sort straps in column by priority then startedAt timestamp

- [x] Task 9: Build Strap Creation Frontend Form (AC: 1, 3)
  - [x] Create StrapCreateForm.tsx component in apps/web/src/components/production/
  - [x] Add workflow selector dropdown populated from WorkflowService.getActive()
  - [x] Add priority selector (Normal, High, Urgent)
  - [x] Add optional order association dropdown
  - [x] Add production notes textarea
  - [x] Display component requirements from selected workflow step 0
  - [x] Show real-time inventory availability with color coding (green=available, red=insufficient)
  - [x] Use React Hook Form for form state management
  - [x] Import and use StrapCreateSchema from packages/shared/src/schemas/strap.schema.ts for form validation
  - [x] Disable submit button if insufficient inventory
  - [x] Create isCreating boolean state for loading indicator
  - [x] Disable form inputs and submit button while isCreating is true
  - [x] Show CircularProgress spinner on submit button when loading

- [x] Task 10: Build Batch Creation Dialog (AC: 4, 5)
  - [x] Create BatchStrapCreateDialog.tsx component as Material-UI dialog
  - [x] Add quantity input with validation (min 1, max 100)
  - [x] Import and use StrapCreateBatchSchema from packages/shared/src/schemas/strap.schema.ts
  - [x] Calculate and display total component requirements for batch
  - [x] Show inventory sufficiency indicator for batch quantity
  - [x] Implement progress indicator showing batch creation status
  - [x] Display success/failure summary after batch completion
  - [x] Allow retry for failed items in batch

- [x] Task 11: Unit Testing - Backend (AC: All)
  - [x] Create apps/api/tests/unit/services/strap.service.test.ts
  - [x] Test generateUID() with various existing UID scenarios
  - [x] Test create() with valid workflow and sufficient inventory
  - [x] Test create() rejection when workflow inactive
  - [x] Test create() rejection when insufficient inventory
  - [x] Test preAllocateComponents() correctly extracts from workflow
  - [x] Mock StrapRepository, WorkflowService, InventoryService dependencies
  - [x] Use Jest for testing framework

- [x] Task 12: Unit Testing - Frontend (AC: 1, 3, 4)
  - [x] Create apps/web/tests/unit/components/StrapCreateForm.test.tsx
  - [x] Test form validation with Zod schema
  - [x] Test workflow selection triggers component display update
  - [x] Test submit button disabled when inventory insufficient
  - [x] Test successful form submission calls strapService.create()
  - [x] Test error handling displays error notification
  - [x] Use Vitest and React Testing Library

- [x] Task 13: Integration Testing - API (AC: 1, 2, 3, 5, 6, 7)
  - [x] Create apps/api/tests/integration/api/strap-creation.test.ts
  - [x] Test POST /straps creates strap with valid workflow
  - [x] Test UID uniqueness constraint
  - [x] Test inventory validation rejects insufficient stock
  - [x] Test workflow snapshot immutability (changing workflow doesn't affect existing straps)
  - [x] Test batch creation endpoint with various quantities
  - [x] Test transaction rollback on batch partial failure
  - [x] Use test database with fixtures for workflows and components
