# Tasks / Subtasks - Story 5.5: Workflow Versioning and Copying

## Task 1: Enhance Workflow Update Logic for Published Workflows (AC: 1)

- [x] 1.1 Modify `WorkflowCrudService.update()` to check workflow status before update
- [x] 1.2 If status is "Published": set current version status to 'Archived' and create new version as Draft
- [x] 1.3 If status is "Draft": update in place (existing behavior)
- [x] 1.4 Add `updatePublishedWorkflow()` method to handle version increment and status transition
- [x] 1.5 Use existing `workflowRepository.update()` to set original workflow status to 'Archived'

## Task 2: Implement Copy Workflow Endpoint (AC: 4, 5)

- [x] 2.1 Create `POST /api/v1/workflows/:id/copy` endpoint in `workflow.routes.ts`
- [x] 2.2 Add `copyWorkflow()` method to `workflow-crud.service.ts`
- [x] 2.3 Deep copy all workflow fields: steps, resource consumption, sizeConfiguration, documentation, tags
- [x] 2.4 Set copied workflow: version=1, status=Draft, description includes "Copied from {name} v{version}"
- [x] 2.5 Add Zod schema validation for copy request body (name required, optional productLineId)
- [x] 2.6 Add controller method in `workflow-crud.controller.ts`

## Task 3: Enhance Version History Endpoint (AC: 6)

- [x] 3.1 Update `GET /api/v1/workflows/:id/versions` endpoint response
- [x] 3.2 Ensure `WorkflowVersionService.getVersionHistory()` returns all versions with dates
- [x] 3.3 Include change summary/description for each version
- [x] 3.4 Add `updatedBy` user info to version history response

## Task 4: Implement Version Comparison Endpoint (AC: 7)

- [x] 4.1 Create `GET /api/v1/workflows/:id/compare/:otherId` endpoint
- [x] 4.2 Add `compareWorkflowVersions()` method to `workflow-version.service.ts`
- [x] 4.3 Calculate differences between two workflow versions:
  - Step differences (added, removed, modified)
  - Resource consumption changes
  - Configuration changes
- [x] 4.4 Return structured comparison response with changeType enum
- [x] 4.5 Add controller method in `workflow-version.controller.ts`

## Task 5: Frontend - Copy Workflow UI (AC: 4, 5)

- [x] 5.1 Add "Copy Workflow" button to workflow list and detail views
- [x] 5.2 Create `CopyWorkflowDialog` component with name input and optional product line selection
- [x] 5.3 Add `copyWorkflow()` function to `workflowService.ts`
- [x] 5.4 Handle success/error states and navigation to new workflow

## Task 6: Frontend - Version History Panel (AC: 6)

- [x] 6.1 Create `WorkflowVersionHistory` component for workflow detail page
- [x] 6.2 Display timeline of all versions with status indicators
- [x] 6.3 Add version badges to workflow cards/headers showing current version
- [x] 6.4 Implement collapsible history panel UI

## Task 7: Frontend - Version Comparison View (AC: 7)

- [x] 7.1 Create `WorkflowComparisonView` component
- [x] 7.2 Implement side-by-side diff visualization for workflow steps
- [x] 7.3 Highlight differences (added=green, removed=red, modified=yellow)
- [x] 7.4 Add resource consumption diff section
- [x] 7.5 Create version selector dropdowns for comparison

## Task 8: Unit Tests - Backend

- [x] 8.1 Test `updatePublishedWorkflow()` creates new version and archives original
- [x] 8.2 Test Draft updates remain in place
- [x] 8.3 Test `copyWorkflow()` deep copies all fields correctly
- [x] 8.4 Test version history returns all versions in order
- [x] 8.5 Test comparison endpoint returns accurate diffs

## Task 9: Integration Tests - API

- [x] 9.1 Test full workflow update lifecycle (Draft -> Publish -> Update -> New Version)
- [x] 9.2 Test copy workflow creates independent workflow
- [x] 9.3 Test in-progress straps unaffected by new workflow versions
- [x] 9.4 Test version comparison with various difference types

## Task 10: Manual Frontend Testing

- [x] 10.1 Verify Copy Workflow dialog opens and validates input
- [x] 10.2 Verify version history panel displays correctly
- [x] 10.3 Verify comparison view renders diff data accurately

**Note:** Clickpath document created at `clickpath.md` with comprehensive test cases covering all acceptance criteria.
