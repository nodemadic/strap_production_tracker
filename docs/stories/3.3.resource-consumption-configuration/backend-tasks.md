# Backend Tasks

- [ ] **Task 1: Extend Workflow Step Schema for Resource Consumption** (AC: 1, 2, 5)
  - [ ] Update WorkflowStep interface in `packages/shared/src/types/workflow.ts` to include enhanced resource consumption configuration
  - [ ] Add support for conditional consumption rules (parameter-based and step-based)
  - [ ] Add support for formula-based consumption (e.g., quantity expressions, length calculations)
  - [ ] Update Prisma schema if needed for workflow steps JSON structure
  - [ ] Create Zod validation schemas for resource consumption rules in `apps/api/src/schemas/workflow.schema.ts`

- [ ] **Task 2: Create Resource Consumption Validation Service** (AC: 2, 3, 4, 5)
  - [ ] Create `apps/api/src/services/workflow-validation.service.ts` for consumption validation
  - [ ] Implement consumption preview calculation logic (total resources needed)
  - [ ] Implement bulk resource availability check before workflow execution
  - [ ] Implement formula evaluation engine for dynamic consumption calculations
  - [ ] Add validation for conditional consumption expressions
  - [ ] Integrate with existing inventory service for availability checks

- [ ] **Task 3: Enhance Workflow Service with Consumption Configuration** (AC: 1, 2, 5)
  - [ ] Update `apps/api/src/services/workflow.service.ts` to handle new consumption rules
  - [ ] Add methods for validating consumption configuration during workflow save
  - [ ] Implement consumption rule migration for existing workflows
  - [ ] Add consumption preview endpoint integration

- [ ] **Task 4: Add Resource Consumption Override Support** (AC: 6)
  - [ ] Update strap advancement logic in `apps/api/src/services/workflow.service.ts` or strap service
  - [ ] Add override parameter for actual vs planned consumption
  - [ ] Create audit trail for consumption overrides in inventory adjustments
  - [ ] Validate override values against available inventory

- [ ] **Task 5: Create Consumption Reporting Endpoints** (AC: 7)
  - [ ] Add consumption report endpoint to `apps/api/src/controllers/workflow.controller.ts`
  - [ ] Create service method to calculate planned vs actual consumption
  - [ ] Query inventory adjustments with consumption type and aggregate by workflow/strap
  - [ ] Return formatted report data with variance analysis

- [ ] **Task 6: Update Workflow API Endpoints** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [ ] Add POST `/workflows/:id/preview-consumption` endpoint in `apps/api/src/routes/v1/workflow.routes.ts`
  - [ ] Add POST `/workflows/:id/validate-resources` endpoint for bulk allocation check
  - [ ] Add GET `/workflows/:id/consumption-report` endpoint for analysis
  - [ ] Update existing workflow CRUD endpoints to handle new consumption configuration
  - [ ] Add proper validation middleware using Zod schemas

- [ ] **Task 7: Write Backend Unit Tests** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [ ] Test workflow validation service consumption calculations in `apps/api/tests/unit/services/workflow-validation.service.test.ts`
  - [ ] Test formula evaluation with various expressions
  - [ ] Test conditional consumption logic (parameter-based and step-based)
  - [ ] Test consumption override logic
  - [ ] Test bulk resource availability checks

- [ ] **Task 8: Write Backend Integration Tests** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [ ] Test consumption preview API in `apps/api/tests/integration/api/workflow.test.ts`
  - [ ] Test bulk resource validation API
  - [ ] Test consumption reporting API
  - [ ] Test workflow creation with complex consumption rules
  - [ ] Test consumption override during strap advancement
