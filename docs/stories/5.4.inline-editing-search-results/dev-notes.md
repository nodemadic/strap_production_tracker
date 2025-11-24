# Dev Notes

### Previous Story Insights
Story 5.3 (Advanced Component Search) must be completed before this story. This story extends the search functionality with inline editing capabilities. Story 5.3 provides the search endpoint and UI that this story will enhance with editing features.

### Data Models

**Strap Model** [Source: architecture/data-models.md#strap]
```typescript
interface Strap {
  uid: string; // Primary identifier
  workflowId: string;
  workflowVersion: number;
  currentStepIndex: number;
  status: 'Queued' | 'InProgress' | 'Blocked' | 'Testing' | 'Complete' | 'Scrapped';
  priority: 'Normal' | 'High' | 'Urgent';
  components: StrapComponent[]; // Editable field
  pcbId: string | null;
  startedAt: Date;
  completedAt: Date | null;
  scrappedAt: Date | null;
  scrapReason: string | null;
  orderId: string | null;
  createdBy: string;
  assignedTo: string | null;
  productionNotes: string | null; // Editable field
  stepHistory: StepHistoryEntry[];
}

interface StrapComponent {
  componentId: string; // Can be modified
  quantity: number; // Can be modified
  consumedAt: Date | null;
}
```

**Component Model for Compatibility Validation** [Source: architecture/data-models.md#component]
```typescript
interface Component {
  id: string;
  sku: string;
  name: string;
  category: {
    type: 'Enclosure' | 'PCB' | 'Fiber' | 'Material' | 'Other';
    subCategory?: string;
  };
  compatibilityRules: Record<string, boolean>; // Used for validation
  currentStock: number;
  isActive: boolean;
}
```

**Audit Log Model** [Source: architecture/database-schema.md]
```sql
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_type VARCHAR(50) NOT NULL, -- 'Strap'
    entity_id VARCHAR(100) NOT NULL, -- Strap UID
    action VARCHAR(50) NOT NULL, -- 'inline_update', 'bulk_edit'
    changes JSONB, -- Before/after values
    user_id UUID REFERENCES users(id),
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
```

### API Specifications

**Search Endpoint** [Source: architecture/api-specification.md#straps]
```typescript
// GET /api/v1/straps/search
// Query Parameters:
{
  componentIds?: string[]; // Multi-component filter
  status?: string[]; // Filter by status
  page?: number; // Default: 1
  limit?: number; // Default: 25
}
// Response:
{
  items: Strap[];
  total: number;
  page: number;
  limit: number;
}
```

**Inline Update Endpoint** (New)
```typescript
// PATCH /api/v1/straps/:uid/inline-update
// Request Body:
{
  components?: StrapComponent[]; // Updated components
  productionNotes?: string; // Updated notes
  version?: number; // For optimistic concurrency control
}
// Response:
Strap | { error: 'CONFLICT', message: 'Strap was modified by another user' }
```

**Bulk Edit Endpoint** (New)
```typescript
// POST /api/v1/straps/bulk-edit
// Request Body:
{
  strapUids: string[]; // List of straps to edit
  updates: {
    components?: StrapComponent[];
    productionNotes?: string;
  };
}
// Response:
{
  succeeded: string[]; // UIDs that succeeded
  failed: Array<{ uid: string; error: string }>; // UIDs that failed
}
```

**Audit History Endpoint** (New)
```typescript
// GET /api/v1/straps/:uid/audit-history
// Response:
{
  entries: AuditHistoryEntry[];
}

interface AuditHistoryEntry {
  id: string;
  action: string;
  changes: Record<string, { before: any; after: any }>;
  userId: string;
  userName: string;
  timestamp: Date;
}
```

### Component Specifications

**SearchResultsPage Component** [Source: architecture/frontend-architecture.md#component-organization]
- Location: `apps/web/src/pages/Search/SearchResultsPage.tsx`
- Dependencies: MUI DataGrid, strapService, componentService
- State Management: Local component state for search filters and results
- Key Features: Search form, editable DataGrid, bulk operations toolbar

**Inline Editing Pattern** [Source: architecture/frontend-architecture.md#state-management-patterns]
- Use DataGrid's `processRowUpdate` callback for inline editing
- Implement optimistic updates with rollback on error
- Use `onProcessRowUpdateError` for conflict handling

**BulkEditDialog Component**
- Location: `apps/web/src/components/search/BulkEditDialog.tsx`
- Props: selectedRows, onConfirm, onCancel
- Uses React Hook Form for form validation

**ChangeHistoryDialog Component**
- Location: `apps/web/src/components/search/ChangeHistoryDialog.tsx`
- Props: strapUid, open, onClose
- Displays timeline of changes from audit log

### File Locations

**Backend Files:**
- Routes: `apps/api/src/routes/v1/strap.routes.ts` (add new routes)
- Controller: `apps/api/src/controllers/strap-search.controller.ts` (create new)
- Service: `apps/api/src/services/strap-search.service.ts` (create new)
- Schemas: `apps/api/src/schemas/strap.schema.ts` (add validation schemas)
- Tests: `apps/api/tests/unit/services/strap-search.service.test.ts`, `apps/api/tests/integration/api/strap-search.test.ts`

**Frontend Files:**
- Page: `apps/web/src/pages/Search/SearchResultsPage.tsx` (create new)
- Components: `apps/web/src/components/search/BulkEditDialog.tsx`, `apps/web/src/components/search/ChangeHistoryDialog.tsx` (create new)
- Service: `apps/web/src/services/api/strapService.ts` (add search, inline update, bulk edit methods)
- **No automated test files** - Manual testing only

**Shared Files:**
- Types: `packages/shared/src/types/strap.ts` (add new types)
- Schemas: `packages/shared/src/schemas/strap.schema.ts` (add Zod schemas)

### Testing Requirements

**Backend Testing** [Source: architecture/testing-strategy.md]
- Unit Tests: Test search logic, inline update logic, bulk edit logic, compatibility validation
- Integration Tests: Test all endpoints with real database, test conflict scenarios, test bulk operations
- Location: `apps/api/tests/unit/services/`, `apps/api/tests/integration/api/`
- Framework: Jest with Supertest for API testing
- **Test Coverage Requirements:** Maintain minimum 80% code coverage for backend services

**Frontend Testing**
- **MANUAL TESTING ONLY** - No automated frontend tests required
- Manual test procedures are embedded in each frontend task above
- Each manual test must be completed and verified before marking task as done
- Document any issues found during manual testing in Dev Agent Record

**Manual Test Coverage Requirements:**
- All AC scenarios must be manually verified
- Edge cases to manually test: concurrent edits, validation failures, network errors, optimistic UI updates
- Manual testing should be performed after each frontend task implementation

### Technical Constraints

**Performance** [Source: Epic 5 AC #6]
- Search must complete in < 1 second for 10,000 records
- Use indexed queries on components JSONB field
- Consider adding GIN index on straps.components

**Security** [Source: architecture/backend-architecture.md#authentication-and-authorization]
- All endpoints require authentication (JWT)
- Only Engineer and Admin roles can edit straps
- Validate user permissions before allowing updates

**Concurrency Control** [Source: architecture/backend-architecture.md#database-architecture]
- Use optimistic concurrency control with version field or updated_at timestamp
- Return 409 Conflict error if strap was modified by another user
- Client must handle conflicts gracefully

**Validation** [Source: architecture/coding-standards.md#critical-fullstack-rules]
- Use Zod schemas for all user input validation
- Validate component compatibility before saving changes
- Ensure component stock levels are sufficient for modifications

**WebSocket Updates** [Source: architecture/components.md#real-time-sync-service]
- Broadcast strap updates to all connected clients viewing the same search results
- Use Socket.io rooms for targeted broadcasting
- Event types: `strap.updated`, `strap.bulk_edited`

### Project Structure Alignment

All file locations align with the unified project structure [Source: architecture/unified-project-structure.md]:
- Backend controllers in `apps/api/src/controllers/`
- Backend services in `apps/api/src/services/`
- Frontend pages in `apps/web/src/pages/`
- Frontend components in `apps/web/src/components/`
- Shared types in `packages/shared/src/types/`
- Tests follow parallel structure in `apps/*/tests/`

### Coding Standards

**Critical Rules to Follow** [Source: architecture/coding-standards.md]
- Type Sharing: Define all types in packages/shared and import
- API Calls: Never make direct HTTP calls - use strapService layer
- State Updates: Never mutate state directly - use proper patterns
- Database Transactions: Complex operations must use transactions
- Validation: Use Zod schemas for all user input
- Error Handling: All API routes must use standard error handler

**Naming Conventions** [Source: architecture/coding-standards.md#naming-conventions]
- Components: PascalCase (SearchResultsPage.tsx)
- Hooks: camelCase with 'use' prefix (useSearchResults.ts)
- API Routes: kebab-case (/api/v1/straps/search)
- Services: camelCase (strapSearchService)

### Testing

**Test Organization** [Source: architecture/testing-strategy.md#test-organization]

**Frontend Testing:**
- **NO AUTOMATED TESTS** - Manual testing only
- Manual test procedures embedded in Tasks 5-9 above
- Document manual test results in Dev Agent Record section

**Backend Tests:**
```
apps/api/tests/
├── unit/
│   └── services/
│       └── strap-search.service.test.ts
├── integration/
│   └── api/
│       └── strap-search.test.ts
└── fixtures/
    └── search-test-data.ts
```

**Backend Testing Standards:**
- Use Jest for backend testing (mature, extensive mocking)
- Test all AC scenarios in backend
- Include edge cases: concurrent edits, validation failures, database errors
- Mock external dependencies (database, WebSocket)
- Use Supertest for API endpoint testing
- Maintain 80% code coverage for backend services
