# Architecture References

## Data Model - Workflow Extensions [Source: docs/architecture/data-models.md#Workflow]

**Current Workflow Model:**
```typescript
interface Workflow {
  id: string;
  name: string;
  version: number;
  productLine: 'Respiration' | 'Blast' | 'Internal';
  description: string;
  steps: WorkflowStep[];
  isActive: boolean;
  isDefault: boolean;
  createdAt: Date;
  createdBy: string;
  updatedAt: Date;
}
```

**Required Extensions for Story 3.5:**
- Add `status` field: 'Draft' | 'Published' | 'Archived' (for AC#3)
- Add `documentation` field: string (for AC#7)
- Add `tags` field: string[] (for additional categorization beyond productLine - use for custom labels like 'experimental', 'legacy', 'certified', 'high-priority')
- Existing `version` field supports version control (AC#2)
- Existing `isActive` field can be used for archive functionality (AC#3)

## Database Schema [Source: docs/architecture/database-schema.md]

**Current Workflows Table (lines 98-115):**
```sql
CREATE TABLE workflows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    product_line VARCHAR(100) NOT NULL,
    description TEXT,
    steps JSONB NOT NULL,
    is_active BOOLEAN DEFAULT true,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(name, version)
);
```

**Required Schema Changes:**
- Add `status` VARCHAR(50) with enum type workflow_status ('Draft', 'Published', 'Archived')
- Add `documentation` TEXT for workflow notes/instructions
- Add `tags` JSONB DEFAULT '[]' for categorization
- Create indexes on `status` and `tags` for efficient filtering

**Existing Indexes:**
- `idx_workflows_active ON workflows(product_line) WHERE is_active = true`
- `idx_workflows_default ON workflows(product_line) WHERE is_default = true`

**Additional Indexes Needed:**
- Index on status for library filtering: `CREATE INDEX idx_workflows_status ON workflows(status)`
- GIN index on tags JSONB for tag-based queries: `CREATE INDEX idx_workflows_tags ON workflows USING GIN(tags)`

## API Specification [Source: docs/architecture/api-specification.md]

**Existing Workflow Endpoints (lines 138-165):**
- GET `/workflows` - List available workflows
- POST `/workflows` - Create new workflow
- POST `/workflows/:id/validate` - Validate workflow configuration

**New Endpoints Required for Story 3.5:**
- GET `/workflows/library` - Get workflow library with filters (productLine, status, search)
- PATCH `/workflows/:id/archive` - Archive workflow (set isActive=false, status='Archived')
- POST `/workflows/:id/publish` - Publish workflow (status='Published')
- GET `/workflows/:id/versions` - Get version history for workflow
- POST `/workflows/:id/rollback/:version` - Rollback to specific version
- GET `/workflows/:id/export` - Export workflow as JSON
- POST `/workflows/import` - Import workflow from JSON
- GET `/workflows/:id/analytics` - Get usage analytics for workflow (with optional timeRange query param)
- POST `/workflows/search` - Advanced search by components used

**Authentication:** All endpoints require Bearer JWT token [Source: docs/architecture/api-specification.md#securitySchemes]

**Authorization:** Workflow management restricted to Engineer and Admin roles. Publish, archive, and rollback operations require user to be workflow creator OR Admin role [Source: docs/architecture/backend-architecture.md#middleware]

## Backend Service Layer [Source: docs/architecture/backend-architecture.md]

**Existing Service:** `WorkflowService` at `apps/api/src/services/workflow.service.ts`

**Service Methods to Add:**
- `getWorkflowLibrary(filters)` - Query workflows with filters, sorting, pagination
- `archiveWorkflow(id, userId)` - Soft delete workflow (verify user is Engineer/Admin)
- `publishWorkflow(id, userId)` - Change status to Published with validation (verify workflow owner or Admin)
- `getVersionHistory(name)` - Get all versions of workflow by name (use UNIQUE(name, version))
- `rollbackWorkflow(id, targetVersion, userId)` - Create new version from old version (verify workflow owner or Admin)
- `exportWorkflow(id)` - Serialize to WorkflowExport JSON format
- `importWorkflow(data, userId)` - Deserialize from JSON with validation and security checks
- `getWorkflowAnalytics(id, timeRange?)` - Calculate usage stats from straps table with optional time filtering
- `searchWorkflowsByComponent(componentId)` - Find workflows using specific component

**Transaction Support:** Use Prisma transactions for rollback operations [Source: docs/architecture/backend-architecture.md#Data Access Layer]

**Analytics Queries:**
- Count straps by workflow: `SELECT workflow_id, COUNT(*) FROM straps GROUP BY workflow_id`
- Success rate: `SELECT workflow_id, COUNT(*) FILTER (WHERE status = 'Complete') / COUNT(*) FROM straps GROUP BY workflow_id`
- With time-range filter: Add `WHERE created_at >= NOW() - INTERVAL '30 days'` clause
- Join with workflows table for workflow metadata

**Security Considerations:**
- Import endpoint must validate workflow JSON structure against Zod schema
- Reject workflows with suspicious JSONB content or malformed data
- Archive/publish/rollback operations must verify user is workflow creator OR has Admin role
- All endpoints require Engineer or Admin role minimum

## Frontend Architecture [Source: docs/architecture/frontend-architecture.md]

**Component Location:** `apps/web/src/pages/Workflows/WorkflowLibrary.tsx`

**State Management:** Extend existing `workflowStore.ts` at `apps/web/src/stores/workflowStore.ts` [Source: Story 3.2 Dev Agent Record]
- Already using Zustand with immer middleware
- Already contains workflow CRUD actions
- Add library-specific state: filters, library view data, analytics cache

**Service Layer:** Extend `workflowService.ts` at `apps/web/src/services/api/workflowService.ts` [Source: Story 3.2 Dev Agent Record]
- Already contains methods for workflow CRUD operations
- Add library management methods to this service

**UI Components Library:** Material-UI (MUI) 5.15+ [Source: docs/architecture/tech-stack.md]
- Use DataGrid for workflow library table
- Use Dialog components for version history and import
- Use Recharts for analytics visualization

**Routing:** Add routes to `apps/web/src/routes/index.tsx` with Engineer/Admin role guards [Source: Story 3.2 Dev Agent Record]

## Shared Types [Source: docs/architecture/data-models.md]

**Location:** `packages/shared/src/types/workflow.ts`

**Types to Add/Extend:**
```typescript
type WorkflowStatus = 'Draft' | 'Published' | 'Archived';

interface Workflow {
  // ...existing fields...
  status: WorkflowStatus;
  documentation: string;
  tags: string[];
}

interface WorkflowLibraryFilters {
  productLine?: 'Respiration' | 'Blast' | 'Internal';
  status?: WorkflowStatus;
  searchQuery?: string;
  tags?: string[];
}

interface WorkflowAnalytics {
  workflowId: string;
  workflowName: string;
  totalStraps: number;
  completedStraps: number;
  successRate: number; // percentage
  inProgressCount: number;
  averageCompletionTime?: number; // minutes
}

interface WorkflowVersion {
  id: string;
  name: string;
  version: number;
  createdAt: Date;
  createdBy: string;
  changes?: string; // description of changes in this version
}

interface WorkflowExport {
  workflow: Workflow;
  exportedAt: Date;
  exportedBy: string;
  version: string; // export format version (e.g., "1.0")
}
```

**WorkflowExport JSON Example:**
```json
{
  "workflow": {
    "id": "uuid",
    "name": "Respiration Assembly v2",
    "version": 2,
    "productLine": "Respiration",
    "description": "Updated assembly process",
    "steps": [...],
    "status": "Published",
    "documentation": "## Assembly Notes\n...",
    "tags": ["certified", "high-priority"],
    "isActive": true,
    "isDefault": false,
    "createdAt": "2025-10-23T12:00:00Z",
    "createdBy": "user-uuid",
    "updatedAt": "2025-10-23T12:00:00Z"
  },
  "exportedAt": "2025-10-23T14:30:00Z",
  "exportedBy": "user-uuid",
  "version": "1.0"
}
```

## File Structure

**Backend Files to Create/Modify:**
- Modify: `packages/shared/src/types/workflow.ts` - Add new types (FIRST)
- Modify: `apps/api/src/prisma/schema.prisma` - Update Workflow model
- Create: `apps/api/src/prisma/migrations/YYYYMMDDHHMMSS_story_3_5_workflow_library.sql` - Database migration
- Modify: `apps/api/src/services/workflow.service.ts` - Add library management methods
- Modify: `apps/api/src/controllers/workflow.controller.ts` - Add controller methods for new endpoints
- Modify: `apps/api/src/routes/v1/workflow.routes.ts` - Add new routes
- Modify: `apps/api/src/schemas/workflow.schema.ts` - Add Zod schemas for validation
- Modify: `apps/api/tests/integration/api/workflow.test.ts` - Add integration tests

**Frontend Files to Create/Modify:**
- Create: `apps/web/src/pages/Workflows/WorkflowLibrary.tsx` - Main library page
- Create: `apps/web/src/components/workflow/WorkflowVersionHistory.tsx` - Version history component
- Create: `apps/web/src/components/workflow/WorkflowAnalytics.tsx` - Analytics dashboard
- Create: `apps/web/src/components/workflow/WorkflowImportDialog.tsx` - Import dialog
- Modify: `apps/web/src/services/api/workflowService.ts` - Add library methods
- Modify: `apps/web/src/stores/workflowStore.ts` - Add library state and actions
- Modify: `apps/web/src/routes/index.tsx` - Add library routes
- Create: `apps/web/tests/integration/WorkflowLibrary.test.tsx` - Integration tests
- Create: `apps/web/tests/unit/stores/workflowStore.library.test.ts` - Store tests
