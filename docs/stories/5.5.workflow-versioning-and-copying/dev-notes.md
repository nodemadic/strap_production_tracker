# Dev Notes - Story 5.5: Workflow Versioning and Copying

## Previous Story Insights

- Story 5.4 (Product Line Management) established the ProductLine entity that workflows reference
- Workflows already have `productLine` field and version/status fields from Story 3.x implementation
- The `workflowSnapshot` mechanism for straps already exists and ensures in-progress straps remain isolated

---

## Data Models

### Workflow Model
[Source: docs/architecture/data-models.md#Workflow]

The Workflow model already has the required versioning fields:
```typescript
interface Workflow {
  id: string;
  name: string;
  version: number;
  productLineId: string;
  steps: WorkflowStep[];
  status: 'Draft' | 'Published' | 'Archived';
  // ... other fields
}
```

**Unique constraint**: `@@unique([name, version])` ensures version uniqueness per workflow name.

**Versioning Behavior** (from architecture docs):
- Updating a Draft workflow modifies in place (no new version)
- Updating a Published workflow creates a new version (original archived)
- In-progress straps remain on their original workflow version (via workflowSnapshot)
- Copy workflow creates a new workflow with version 1 and Draft status

### Strap Model - workflowSnapshot
[Source: apps/api/src/prisma/schema.prisma]

```prisma
model Strap {
  workflowId       String  @map("workflow_id")
  workflowVersion  Int     @map("workflow_version")
  workflowSnapshot Json    @map("workflow_snapshot")  // Frozen copy at strap creation
  // ...
}
```

The `workflowSnapshot` ensures AC #2 (In-Progress Strap Isolation) is already satisfied by the existing architecture.

---

## API Specifications

[Source: docs/architecture/api-specification.md#Workflows]

### Existing Endpoints to Enhance

- `PUT /api/v1/workflows/:id` - Update workflow (creates new version if published)
- `GET /api/v1/workflows/:id/versions` - Get version history

### New Endpoints to Implement

**Copy Workflow:**
- `POST /api/v1/workflows/:id/copy`
- Request Body: `{ name: string, productLineId?: string }`
- Response: New workflow object (201)
- Authorization: Engineer, Admin

**Compare Versions:**
- `GET /api/v1/workflows/:id/compare/:otherId`
- Response: Comparison object with differences array
- Authorization: Engineer, Admin

---

## File Locations

[Source: docs/architecture/source-tree.md]

### Backend Files

| File Path | Action | Description |
|-----------|--------|-------------|
| `apps/api/src/services/workflow/workflow-crud.service.ts` | Modify | Add copy and versioned update logic |
| `apps/api/src/services/workflow/workflow-version.service.ts` | Modify | Add comparison method |
| `apps/api/src/controllers/workflow/workflow-crud.controller.ts` | Modify | Add copy endpoint handler |
| `apps/api/src/controllers/workflow/workflow-version.controller.ts` | Modify | Add comparison endpoint handler |
| `apps/api/src/routes/v1/workflow.routes.ts` | Modify | Add new routes |
| `apps/api/src/schemas/workflow.schema.ts` | Modify | Add copy request schema |

### Frontend Files

| File Path | Action | Description |
|-----------|--------|-------------|
| `apps/web/src/components/workflow/CopyWorkflowDialog.tsx` | Create | Copy dialog component |
| `apps/web/src/components/workflow/WorkflowVersionHistory.tsx` | Create | Version history panel |
| `apps/web/src/components/workflow/WorkflowComparisonView.tsx` | Create | Side-by-side comparison |
| `apps/web/src/services/api/workflowService.ts` | Modify | Add `copyWorkflow()` and `compareVersions()` methods (see note below) |
| `apps/web/src/hooks/useWorkflowVersions.ts` | Create | React Query hooks for versioning |

**Note on `workflowService.ts`:** The existing service already has `duplicateWorkflow()` and `getVersionHistory()`. Add these NEW methods:
- `copyWorkflow(id, name, productLineId?)` → `POST /:id/copy` (different from existing `duplicateWorkflow`)
- `compareVersions(id1, id2)` → `GET /:id/compare/:otherId`

### Shared Types

| File Path | Action | Description |
|-----------|--------|-------------|
| `packages/shared/src/types/workflow.ts` | Modify | Add copy types, comparison types |

---

## Existing Service Implementation

[Source: apps/api/src/services/workflow/workflow-crud.service.ts]

### IMPORTANT: `copyWorkflow()` vs `duplicate()` - These Are Different Methods

The existing `duplicate()` method auto-generates a name with "(Copy)" suffix:

```typescript
// EXISTING - DO NOT MODIFY (keep for backward compatibility)
async duplicate(id: string, userId: string): Promise<Workflow> {
  const original = await this.getById(id);
  const duplicateName = `${original.name} (Copy)`;
  // ... creates with version 1
}
```

**For Story 5.5, create a NEW `copyWorkflow()` method** (distinct from `duplicate()`):

```typescript
// NEW METHOD TO CREATE
async copyWorkflow(
  id: string,
  name: string,  // User-provided name (required)
  userId: string,
  productLineId?: string  // Optional: copy to different product line
): Promise<Workflow>
```

**Key Differences:**

| Aspect | `duplicate()` (Existing) | `copyWorkflow()` (New - Story 5.5) |
|--------|--------------------------|-------------------------------------|
| Endpoint | `POST /:id/duplicate` | `POST /:id/copy` |
| Name | Auto: `${name} (Copy)` | User-provided (required) |
| Product Line | Same as original | Optionally different |
| Description | None | `Copied from ${source.name} v${source.version}` |
| Use Case | Quick duplication | Templating workflows |

**Implementation Requirements for `copyWorkflow()`:**
1. Accepts a user-provided name (required) - validates uniqueness
2. Optionally accepts a different productLineId
3. Deep copies ALL fields: steps, resource consumption rules, sizeConfiguration, documentation, tags
4. Sets description to `Copied from ${source.name} v${source.version}`
5. Returns new workflow with version=1, status=Draft

---

## Version Comparison Logic

### Types to Create in `packages/shared/src/types/workflow.ts`

**These types DO NOT exist yet** - add them to the shared types file:

```typescript
// NEW TYPES TO ADD (Story 5.5)

/** Request body for copy workflow endpoint */
export interface CopyWorkflowRequest {
  name: string;  // Required: new workflow name
  productLineId?: string;  // Optional: assign to different product line
}

/** Response from workflow comparison endpoint */
export interface WorkflowComparison {
  workflow1: { id: string; name: string; version: number };
  workflow2: { id: string; name: string; version: number };
  differences: WorkflowDiff[];
  summary: {
    totalChanges: number;
    added: number;
    removed: number;
    modified: number;
  };
}

/** Individual difference between two workflow versions */
export interface WorkflowDiff {
  field: string;  // e.g., "steps[2].name", "tags", "sizeConfiguration.option"
  changeType: 'added' | 'removed' | 'modified';
  workflow1Value: unknown;
  workflow2Value: unknown;
  stepIndex?: number;  // If diff is within a step, include step index
}
```

### Comparison Algorithm

Comparison should check:
- Steps array (order, step types, names, configurations)
- Required components per step
- Size configuration
- Tags
- Documentation

---

## Technical Constraints

- Archived workflows are read-only (cannot be modified)
- Workflow name + version must be unique (enforced by DB constraint)
- Copy must validate new name doesn't conflict with existing workflow names
- Authorization: Engineer and Admin roles only for copy/compare operations

---

## Testing

### Test File Locations

[Source: docs/architecture/testing-strategy.md]

**Backend Unit Tests:**
- `apps/api/tests/unit/services/workflow-crud.service.test.ts`
- `apps/api/tests/unit/services/workflow-version.service.test.ts`

**Backend Integration Tests:**
- `apps/api/tests/integration/api/workflow-versioning.test.ts` (new)

**Frontend Testing:**
- Manual testing only (no automated frontend tests)

### Test Standards

- Use Jest for backend
- Mock Prisma client for unit tests
- Use Supertest for API integration tests
- Test happy path and error cases
- Test authorization (Engineer/Admin only)

### Key Test Scenarios

**Update Published Workflow:**
1. Update a Published workflow -> verify new version created, original archived
2. Update a Draft workflow -> verify updated in place, no new version
3. Attempt to update Archived workflow -> verify error returned

**Copy Workflow:**
1. Copy workflow with new name -> verify all fields copied, version=1, status=Draft
2. Copy workflow with duplicate name -> verify validation error
3. Copy workflow to different product line -> verify productLineId updated

**Version History:**
1. Get history for workflow with multiple versions -> verify all returned in order
2. Verify each version has correct status and metadata

**Version Comparison:**
1. Compare two versions with step differences -> verify changes detected
2. Compare two versions with resource consumption changes -> verify detected
3. Compare identical versions -> verify empty differences array

---

## Authorization

### Role Requirements

[Source: docs/architecture/api-specification.md#Authorization Matrix]

| Endpoint | Technician | Engineer | OrderManagement | Admin |
|----------|------------|----------|-----------------|-------|
| Workflows (Read) | Yes | Yes | Yes | Yes |
| Workflows (Write/Copy) | No | Yes | No | Yes |
| Version Compare | No | Yes | No | Yes |

---

## Error Handling

### Error Codes for This Story

- `WORKFLOW_NOT_FOUND` - 404 error
- `WORKFLOW_ARCHIVED_READONLY` - Cannot modify archived workflow
- `WORKFLOW_NAME_EXISTS` - Duplicate name on copy
- `INVALID_WORKFLOW_FOR_COMPARISON` - Workflows cannot be compared (invalid IDs)
