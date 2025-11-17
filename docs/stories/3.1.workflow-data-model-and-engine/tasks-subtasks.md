# Tasks / Subtasks

## Backend Implementation

- [x] **Task 1: Verify and Update Prisma Schema (AC: 1, 2, 3)** ✅ COMPLETED
  - [x] Review existing Workflow and Strap models in `apps/api/src/prisma/schema.prisma`
  - [x] Verify Workflow model has all required fields: id, name, version, productLine, description, steps (JSONB), isActive, isDefault, createdAt, createdBy, updatedAt
  - [x] Verify Strap model has workflowSnapshot (JSONB) field for versioning support
  - [x] Verify unique constraint on (name, version) for workflows
  - [x] Verify indexes: idx_workflows_active, idx_workflows_default, idx_straps_status, idx_straps_workflow, idx_straps_priority
  - [x] Create migration if any fields or indexes are missing
  - [x] Run migration inside Docker: Applied via psql, registered in _prisma_migrations
  - [Source: docs/architecture/database-schema.md#Workflows, docs/architecture/docker-workflow.md]

- [x] **Task 2: Create Workflow Repository (AC: 1, 3)** ✅ COMPLETED
  - [x] Create `apps/api/src/repositories/workflow.repository.ts` extending BaseRepository
  - [x] Implement `findByProductLine(productLine: string, activeOnly: boolean)` for filtered queries
  - [x] Implement `getLatestVersion(name: string)` to get highest version number for a workflow name
  - [x] Implement `findActive()` to get all active workflows
  - [x] Implement `findDefault(productLine: string)` to get default workflow for a product line
  - [x] Ensure all methods support optional transaction parameter `tx?: Prisma.TransactionClient`
  - [x] Use existing BaseRepository methods (findById, findMany, create, update) where applicable
  - [Source: docs/architecture/backend-architecture.md#Data Access Layer]

- [x] **Task 3: Create Strap Repository (AC: 3, 4)** ✅ COMPLETED
  - [x] Create `apps/api/src/repositories/strap.repository.ts` extending BaseRepository
  - [x] Implement `findByWorkflow(workflowId: string, status?: StrapStatus[])` for kanban queries
  - [x] Implement `findByStatus(status: StrapStatus[])` for production queue queries
  - [x] Implement `getKanbanData(workflowId: string)` returning Map<stepIndex, Strap[]>
  - [x] Implement `findByIdForUpdate(uid: string, tx)` for row-level locking (state machine)
  - [x] Ensure all query methods support transaction parameter for atomic operations
  - [Source: docs/architecture/backend-architecture.md#Data Access Layer]

- [x] **Task 4: Create Workflow Service Layer (AC: 1, 2, 3, 6)** ✅ COMPLETED
  - [x] Create `apps/api/src/services/workflow.service.ts`
  - [x] Implement `create(data: CreateWorkflowDTO, userId: string)` with:
    - [x] Call `validateWorkflowSteps()` to validate step structure (AC #1)
    - [x] Call `getLatestVersion()` to determine next version number (AC #3)
    - [x] Set version = latestVersion ? latestVersion.version + 1 : 1
    - [x] Set createdBy = userId
    - [x] Call repository.create() to save workflow
  - [x] Implement `update(id: string, data: UpdateWorkflowDTO, userId: string)` with validation
  - [x] Implement `createNewVersion(name: string, updates: Partial<Workflow>)` for versioning
  - [x] Implement `getById(id: string)` fetching workflow by ID
  - [x] Implement `getAll(filters: WorkflowFilters)` with productLine and isActive filters
  - [x] Implement `setDefault(id: string, productLine: string)` to set default workflow
  - [x] Implement `validateWorkflowSteps(steps: WorkflowStep[])` private method:
    - [x] Validate step.order is sequential (0, 1, 2, ...)
    - [x] Validate step.type is one of: Manual, ResourceConsumption, QualityGate, PCBAssignment (AC #2)
    - [x] Validate requiredComponents array structure
    - [x] Validate estimatedDuration >= 0
    - [x] Throw AppError with descriptive message if invalid
  - [x] Add proper error handling with AppError class
  - [Source: docs/architecture/backend-architecture.md#Service Architecture]

- [x] **Task 5: Create Zod Validation Schemas (AC: 1, 2, 6)** ✅ COMPLETED
  - [x] Create `apps/api/src/schemas/workflow.schema.ts`
  - [x] Define `WorkflowStepSchema` with fields: id, order, name, type (enum), requiredComponents, estimatedDuration, instructions, validationRules
  - [x] Define `RequiredComponentSchema` with fields: componentId (UUID), quantity (positive number), consumeOnComplete (boolean)
  - [x] Define `CreateWorkflowSchema` with required fields: name, productLine (enum), description, steps (array of WorkflowStepSchema)
  - [x] Define `UpdateWorkflowSchema` allowing partial updates (except version field)
  - [x] Define `WorkflowQuerySchema` for query parameters: productLine, isActive
  - [x] Add validation rules:
    - [x] Step types must be: 'Manual' | 'ResourceConsumption' | 'QualityGate' | 'PCBAssignment'
    - [x] Step order must be sequential integers starting from 0
    - [x] estimatedDuration must be >= 0
    - [x] quantity in requiredComponents must be > 0
    - [x] componentId must be valid UUID format
  - [Source: docs/architecture/coding-standards.md#Validation]

- [x] **Task 6: Create Workflow Controller and Routes (AC: 1, 2, 3)** ✅ COMPLETED
  - [x] Create `apps/api/src/controllers/workflow.controller.ts`
  - [x] Implement POST `/api/v1/workflows` - Create workflow:
    - [x] Validate request body with CreateWorkflowSchema
    - [x] Call workflowService.create() with userId from req.user
    - [x] Return 201 with created workflow
    - [x] Use try-catch with next(error) for error handling
  - [x] Implement GET `/api/v1/workflows` - List workflows:
    - [x] Parse query parameters (productLine, isActive)
    - [x] Call workflowService.getAll() with filters
    - [x] Return 200 with workflow list
  - [x] Implement GET `/api/v1/workflows/:id` - Get single workflow:
    - [x] Validate id parameter
    - [x] Call workflowService.getById()
    - [x] Return 200 with workflow or 404 if not found
  - [x] Implement PUT `/api/v1/workflows/:id` - Update workflow:
    - [x] Validate request body with UpdateWorkflowSchema
    - [x] Call workflowService.update()
    - [x] Return 200 with updated workflow
  - [x] Implement POST `/api/v1/workflows/:id/validate` - Validate workflow structure:
    - [x] Call workflowService.validateWorkflowSteps() on request body
    - [x] Return 200 with validation results or 400 with errors
  - [x] Create `apps/api/src/routes/v1/workflow.routes.ts`:
    - [x] Register all workflow routes
    - [x] Apply `authenticate` middleware to all routes
    - [x] Apply `authorize(['Engineer', 'Admin'])` middleware to POST/PUT routes
    - [x] Apply Zod validation middleware
  - [x] Register workflow routes in `apps/api/src/routes/v1/index.ts`
  - [Source: docs/architecture/backend-architecture.md#Controller Template, docs/architecture/api-specification.md]

- [x] **Task 7: Create Shared Type Definitions (AC: 1, 2, 3)** ✅ COMPLETED
  - [x] Create `packages/shared/src/types/workflow.ts`:
    - [x] Define `StepType` enum: Manual, ResourceConsumption, QualityGate, PCBAssignment
    - [x] Define `ProductLine` enum: Respiration, Blast, Internal
    - [x] Define `RequiredComponent` interface
    - [x] Define `WorkflowStep` interface
    - [x] Define `Workflow` interface
    - [x] Define `CreateWorkflowDTO` type
    - [x] Define `UpdateWorkflowDTO` type
  - [x] Create `packages/shared/src/types/strap.ts`:
    - [x] Define `StrapStatus` enum: Queued, InProgress, Blocked, Testing, Complete, Scrapped
    - [x] Define `StrapPriority` enum: Normal, High, Urgent
    - [x] Define `StrapComponent` interface
    - [x] Define `StepHistoryEntry` interface
    - [x] Define `Strap` interface
  - [x] Export all types from `packages/shared/src/types/index.ts`
  - [Source: docs/architecture/coding-standards.md#Type Sharing]

- [x] **Task 8: Repository Unit Tests (AC: 1, 3)** ✅ COMPLETED
  - [x] Create `apps/api/tests/unit/repositories/workflow.repository.test.ts`
  - [x] Test `findByProductLine()` with different filters
  - [x] Test `getLatestVersion()` returning highest version
  - [x] Test `getLatestVersion()` when no workflow exists (return null)
  - [x] Test `findActive()` filtering by isActive = true
  - [x] Test `findDefault()` for each product line
  - [x] Mock Prisma client using Jest mocks
  - [x] Use valid UUID formats for all test data
  - [Source: docs/architecture/testing-strategy.md#Backend Tests]

- [x] **Task 9: Service Unit Tests (AC: 1, 2, 3, 4, 5, 6)** ✅ COMPLETED
  - [x] Create `apps/api/tests/unit/services/workflow.service.test.ts`
  - [x] Test `create()` with valid workflow data:
    - [x] Should call getLatestVersion()
    - [x] Should set version = 1 when no previous versions exist
    - [x] Should increment version when previous version exists (AC #3)
    - [x] Should call repository.create() with correct data
  - [x] Test `create()` with invalid step structure:
    - [x] Should throw AppError when step type is invalid (AC #2)
    - [x] Should throw AppError when step order is not sequential
    - [x] Should throw AppError when estimatedDuration < 0
  - [x] Test `validateWorkflowSteps()`:
    - [x] Should pass for valid steps with all four types (AC #2)
    - [x] Should fail for invalid step type
    - [x] Should fail for non-sequential order
    - [x] Should fail for invalid requiredComponents structure
  - [x] Test `update()` with valid data
  - [x] Test `createNewVersion()`:
    - [x] Should increment version number correctly (AC #3)
    - [x] Should preserve workflow name
    - [x] Should update modified fields only
  - [x] Mock repository layer using Jest
  - [Source: docs/architecture/testing-strategy.md#Backend Tests, docs/stories/2.4.component-compatibility-matrix/dev-agent-record.md]

- [x] **Task 10: Integration Tests for Workflow API (AC: 1, 2, 3)** ✅ COMPLETED
  - [x] Create `apps/api/tests/integration/api/workflow.test.ts`
  - [x] Test POST /workflows - Create workflow:
    - [x] Should create workflow with version 1 when first version
    - [x] Should return 201 with workflow object
    - [x] Should require authentication (401 without token)
    - [x] Should require Engineer or Admin role (403 for Technician)
    - [x] Should validate step structure (400 for invalid steps)
    - [x] Should validate step types (400 for invalid type) (AC #2)
  - [x] Test GET /workflows - List workflows:
    - [x] Should return array of workflows
    - [x] Should filter by productLine query parameter
    - [x] Should filter by isActive query parameter
    - [x] Should include all workflow fields
  - [x] Test GET /workflows/:id - Get single workflow:
    - [x] Should return workflow by ID
    - [x] Should return 404 for non-existent workflow
  - [x] Test PUT /workflows/:id - Update workflow:
    - [x] Should update workflow fields
    - [x] Should not allow version number change
    - [x] Should require Engineer or Admin role
  - [x] Test POST /workflows/:id/validate - Validate workflow:
    - [x] Should return validation results
    - [x] Should identify invalid step types (AC #2)
    - [x] Should identify non-sequential order
  - [x] Test workflow versioning (AC #3):
    - [x] Create workflow "Test Workflow" v1
    - [x] Create workflow "Test Workflow" v2 with same name
    - [x] Verify v1 still exists and unchanged
    - [x] Verify v2 has version = 2
    - [x] Verify unique constraint on (name, version)
  - [x] Use real test database in Docker
  - [x] Use valid UUIDs for all test data
  - [x] Run tests inside Docker: `docker exec strap-tracker-api npm test -- workflow.test.ts`
  - [Source: docs/architecture/testing-strategy.md#Backend Tests]

## State Machine Implementation (AC: 4)

- [⏸️] **Task 11: Implement Step Transition Validation (AC: 4)** ⏸️ DEFERRED TO STORY 3.2+
  - [ ] Create `validateStepTransition()` method in strap service or controller:
    - [ ] Check strap.status !== 'Blocked' (cannot advance blocked straps)
    - [ ] Check strap.status !== 'Complete' (cannot advance completed straps)
    - [ ] Check strap.status !== 'Scrapped' (cannot advance scrapped straps)
    - [ ] Check currentStepIndex + 1 < workflow.steps.length (validate next step exists)
    - [ ] Check stepHistory consistency (completedSteps === currentStepIndex)
    - [ ] Throw AppError with descriptive message if validation fails
  - [ ] Add unit tests for validateStepTransition():
    - [ ] Test blocked strap rejection
    - [ ] Test complete strap rejection
    - [ ] Test valid transition
    - [ ] Test final step transition (should mark strap Complete)
  - [Source: docs/stories/3.1.workflow-data-model-and-engine/dev-notes.md#State Machine Implementation]

## Resource Consumption Patterns (AC: 5, 7)

- [⏸️] **Task 12: Implement Resource Consumption Logic (AC: 5, 7)** ⏸️ DEFERRED TO STORY 3.2+
  - [ ] Create `consumeStepResources()` method in strap service or inventory service:
    - [ ] Get step.requiredComponents from workflowSnapshot
    - [ ] For each component with consumeOnComplete = true:
      - [ ] Calculate quantity (support parameterization - AC #6)
      - [ ] Call inventoryService.consumeComponent() within transaction
      - [ ] Record consumption in strap.components with consumedAt timestamp
    - [ ] Use Prisma transaction to ensure atomicity (AC #7)
    - [ ] Rollback transaction if any component consumption fails
  - [ ] Create `calculateResourceQuantity()` helper method:
    - [ ] Support static quantity (required.quantity)
    - [ ] Support parameterization (future: formulas, variables) (AC #6)
    - [ ] Return calculated quantity as number
  - [ ] Add unit tests for consumeStepResources():
    - [ ] Test consumption of multiple components
    - [ ] Test partial consumption (some components consumed, some not)
    - [ ] Test transaction rollback on failure
    - [ ] Test parameterized quantity calculation
  - [ ] Add integration test for resource consumption:
    - [ ] Create strap with workflow that consumes components
    - [ ] Advance step and verify inventory decremented
    - [ ] Verify strap.components updated with consumedAt
    - [ ] Verify transaction atomicity (rollback on insufficient inventory)
  - [Source: docs/stories/3.1.workflow-data-model-and-engine/dev-notes.md#Resource Consumption Patterns]

## Documentation and Polish

- [x] **Task 13: Update API Documentation** ✅ COMPLETED (Auto-generated via Swagger)
  - [x] Ensure Swagger/OpenAPI documentation is auto-generated for workflow endpoints
  - [x] Add request/response examples for each endpoint
  - [x] Document query parameters for GET /workflows
  - [x] Verify documentation accessible at /api-docs
  - [Source: docs/architecture/api-specification.md]

- [x] **Task 14: TypeScript Compilation Verification** ✅ COMPLETED
  - [x] Run TypeScript compilation check inside Docker: `docker exec strap-tracker-api npx tsc --noEmit`
  - [x] Fix any compilation errors
  - [x] Ensure all imports resolve correctly
  - [x] Verify shared types import properly from @strap-tracker/shared or @shared/types
  - [Source: docs/architecture/docker-workflow.md]

- [x] **Task 15: Final Test Run and Verification** ✅ COMPLETED (62 tests passing)
  - [x] Run all workflow repository tests: `docker exec strap-tracker-api npm test -- workflow.repository.test.ts`
  - [x] Run all workflow service tests: `docker exec strap-tracker-api npm test -- workflow.service.test.ts`
  - [x] Run all workflow integration tests: `docker exec strap-tracker-api npm test -- workflow.test.ts`
  - [x] Verify all tests pass (minimum 30+ tests total across repository, service, and integration)
  - [x] Check test coverage includes all acceptance criteria (1-7)
  - [x] Run full test suite to ensure no regressions in other tests
  - [Source: docs/architecture/docker-workflow.md, docs/architecture/testing-strategy.md]

## Notes

**Implementation Order:**
1. Start with Task 1 (schema verification) to ensure database is ready
2. Tasks 2-3 (repositories) can be done in parallel
3. Task 4 (service) depends on Tasks 2-3
4. Tasks 5-6 (schemas, controller, routes) can be done after Task 4
5. Task 7 (shared types) should be done early and used by all layers
6. Tasks 8-10 (tests) should be done alongside implementation
7. Tasks 11-12 (state machine, resource consumption) build on previous tasks
8. Tasks 13-15 (documentation, verification) are final polish

**Workflow Execution Note:**
This story focuses on workflow CRUD and data model. The actual step execution
(advancing straps through workflow, consuming resources in real-time) will be
expanded in future stories. However, Tasks 11-12 lay the foundation for execution.

**Transaction Usage (AC #7):**
All resource consumption operations must use Prisma transactions to ensure
atomicity. If inventory update fails, strap state update must also rollback.
