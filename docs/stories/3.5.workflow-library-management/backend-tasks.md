# Backend Tasks

- [ ] Task 1: Add Workflow Schema Extensions (AC: 3, 7)
  - [ ] 1.1: Add `status` field to Workflow schema with enum: 'Draft', 'Published', 'Archived'
  - [ ] 1.2: Add `documentation` field to Workflow schema for notes/instructions (TEXT)
  - [ ] 1.3: Add `tags` field to Workflow schema for additional categorization (JSONB array)
  - [ ] 1.4: Update shared workflow types in `packages/shared/src/types/workflow.ts` to include new fields
  - [ ] 1.5: Update Prisma schema in `apps/api/src/prisma/schema.prisma` to add new fields
  - [ ] 1.6: Create database migration for new fields with indexes on `status` and GIN index on `tags`

- [ ] Task 2: Extend Workflow Service with Library Features (AC: 1, 2, 3, 4, 5)
  - [ ] 2.1: Implement `getWorkflowLibrary()` with filtering by productLine, status (draft/published/archived), and search
  - [ ] 2.2: Implement `archiveWorkflow(id, userId)` to soft-delete by setting `isActive = false` and `status = 'Archived'` (verify user is Engineer/Admin)
  - [ ] 2.3: Implement `publishWorkflow(id, userId)` to validate and mark workflow as published (verify user is Engineer/Admin and workflow creator or Admin)
  - [ ] 2.4: Implement `getWorkflowVersionHistory(name)` to retrieve all versions of a workflow by name
  - [ ] 2.5: Implement `rollbackWorkflow(id, targetVersion, userId)` to create new version from previous version (verify user permissions)
  - [ ] 2.6: Implement `exportWorkflow(id)` to serialize workflow to WorkflowExport JSON format
  - [ ] 2.7: Implement `importWorkflow(data, userId)` to deserialize and validate workflow JSON with security checks
  - [ ] 2.8: Implement `getWorkflowAnalytics(id, timeRange?)` to compute usage frequency and success rate from straps data with optional time filtering
  - [ ] 2.9: Implement `searchWorkflowsByComponent(componentId)` to find workflows using specific components

- [ ] Task 3: Extend Workflow API with Library Management Endpoints (AC: 1, 2, 3, 4, 5, 6)
  - [ ] 3.1: Add GET `/workflows/library` endpoint with filtering by product line, status, and search query (requires Engineer/Admin role)
  - [ ] 3.2: Implement workflow archive endpoint PATCH `/workflows/:id/archive` (requires Engineer/Admin role)
  - [ ] 3.3: Implement workflow publish endpoint POST `/workflows/:id/publish` (requires Engineer/Admin role, validate ownership)
  - [ ] 3.4: Add workflow history endpoint GET `/workflows/:id/versions` to retrieve version history (requires Engineer/Admin role)
  - [ ] 3.5: Implement workflow rollback endpoint POST `/workflows/:id/rollback/:version` (requires Engineer/Admin role, validate ownership)
  - [ ] 3.6: Add workflow export endpoint GET `/workflows/:id/export` returning WorkflowExport JSON (requires Engineer/Admin role)
  - [ ] 3.7: Add workflow import endpoint POST `/workflows/import` accepting workflow JSON with validation (requires Engineer/Admin role)
  - [ ] 3.8: Add workflow analytics endpoint GET `/workflows/:id/analytics` with optional timeRange query param (requires Engineer/Admin role)
  - [ ] 3.9: Add component search endpoint POST `/workflows/search` for finding workflows by component (requires Engineer/Admin role)

- [ ] Task 4: Add Zod Validation Schemas (AC: 6, 7)
  - [ ] 4.1: Add Zod schema for WorkflowLibraryFilters
  - [ ] 4.2: Add Zod schema for WorkflowExport format validation
  - [ ] 4.3: Add Zod schema for WorkflowImport with security validation (reject suspicious JSONB content)
  - [ ] 4.4: Add Zod schema for workflow status transitions
  - [ ] 4.5: Add Zod schema for analytics time range parameters

- [ ] Task 5: Implement Workflow Search and Analytics Service (AC: 4, 5)
  - [ ] 5.1: Implement full-text search on workflow name and description
  - [ ] 5.2: Implement component-based search (find workflows using specific components)
  - [ ] 5.3: Implement analytics calculation: count straps using each workflow
  - [ ] 5.4: Implement success rate calculation: completed straps / total straps per workflow
  - [ ] 5.5: Add caching for analytics results (use Redis if available)
  - [ ] 5.6: Implement time-range filtering for analytics (last 30/60/90 days)

- [ ] Task 6: Add Integration Tests for Library API (AC: All)
  - [ ] 6.1: Test workflow library retrieval with various filters
  - [ ] 6.2: Test workflow archive/publish status transitions
  - [ ] 6.3: Test workflow archive/publish authorization (only workflow owner or Admin can publish/archive)
  - [ ] 6.4: Test workflow version history and rollback
  - [ ] 6.5: Test workflow rollback authorization (only workflow owner or Admin can rollback)
  - [ ] 6.6: Test workflow search functionality
  - [ ] 6.7: Test workflow export/import round-trip
  - [ ] 6.8: Test import validation rejects malicious JSON
  - [ ] 6.9: Test import validation rejects invalid workflow structure
  - [ ] 6.10: Test rollback to non-existent version returns 404
  - [ ] 6.11: Test workflow analytics calculations
  - [ ] 6.12: Test analytics with time-range filtering
  - [ ] 6.13: Test authentication required for all endpoints
