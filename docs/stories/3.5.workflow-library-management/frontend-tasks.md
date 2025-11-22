# Frontend Tasks

- [ ] Task 7: Extend Workflow Service Client (AC: All)
  - [ ] 7.1: Add `getWorkflowLibrary(filters)` method to workflowService.ts
  - [ ] 7.2: Add `archiveWorkflow(id)` method
  - [ ] 7.3: Add `publishWorkflow(id)` method
  - [ ] 7.4: Add `getVersionHistory(id)` method
  - [ ] 7.5: Add `rollbackWorkflow(id, targetVersion)` method
  - [ ] 7.6: Add `exportWorkflow(id)` method (download as JSON file)
  - [ ] 7.7: Add `importWorkflow(file)` method (upload JSON file)
  - [ ] 7.8: Add `getAnalytics(id, timeRange?)` method
  - [ ] 7.9: Add `searchByComponent(componentId)` method

- [ ] Task 8: Extend Workflow Store for Library Management (AC: 1, 3)
  - [ ] 8.1: Add `workflowLibrary` state to workflowStore
  - [ ] 8.2: Add `libraryFilters` state (productLine, status, searchQuery)
  - [ ] 8.3: Implement `loadWorkflowLibrary()` action
  - [ ] 8.4: Implement `archiveWorkflow()` optimistic update
  - [ ] 8.5: Implement `publishWorkflow()` optimistic update
  - [ ] 8.6: Add library filter actions

- [ ] Task 9: Create Workflow Library Page Component (AC: 1, 3, 4)
  - [ ] 9.1: Create `WorkflowLibrary.tsx` page with Material-UI DataGrid
  - [ ] 9.2: Add product line filter tabs (Respiration, Blast, Internal, All)
  - [ ] 9.3: Add status filter chips (Draft, Published, Archived)
  - [ ] 9.4: Add search bar for workflow name/description search
  - [ ] 9.5: Implement workflow row actions menu (View, Edit, Archive, Export, Analytics)
  - [ ] 9.6: Add Import Workflow button with file upload dialog

- [ ] Task 10: Implement Workflow Version History Component (AC: 2)
  - [ ] 10.1: Create `WorkflowVersionHistory.tsx` dialog component
  - [ ] 10.2: Display version timeline with change dates and authors
  - [ ] 10.3: Add version comparison view (side-by-side JSON diff showing changes between versions)
  - [ ] 10.4: Implement rollback confirmation dialog with version details
  - [ ] 10.5: Integrate with workflow service for version operations
  - [ ] 10.6: Handle authorization errors when user cannot rollback

- [ ] Task 11: Create Workflow Analytics Dashboard Component (AC: 5)
  - [ ] 11.1: Create `WorkflowAnalytics.tsx` component with Recharts library
  - [ ] 11.2: Display usage frequency chart (bar chart of strap count per workflow)
  - [ ] 11.3: Display success rate metrics (pie chart or gauge)
  - [ ] 11.4: Show in-progress straps count per workflow
  - [ ] 11.5: Add time-range filter dropdown for analytics (last 30/60/90 days, all time)

- [ ] Task 12: Add Workflow Documentation Editor (AC: 7)
  - [ ] 12.1: Add documentation field to workflow form in WorkflowBuilder
  - [ ] 12.2: Use markdown editor for documentation (simple textarea with markdown preview)
  - [ ] 12.3: Display documentation in workflow preview/view mode with markdown rendering
  - [ ] 12.4: Include documentation in export format

- [ ] Task 13: Implement Import/Export UI (AC: 6)
  - [ ] 13.1: Create export button that downloads workflow as JSON file with WorkflowExport format
  - [ ] 13.2: Create import dialog with file upload and validation feedback
  - [ ] 13.3: Display import preview showing workflow details before confirming
  - [ ] 13.4: Handle import errors with clear user feedback (invalid format, security issues)
  - [ ] 13.5: Support bulk export (multiple workflows as single JSON array file)

- [ ] Task 14: Add Frontend Tests (AC: All)
  - [ ] 14.1: Unit tests for workflowStore library actions
  - [ ] 14.2: Unit tests for workflow service client methods
  - [ ] 14.3: Integration tests for WorkflowLibrary page
  - [ ] 14.4: Integration tests for version history component
  - [ ] 14.5: Integration tests for analytics dashboard with time-range filtering
  - [ ] 14.6: Test error handling for unauthorized operations
