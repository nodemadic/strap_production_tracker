# Dev Notes

### Previous Story Insights
No previous stories in Epic 5 exist yet. This is the first story being implemented in this epic (stories 5.1 and 5.2 were skipped).

### Data Models
[Source: architecture/data-models.md#strap]

**Strap Model:**
```typescript
interface Strap {
  uid: string;                      // Unique identifier (e.g., "STR-2024-001")
  workflowId: string;              // Associated production workflow
  workflowVersion: number;
  currentStepIndex: number;        // Current position in workflow
  status: 'Queued' | 'InProgress' | 'Blocked' | 'Testing' | 'Complete' | 'Scrapped';
  priority: 'Normal' | 'High' | 'Urgent';
  components: StrapComponent[];    // Assigned components and quantities
  pcbId: string | null;
  startedAt: Date;
  completedAt: Date | null;
  scrappedAt: Date | null;
  scrapReason: string | null;
  orderId: string | null;
  createdBy: string;
  assignedTo: string | null;
  productionNotes: string | null;
  stepHistory: StepHistoryEntry[];
}

interface StrapComponent {
  componentId: string;
  quantity: number;
  consumedAt: Date | null;
}
```

**Component Model:**
[Source: architecture/data-models.md#component]
```typescript
interface Component {
  id: string;
  sku: string;
  name: string;
  category: {
    type: 'Enclosure' | 'PCB' | 'Fiber' | 'Material' | 'Other';
    subCategory?: string;
  };
  unitOfMeasure: string;
  currentStock: number;
  reorderThreshold: number;
  compatibilityRules: Record<string, boolean>;
  isActive: boolean;
}
```

### Database Schema
[Source: architecture/database-schema.md]

**Key Tables for Search:**
- `straps` table contains `components` JSONB field with StrapComponent array
- Search requires JSONB queries to filter by componentId within the components array
- Indexes needed: GIN index on `straps.components` for JSONB queries
- Status filtering index: `idx_straps_status` already exists
- Additional composite index recommended: `(status, currentStepIndex)` for combined filtering

**SavedSearch Table to Create:**
```sql
CREATE TABLE saved_searches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    filters JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_saved_searches_user ON saved_searches(user_id);
```

### API Specifications
[Source: architecture/api-specification.md]

**New Endpoints to Implement:**

**POST /straps/search**
- Request Body:
  ```typescript
  {
    componentFilters: string[];  // Array of component IDs to match
    statusFilters?: ('Queued' | 'InProgress' | 'Blocked' | 'Testing' | 'Complete' | 'Scrapped')[];
    limit?: number;
    offset?: number;
  }
  ```
- Response: `{ data: Strap[], total: number }`
- Performance target: <1 second for 10,000 records

**POST /straps/search/export**
- Same request body as search
- Response: CSV file download with Content-Type: text/csv

**Saved Search Endpoints:**
- GET /saved-searches - List user's saved searches
- POST /saved-searches - Create new saved search
- DELETE /saved-searches/:id - Delete saved search
- GET /saved-searches/:id - Get saved search by ID

### Component Specifications
[Source: architecture/components.md#frontend-components]

**Search UI Components:**
- Use MUI DataGrid for search results table
- Use MUI Autocomplete with `multiple` prop for component filter selection
- Use MUI Checkbox group for status filters
- Follow existing component patterns in `apps/web/src/components/`

### File Locations
[Source: architecture/unified-project-structure.md]

**Backend Files:**
- Controllers: `apps/api/src/controllers/strap-search.controller.ts`, `apps/api/src/controllers/saved-search.controller.ts`
- Services: `apps/api/src/services/strap-search.service.ts`, `apps/api/src/services/saved-search.service.ts`
- Schemas: `apps/api/src/schemas/strap-search.schema.ts`, `apps/api/src/schemas/saved-search.schema.ts`
- Routes: Add to `apps/api/src/routes/index.ts`
- Tests: `apps/api/tests/unit/services/`, `apps/api/tests/integration/api/`

**Frontend Files:**
- Pages: `apps/web/src/pages/Search/StrapSearchPage.tsx`
- Components: `apps/web/src/components/search/SearchFilters.tsx`, `apps/web/src/components/search/SavedSearchManager.tsx`
- Services: `apps/web/src/services/searchService.ts`, `apps/web/src/services/savedSearchService.ts`
- Routes: Update `apps/web/src/routes/index.tsx`
- Tests: **NO AUTOMATED TESTS** - Manual testing only

**Database Migration:**
- Create migration: `apps/api/src/prisma/migrations/` (use `npx prisma migrate dev --name add-saved-searches`)

### Testing Requirements
[Source: architecture/testing-strategy.md]

**Test Organization:**

**Backend Unit Tests:**
- Location: `apps/api/tests/unit/services/`
- Files: `strap-search.service.test.ts`, `saved-search.service.test.ts`
- Framework: Jest
- Coverage: Test various component filter combinations, edge cases for empty results, pagination logic

**Backend Integration Tests:**
- Location: `apps/api/tests/integration/api/`
- Files: `strap-search.test.ts`, `saved-search.test.ts`
- Test full request/response cycle with database
- Test performance with large dataset (>10,000 records)
- Test CSV export format and headers

**Frontend Manual Testing:**
- **DO NOT CREATE** automated frontend unit or integration tests
- All frontend testing will be done manually following the MANUAL TEST instructions in Tasks/Subtasks
- Focus manual testing on:
  - Component rendering and visual appearance
  - User interactions (clicks, form inputs, dropdowns)
  - Complete workflows (search → results → export)
  - Edge cases (empty results, validation errors, network failures)
  - Cross-browser compatibility (Chrome, Firefox, Safari)

**Performance Tests:**
- Location: `apps/api/tests/integration/performance/`
- Files: `strap-search.perf.test.ts`
- Validate <1 second response time with 10,000+ records
- Test concurrent search requests

### Technical Constraints
[Source: architecture/tech-stack.md]

**Libraries to Use:**
- Backend: Prisma for database queries, Zod for validation, Express for routing
- Frontend: React 18.2+, TypeScript 5.3+, MUI 5.15+, TanStack Query 5.17+ for data fetching
- CSV Export: Use `json2csv` library (already in tech stack if available, otherwise install)

**Performance Requirements:**
[Source: architecture/security-and-performance.md#performance-optimization]
- Backend response time target: p95 < 500ms for search queries
- Database connection pooling: Use existing Prisma connection pool (10 connections)
- Caching: Implement Redis caching for frequent searches with 5-minute TTL
- Frontend bundle: Ensure search page code-splitting to keep initial bundle <250KB

**Security Requirements:**
[Source: architecture/security-and-performance.md#security-requirements]
- Input validation: Use Zod schemas on all search endpoints
- Rate limiting: 100 req/min per user applies to search endpoints
- Authorization: Only Engineers and Admins should access search (implement role check)
- SQL injection prevention: Handled automatically by Prisma parameterized queries

### Error Handling
[Source: architecture/error-handling-strategy.md]

All API endpoints must return errors in standardized format:
```typescript
{
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
    timestamp: string;
    requestId: string;
  }
}
```

Common error scenarios:
- Invalid component IDs in filter: Return 400 with validation errors
- Empty search results: Return 200 with empty array (not an error)
- Database timeout: Return 500 with generic error message
- Unauthorized access: Return 403 with role requirement message

### State Management
[Source: architecture/frontend-architecture.md#state-management-architecture]

**Search State:**
- Use TanStack Query for search results caching
- Use local component state for filter selections
- Use Zustand store if search needs to be shared across pages (likely not needed for this story)
- Implement optimistic updates for saved search creation/deletion

### Coding Standards
[Source: architecture/coding-standards.md]

**Critical Rules:**
- Type Sharing: Define search types in `packages/shared/src/types/search.ts`
- API Calls: Use service layer, never direct HTTP calls from components
- Validation: Use Zod schemas for all user input
- Path Aliases: Use `@/` instead of relative imports
- Component Naming: PascalCase for components (SearchFilters, SavedSearchManager)
- API Routes: kebab-case (/straps/search, /saved-searches)

### Testing

**Test File Locations:**
[Source: architecture/testing-strategy.md#test-organization]

**Backend:**
- Unit: `apps/api/tests/unit/services/strap-search.service.test.ts`
- Unit: `apps/api/tests/unit/services/saved-search.service.test.ts`
- Integration: `apps/api/tests/integration/api/strap-search.test.ts`
- Integration: `apps/api/tests/integration/api/saved-search.test.ts`
- Performance: `apps/api/tests/integration/performance/strap-search.perf.test.ts`

**Frontend:**
- **NO AUTOMATED TESTS** - All testing is manual
- Follow MANUAL TEST instructions in Tasks/Subtasks section above
- Test in running development environment using browser DevTools

**Testing Framework:**
- Backend: Jest (version 29.7+)
- Frontend: **Manual testing only** - No automated test framework needed

**Test Coverage Requirements:**
- Backend unit tests should cover various component filter combinations
- Backend integration tests for edge cases: empty results, no filters selected, invalid component IDs
- Performance tests must validate <1s response for 10,000 records
- **Frontend:** Follow all MANUAL TEST checklist items in Tasks/Subtasks section
- **Frontend:** Test in both Chrome and Firefox browsers at minimum
- **Frontend:** Verify all user workflows end-to-end manually
