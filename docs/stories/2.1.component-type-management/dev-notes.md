# Dev Notes

## Previous Story Insights
From Story 1.5 (Basic Frontend Shell and Navigation):
- Testing infrastructure is in place with Vitest for frontend integration tests
- jsdom is configured for test environment
- Test patterns follow existing LoginPage.test.tsx structure
- Navigation component exists and supports role-based menu visibility
- Health service pattern established for API integration

## Data Models

### Component Model
The Component entity is the foundation for tracking all materials in production.

**Schema Definition:** [Source: docs/architecture/database-schema.md#Components]
```sql
CREATE TABLE components (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sku VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    category component_category NOT NULL,
    sub_category VARCHAR(100),
    unit_of_measure VARCHAR(50) NOT NULL DEFAULT 'ea',
    current_stock DECIMAL(10,2) NOT NULL DEFAULT 0,
    reorder_threshold DECIMAL(10,2) NOT NULL DEFAULT 0,
    compatibility_rules JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
```

**Key Indexes:** [Source: docs/architecture/database-schema.md#Components]
- `idx_components_sku` on sku (for uniqueness validation)
- `idx_components_category` on category WHERE is_active = true
- `idx_components_low_stock` on (current_stock, reorder_threshold) WHERE is_active = true AND current_stock <= reorder_threshold

**TypeScript Interface:** [Source: docs/architecture/data-models.md#Component]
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

**Enums:** [Source: docs/architecture/database-schema.md#Components]
```sql
CREATE TYPE component_category AS ENUM ('Enclosure', 'PCB', 'Fiber', 'Material', 'Other');
```

## API Specifications

### Component Management Endpoints
[Source: docs/architecture/api-specification.md#Component Management]

**Base Path:** `/api/v1/components`

**GET /components**
- Query Parameters: category (string), lowStock (boolean)
- Returns: Array of components with filtering
- Authentication: Required (Bearer JWT)

**POST /components**
- Body: Component creation data (name, sku, category, etc.)
- Returns: 201 with created component
- Authentication: Required
- Authorization: Engineer, Admin roles only

**POST /components/{id}/adjust-inventory**
- Parameters: id (path)
- Body: adjustment data
- Returns: 200 with updated component
- Used for manual inventory adjustments (Story 2.3 feature)

### Authentication & Authorization
[Source: docs/architecture/backend-architecture.md#Authentication and Authorization]
- All endpoints require JWT Bearer token authentication
- Use `authenticate` middleware for token validation
- Use `authorize(['Engineer', 'Admin'])` middleware for role-based access
- Token payload structure:
```typescript
interface JWTPayload {
  userId: string;
  email: string;
  role: string;
}
```

## File Locations

### Backend Files
[Source: docs/architecture/unified-project-structure.md]

**IMPORTANT - Directory Creation Required:**
The `services/` and `repositories/` directories do not yet exist in `apps/api/src/`.
Create these directories as part of this story's implementation. They are part of the
layered backend architecture pattern documented in architecture files.

- Controllers: `apps/api/src/controllers/component.controller.ts`
- Services: `apps/api/src/services/component.service.ts` **(create services/ directory)**
- Repositories: `apps/api/src/repositories/component.repository.ts` **(create repositories/ directory)**
- Schemas: `apps/api/src/schemas/component.schema.ts`
- Routes: Register in `apps/api/src/routes/` or main app.ts
- Prisma schema: `apps/api/src/prisma/schema.prisma`
- Migrations: `apps/api/src/prisma/migrations/`

### Frontend Files
[Source: docs/architecture/unified-project-structure.md]

**NOTE:** Frontend uses `stores/` (plural) directory - verified from actual project structure.

- Pages: `apps/web/src/pages/ComponentListPage.tsx`
- Components: `apps/web/src/components/ComponentForm.tsx`, `apps/web/src/components/BulkImportDialog.tsx`
- Services: `apps/web/src/services/componentService.ts`
- Stores: `apps/web/src/stores/componentStore.ts`

### Shared Types
[Source: docs/architecture/coding-standards.md#Type Sharing]
- Types: `packages/shared/src/types/component.types.ts`
- Must be imported from shared package in both frontend and backend

### Test Files
[Source: docs/architecture/testing-strategy.md#Test Organization]
- Backend Unit Tests: `apps/api/tests/unit/services/component.service.test.ts`
- Backend Integration Tests: `apps/api/tests/integration/api/component.test.ts`
- Frontend Integration Tests: `apps/web/tests/integration/ComponentListPage.test.tsx`, `apps/web/tests/integration/ComponentForm.test.tsx`

## Technical Constraints

### Technology Stack
[Source: docs/architecture/tech-stack.md]
- **Backend:** TypeScript 5.3+, Express 4.18+, Prisma 5.7+ (ORM)
- **Frontend:** TypeScript 5.3+, React 18.2+, Material-UI 5.15+
- **Validation:** Zod 3.22+ (both frontend and backend)
- **State Management:** Zustand 4.4+ (frontend), TanStack Query 5.17+ (server state)
- **Form Handling:** React Hook Form 7.48+
- **Testing:** Jest 29.7+ (backend), Vitest 1.2+ (frontend)

### Coding Standards
[Source: docs/architecture/coding-standards.md#Critical Fullstack Rules]

**CRITICAL RULES - MUST FOLLOW:**
1. **Type Sharing:** ALWAYS define types in `packages/shared` and import from there - NEVER duplicate types
2. **API Calls:** NEVER make direct HTTP calls - ALWAYS use the service layer
3. **Environment Variables:** Access ONLY through config objects, NEVER `process.env` directly
4. **Error Handling:** ALL API routes MUST use the standard error handler middleware
5. **State Updates:** NEVER mutate state directly - use proper state management patterns
6. **Database Transactions:** Complex operations MUST use transactions
7. **Component Imports:** Use path aliases (`@/`) instead of relative imports
8. **Validation:** Use Zod schemas for ALL user input
9. **Async Operations:** ALWAYS handle loading and error states

**Naming Conventions:** [Source: docs/architecture/coding-standards.md#Naming Conventions]
- Components: PascalCase (e.g., `ComponentForm.tsx`)
- Hooks: camelCase with 'use' prefix (e.g., `useComponents.ts`)
- API Routes: kebab-case (e.g., `/api/v1/component-types`)
- Database Tables: snake_case (e.g., `components`)
- Files: Match component/class name

### Repository Pattern
[Source: docs/architecture/backend-architecture.md#Data Access Layer]
- Extend `BaseRepository<T>` for all repositories
- BaseRepository provides: `findById`, `findMany`, `create`, `update`, `findByIdForUpdate`
- Support optional transaction parameter (`tx?: Prisma.TransactionClient`)
- Implement domain-specific query methods in component repository

**Example Repository Pattern:**
```typescript
export class ComponentRepository extends BaseRepository<Component> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'component');
  }

  async findByCategory(category: string, tx?: Prisma.TransactionClient): Promise<Component[]> {
    const client = tx || this.prisma;
    return client.component.findMany({ where: { category, isActive: true } });
  }
}
```

### Controller Pattern
[Source: docs/architecture/backend-architecture.md#Controller Template]
- Controllers handle HTTP request/response
- Use dependency injection for services
- ALL methods must use try-catch with `next(error)` for error handling
- Use `AppError` class for throwing errors with proper status codes
- Example error: `throw new AppError('Component not found', 404)`

### Service Layer Pattern
[Source: docs/architecture/backend-architecture.md#Service Architecture]
- Services contain business logic
- Call repositories for data access
- Use transactions for multi-step operations
- Validate input using Zod schemas
- Throw AppError for validation failures

### Soft Delete Pattern
[Source: Epic 2.1 AC #6]
- NEVER physically delete components (preserve historical data)
- Set `isActive = false` for deleted components
- Filter queries to show only active components by default (WHERE isActive = true)
- Provide option to include inactive in admin views

## Testing Requirements

### Testing Strategy
[Source: docs/architecture/testing-strategy.md#Testing Pyramid]
```
        E2E Tests (10%)
        /              \
    Integration Tests (30%)
    /                      \
Frontend Unit (30%)  Backend Unit (30%)
```

### Backend Testing
[Source: docs/architecture/testing-strategy.md#Backend Tests]
- **Unit Tests:** Test service layer logic in isolation
  - Mock repositories using Jest mocks
  - Test validation logic
  - Test error conditions
  - Test business logic

- **Integration Tests:** Test full API request/response flow
  - Use test database or transactions (rollback after each test)
  - Test authentication and authorization
  - Test actual database operations
  - Test error responses

### Frontend Testing
[Source: docs/architecture/testing-strategy.md#Frontend Tests]
- **Integration Tests:** Test component behavior with mocked services
  - Mock API services (e.g., `componentService.getComponents`)
  - Test user interactions
  - Test form validation
  - Test loading and error states
  - Use Vitest with jsdom (already configured from Story 1.5)

**Test File Pattern from Story 1.5:**
```typescript
// Follow pattern from apps/web/tests/integration/DashboardPage.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
// Mock services at top of file
vi.mock('@/services/componentService');
```

## Security Considerations

### Input Validation
[Source: docs/architecture/coding-standards.md#Validation]
- Validate ALL user input with Zod schemas
- Sanitize CSV import data to prevent injection attacks
- Validate SKU format and uniqueness
- Validate numeric fields (reorderThreshold >= 0, currentStock >= 0)

### Authorization
[Source: docs/architecture/backend-architecture.md#Middleware/Guards]
- Only Engineer and Admin roles can create, update, or delete components
- All users can view components (read-only)
- Implement authorization middleware on routes:
```typescript
router.post('/components',
  authenticate,
  authorize(['Engineer', 'Admin']),
  componentController.create
);
```

## Performance Optimization

### Database Optimization
[Source: docs/architecture/database-schema.md#Components]
- Use indexes for frequently queried fields (sku, category, low_stock)
- Use pagination for component lists (avoid loading all components)
- Use connection pooling via Prisma

### Frontend Optimization
[Source: docs/architecture/tech-stack.md#Data Fetching]
- Use TanStack Query for caching and automatic refetching
- Implement optimistic updates for better UX
- Use MUI DataGrid virtualization for large component lists
- Lazy load bulk import dialog

## CSV Bulk Import Specification

### CSV Format
Expected columns for bulk import (AC #4):
1. sku (required, unique)
2. name (required)
3. category (required, must match enum)
4. subCategory (optional)
5. unitOfMeasure (required)
6. reorderThreshold (required, numeric)
7. description (optional)

### Import Logic and Error Handling

**Transaction Strategy:**
- Use **atomic transaction** (all-or-nothing approach)
- If ANY row fails validation or insertion, rollback entire import
- This ensures data consistency and prevents partial imports

**Validation Process:**
1. Parse CSV file on frontend
2. Validate each row against Zod schema before sending to backend
3. Send validated rows to backend POST /components/bulk-import
4. Backend performs additional validation and duplicate SKU checking
5. All rows inserted within a single Prisma transaction

**Error Response Format:**
When validation or insertion fails, return structured error array:
```typescript
{
  success: false,
  importedCount: 0,
  errors: [
    { row: 1, sku: "ABC123", field: "category", error: "Invalid category value" },
    { row: 5, sku: "XYZ789", field: "sku", error: "Duplicate SKU already exists" },
    { row: 12, sku: "DEF456", field: "reorderThreshold", error: "Must be >= 0" }
  ]
}
```

**Duplicate SKU Handling:**
- Check for duplicate SKUs within the CSV file itself (client-side validation)
- Check against existing database SKUs (server-side validation)
- Report ALL duplicate SKU errors before transaction rollback
- Error message format: "Duplicate SKU: {sku} already exists in database" or "Duplicate SKU: {sku} appears multiple times in import file (rows {rows})"

**Success Response:**
```typescript
{
  success: true,
  importedCount: 150,
  errors: []
}
```

**Frontend Display:**
- Show import progress indicator during processing
- Display success message with count of imported components
- Display detailed error table with row numbers, SKUs, and error messages
- Allow user to download error report as CSV for corrections

## Component Compatibility Matrix (Future Story)
Note: Story 2.4 will implement the compatibility matrix feature. For now:
- Store `compatibilityRules` as empty JSONB object `{}`
- Do not implement compatibility checking in this story
- Field exists for future use

## Project Structure Notes
[Source: docs/architecture/unified-project-structure.md]
- This is a monorepo using pnpm workspaces
- Shared code goes in `packages/shared`
- Frontend app: `apps/web`
- Backend API: `apps/api`
- Use path aliases for imports (`@/` maps to `src/`)
