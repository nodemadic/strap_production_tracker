# Dev Notes - Story 5.4: Product Line Management

## Previous Story Insights

Story 5.3 (Advanced Component Search) introduced the SavedSearch model and search API patterns. This story follows similar patterns for a new entity (ProductLine) with CRUD operations.

---

## ⚠️ IMPORTANT: Schema Creation Note

**The ProductLine model does NOT currently exist in the database schema.** This story creates it from scratch.

Current state in `apps/api/src/prisma/schema.prisma`:
- `Workflow.productLine` is a **String** field (not a foreign key)
- `StandingInventory.productLine` is a **String** field (not a foreign key)

This story will:
1. Create the new `ProductLine` model and `SizeOption` enum
2. Add `productLineId` foreign key fields to Workflow and StandingInventory
3. Keep the existing string fields temporarily for backward compatibility during migration
4. Migrate existing data to use the new ProductLine entity references

The architecture documentation (`docs/architecture/data-models.md`) shows the **target state** after this story is complete, not the current state.

---

## Data Models

### ProductLine Model (New Entity)
[Source: docs/architecture/data-models.md#ProductLine]

```typescript
interface ProductLine {
  id: string;
  name: string;                      // Unique, e.g., "Respiration", "Canine Respiration"
  code: string;                      // Unique, max 10 chars, e.g., "RESP", "CANINE"
  sizeOption: 'STANDARD' | 'ONE_SIZE';
  availableSizes: string[] | null;   // e.g., ["S", "M", "L"] when STANDARD
  description: string | null;
  isActive: boolean;
  metadata: Record<string, any> | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
}
```

### Prisma Schema Addition
[Source: docs/stories/5.4.product-line-management/story.md#Technical Notes]

```prisma
enum SizeOption {
  STANDARD  // Uses sizes like S, M, L
  ONE_SIZE  // Single size product
}

model ProductLine {
  id              String    @id @default(uuid())
  name            String    @unique
  code            String    @unique @db.VarChar(10)
  sizeOption      SizeOption @default(STANDARD) @map("size_option")
  availableSizes  Json?     @map("available_sizes") // ["S", "M", "L"] or null
  description     String?
  isActive        Boolean   @default(true) @map("is_active")
  metadata        Json?

  // Audit
  createdAt       DateTime  @default(now()) @map("created_at")
  updatedAt       DateTime  @updatedAt @map("updated_at")
  createdBy       String?   @map("created_by")

  // Relations
  workflows       Workflow[]
  standingInventory StandingInventory[]
  creator         User?     @relation("ProductLineCreator", fields: [createdBy], references: [id])

  @@map("product_lines")
}
```

### Workflow Model Updates
[Source: apps/api/src/prisma/schema.prisma]

Current Workflow model has `productLine String` field. Update to:

```prisma
model Workflow {
  // ... existing fields ...
  productLine    String         @map("product_line")    // Keep for migration
  productLineId  String?        @map("product_line_id") // New FK (nullable initially)

  // Relations
  productLineEntity ProductLine? @relation(fields: [productLineId], references: [id])
  // ... other relations ...
}
```

### StandingInventory Model Updates
[Source: apps/api/src/prisma/schema.prisma]

Current model has `productLine String` field. Update to:

```prisma
model StandingInventory {
  // ... existing fields ...
  productLine     String         @map("product_line")    // Keep for migration
  productLineId   String?        @map("product_line_id") // New FK (nullable initially)

  // Relations
  productLineEntity ProductLine? @relation(fields: [productLineId], references: [id])
  // ... other relations ...
}
```

---

## API Specifications

### Product Lines Endpoints
[Source: docs/architecture/api-specification.md#Product Lines]

| Method | Path | Description | Auth |
|--------|------|-------------|------|
| GET | /api/v1/product-lines | List all product lines with filters | Engineer, Admin |
| POST | /api/v1/product-lines | Create new product line | Engineer, Admin |
| GET | /api/v1/product-lines/:id | Get product line details | Engineer, Admin |
| PUT | /api/v1/product-lines/:id | Update product line | Engineer, Admin |
| DELETE | /api/v1/product-lines/:id | Archive (soft delete) | Engineer, Admin |
| GET | /api/v1/product-lines/:id/workflows | List workflows for product line | Engineer, Admin |

### Query Parameters for List Endpoint
- `isActive`: boolean - Filter by active status
- `search`: string - Search by name (case-insensitive contains)
- `sortBy`: 'name' | 'createdAt' - Sort field
- `sortOrder`: 'asc' | 'desc' - Sort direction

### Request/Response Formats

**Create Product Line Request:**
```json
{
  "name": "Respiration",
  "code": "RESP",
  "sizeOption": "STANDARD",
  "availableSizes": ["S", "M", "L"],
  "description": "Standard respiration product line"
}
```

**Product Line Response:**
```json
{
  "id": "uuid",
  "name": "Respiration",
  "code": "RESP",
  "sizeOption": "STANDARD",
  "availableSizes": ["S", "M", "L"],
  "description": "Standard respiration product line",
  "isActive": true,
  "metadata": null,
  "createdAt": "2024-01-15T10:00:00Z",
  "updatedAt": "2024-01-15T10:00:00Z"
}
```

---

## File Locations

### Backend Files to Create/Modify
[Source: docs/architecture/source-tree.md]

| File Path | Action | Description |
|-----------|--------|-------------|
| `apps/api/src/prisma/schema.prisma` | Modify | Add ProductLine model, SizeOption enum, update relations |
| `apps/api/src/repositories/productLine.repository.ts` | Create | Database access layer |
| `apps/api/src/services/productLine.service.ts` | Create | Business logic |
| `apps/api/src/controllers/productLine.controller.ts` | Create | HTTP handlers |
| `apps/api/src/routes/v1/productLine.routes.ts` | Create | Route definitions |
| `apps/api/src/routes/v1/index.ts` | Modify | Register product-line routes |
| `apps/api/src/schemas/productLine.schema.ts` | Create | Zod validation schemas |
| `apps/api/src/prisma/seed.ts` | Modify | Add product line seed data |
| `apps/api/src/prisma/seed-workflows.ts` | Modify | Link workflows to product lines |

### Frontend Files to Create/Modify
[Source: docs/architecture/source-tree.md]

| File Path | Action | Description |
|-----------|--------|-------------|
| `packages/shared/src/types/productLine.ts` | Create | Shared type definitions |
| `packages/shared/src/types/index.ts` | Modify | Export productLine types |
| `apps/web/src/services/api/productLineService.ts` | Create | API client |
| `apps/web/src/hooks/useProductLines.ts` | Create | React Query hooks |
| `apps/web/src/pages/ProductLines/index.tsx` | Create | List page |
| `apps/web/src/pages/ProductLines/ProductLineDetail.tsx` | Create | Detail/edit page |
| `apps/web/src/components/productLine/ProductLineForm.tsx` | Create | Form component |
| `apps/web/src/components/productLine/WorkflowAssignment.tsx` | Create | Workflow assignment UI |
| `apps/web/src/routes/index.tsx` | Modify | Add product-lines routes |
| `apps/web/src/routes/layouts/MainLayout.tsx` | Modify | Add navigation link |

### Test Files to Create
[Source: docs/architecture/testing-strategy.md]

| File Path | Description |
|-----------|-------------|
| `apps/api/tests/unit/services/productLine.service.test.ts` | Service layer tests |
| `apps/api/tests/unit/controllers/productLine.controller.test.ts` | Controller/API tests |

---

## Technical Constraints

### Validation Rules
[Source: docs/architecture/api-specification.md]

- **name**: Required, 1-255 characters, must be unique
- **code**: Required, 1-10 characters, uppercase only, must be unique
- **sizeOption**: Required, enum (STANDARD or ONE_SIZE)
- **availableSizes**: Required when sizeOption is STANDARD, array of non-empty strings
- **description**: Optional, no length limit

### Delete Protection Logic
[Source: AC-6]

Before archiving a product line:
1. Check `Workflow` table for records with matching `productLineId` where `status != 'Archived'`
2. Check `Strap` table for records with workflows using this product line where `status NOT IN ('Complete', 'Scrapped', 'Shipped')`
3. If either check finds records, return 400 error with message explaining the blocking dependencies

### UID Generation Pattern
[Source: AC-4, docs/architecture/data-models.md#Strap]

Current strap UID generation must be updated to use ProductLine.code:
- Pattern: `{PRODUCT_LINE_CODE}-{YEAR}-{SEQUENCE}`
- Example: `RESP-2024-0001`, `BLST-2024-0015`
- Sequence resets per year per product line
- Use database transaction to ensure atomic sequence increment

---

## Coding Standards

### Backend Patterns
[Source: docs/architecture/coding-standards.md]

- Use Zod for input validation in schemas
- Repository pattern for database access
- Service layer for business logic
- Controller handles HTTP request/response only
- All API routes use auth middleware
- Use Prisma transactions for multi-table operations

### Frontend Patterns
[Source: docs/architecture/frontend-architecture.md]

- Use TanStack Query for data fetching
- Use React Hook Form with Zod for forms
- Use MUI components (DataGrid for lists)
- Use path aliases (@/) for imports
- Service layer abstracts API calls

### Type Sharing
[Source: docs/architecture/coding-standards.md#Critical Fullstack Rules]

- Define types in `packages/shared/src/types/`
- Import from `@shared/types` in both frontend and backend
- Never duplicate type definitions

---

## Testing

### Backend API Tests
[Source: docs/architecture/testing-strategy.md]

**Test File Location:** `apps/api/tests/unit/services/productLine.service.test.ts`

**Test Cases:**
1. Create product line with valid data
2. Create product line - validation errors (missing name, invalid code)
3. Create product line - duplicate name/code error
4. Update product line - success
5. Archive product line - success (no dependencies)
6. Archive product line - blocked by active workflows
7. Archive product line - blocked by active straps
8. List product lines with filters
9. Get product line by ID
10. Get workflows for product line

**Mocking:**
- Mock Prisma client using jest.mock
- Follow patterns from existing tests in `apps/api/tests/`

---

## Migration Strategy

### Data Migration Steps

1. **Create ProductLine records** from unique `productLine` strings in Workflow table:
   - Extract unique values: "Respiration", "Blast", "Internal"
   - Create ProductLine with inferred code (first 4 chars uppercase)
   - Set sizeOption to STANDARD by default

2. **Update Workflow records** with productLineId:
   - Match by productLine string to ProductLine.name
   - Set productLineId foreign key

3. **Update StandingInventory records** with productLineId:
   - Match by productLine string to ProductLine.name
   - Set productLineId foreign key

4. **Verify migration** before removing legacy fields

### Seed Data Initial Product Lines

```typescript
const initialProductLines = [
  { name: 'Respiration', code: 'RESP', sizeOption: 'STANDARD', availableSizes: ['S', 'M', 'L'] },
  { name: 'Blast', code: 'BLST', sizeOption: 'STANDARD', availableSizes: ['S', 'M', 'L'] },
  { name: 'Internal', code: 'INTL', sizeOption: 'STANDARD', availableSizes: ['S', 'M', 'L'] },
];
```

---

## Authorization

### Role Requirements
[Source: docs/architecture/api-specification.md#Authorization Matrix]

| Endpoint | Technician | Engineer | OrderManagement | Admin |
|----------|------------|----------|-----------------|-------|
| Product Lines (Read) | Yes | Yes | Yes | Yes |
| Product Lines (Write) | No | Yes | No | Yes |

---

## Error Handling

### Standard Error Response Format
[Source: docs/architecture/api-specification.md]

```json
{
  "error": {
    "code": "PRODUCT_LINE_HAS_ACTIVE_WORKFLOWS",
    "message": "Cannot archive product line with 3 active workflows",
    "details": {
      "workflowCount": 3,
      "workflowIds": ["uuid1", "uuid2", "uuid3"]
    },
    "timestamp": "2024-01-15T10:00:00Z",
    "requestId": "req-uuid"
  }
}
```

### Error Codes for This Story
- `PRODUCT_LINE_NAME_EXISTS` - Duplicate name
- `PRODUCT_LINE_CODE_EXISTS` - Duplicate code
- `PRODUCT_LINE_HAS_ACTIVE_WORKFLOWS` - Cannot archive
- `PRODUCT_LINE_HAS_ACTIVE_STRAPS` - Cannot archive
- `PRODUCT_LINE_NOT_FOUND` - 404 error
- `SIZES_REQUIRED_FOR_STANDARD` - Missing availableSizes when sizeOption is STANDARD
