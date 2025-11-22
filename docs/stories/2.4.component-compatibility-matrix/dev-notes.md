# Dev Notes

This section contains all technical context extracted from architecture documents to implement Story 2.4: Component Compatibility Matrix. The Dev Agent should use this as the primary reference and should NOT need to read the architecture documents directly.

## Previous Story Insights

From Story 2.1 (Component Type Management):
- Component model already exists in Prisma schema with `compatibilityRules` JSON field
- ComponentRepository pattern established in `apps/api/src/repositories/component.repository.ts`
- Component CRUD endpoints functional at `/api/v1/components`
- Component categories use enum: Enclosure, PCB, Fiber, Material, Other
- SKU validation ensures uniqueness across all components
- Soft delete pattern implemented (isActive flag)

## Database Schema & Models

### ComponentCompatibility Table (Already Exists)
[Source: apps/api/src/prisma/schema.prisma:311-327]

The `ComponentCompatibility` model is ALREADY defined in the schema:

```prisma
model ComponentCompatibility {
  id            String    @id @default(uuid())
  componentAId  String    @map("component_a_id")
  componentBId  String    @map("component_b_id")
  isCompatible  Boolean   @default(true) @map("is_compatible")
  notes         String?
  createdAt     DateTime  @default(now()) @map("created_at")

  componentA    Component @relation("ComponentA", fields: [componentAId], references: [id])
  componentB    Component @relation("ComponentB", fields: [componentBId], references: [id])

  @@unique([componentAId, componentBId])
  @@map("component_compatibility")
}
```

**REQUIRED SCHEMA CHANGES:**
To meet AC #6 (effective dates for phased changes), ADD these fields:
- `effectiveDate DateTime?` - When the rule becomes active
- `expiryDate DateTime?` - When the rule expires
- `createdBy String?` - User who created the rule (for audit)

**DEFAULT STATE:** AC #2 requires default "incompatible". Current default is `true`. This must be changed to `@default(false)` in migration.

[Source: docs/architecture/data-models.md:42-58]

### Component Model (Reference)
[Source: apps/api/src/prisma/schema.prisma:124-157]

```typescript
interface Component {
  id: string;
  sku: string;
  name: string;
  category: ComponentCategory; // Enclosure | PCB | Fiber | Material | Other
  subCategory?: string;
  description?: string;
  unitOfMeasure: string;
  currentStock: number;
  reorderThreshold: number;
  compatibilityRules?: Json; // Legacy field - use ComponentCompatibility table instead
  isActive: boolean;
}
```

## File Structure & Locations

[Source: docs/architecture/unified-project-structure.md]

### Backend Files to Create:
```
apps/api/src/
├── repositories/
│   └── component-compatibility.repository.ts  [NEW]
├── services/
│   └── compatibility.service.ts               [NEW]
├── controllers/
│   └── compatibility.controller.ts            [NEW]
├── schemas/
│   └── compatibility.schema.ts                [NEW]
├── routes/
│   └── compatibility.routes.ts                [NEW]
└── prisma/
    └── migrations/
        └── YYYYMMDDHHMMSS_add_compatibility_effective_dates/ [NEW MIGRATION]
```

### Frontend Files to Create:
```
apps/web/src/
├── components/
│   └── inventory/
│       └── CompatibilityMatrix/
│           ├── index.tsx                      [NEW]
│           ├── CompatibilityMatrixGrid.tsx    [NEW]
│           ├── RuleEditor.tsx                 [NEW]
│           ├── BulkRuleCreator.tsx           [NEW]
│           └── ImportExportPanel.tsx          [NEW]
├── services/
│   └── api/
│       └── compatibilityService.ts            [NEW]
├── pages/
│   └── Inventory/
│       └── Compatibility/
│           └── index.tsx                      [NEW]
└── types/ (or use packages/shared/src/types/)
    └── compatibility.ts                       [NEW]
```

### Shared Types Location:
```
packages/shared/src/types/
└── compatibility.ts                           [NEW]
```

## API Endpoints to Implement

[Source: docs/architecture/api-specification.md]

**Base Path:** `/api/v1/compatibility`

All endpoints require authentication (Bearer JWT token).

### Endpoints:

1. **POST /api/v1/compatibility** - Create single compatibility rule
   - Body: `{ componentAId, componentBId, isCompatible, notes?, effectiveDate?, expiryDate? }`
   - Response: `201` with created rule
   - Validation: Ensure both components exist, enforce default `isCompatible=false` if not specified

2. **POST /api/v1/compatibility/bulk** - Bulk create rules for categories (AC #3)
   - Body: `{ categoryFilter: { category, subCategory? }, targetComponentIds: string[], isCompatible: boolean, effectiveDate?, expiryDate? }`
   - Response: `201` with array of created rules
   - Logic: Find all components matching category filter, create compatibility rule with each targetComponentId

3. **POST /api/v1/compatibility/check** - Validate component set (AC #4)
   - Body: `{ componentIds: string[] }`
   - Response: `200` with `{ isCompatible: boolean, incompatiblePairs: Array<{componentA, componentB, reason}> }`
   - Logic: Check all pairwise combinations, respect effective dates

4. **GET /api/v1/compatibility** - List all rules with filtering
   - Query params: `?componentId=&category=&page=&limit=`
   - Response: `200` with paginated rules

5. **GET /api/v1/compatibility/matrix** - Get matrix data optimized for UI grid (AC #5)
   - Query params: `?category=` (filter by category)
   - Response: `200` with `{ components: Component[], rules: CompatibilityRule[] }`

6. **PUT /api/v1/compatibility/:id** - Update rule
   - Body: `{ isCompatible?, notes?, effectiveDate?, expiryDate? }`
   - Response: `200` with updated rule

7. **DELETE /api/v1/compatibility/:id** - Delete rule
   - Response: `204`

8. **POST /api/v1/compatibility/export** - Export rules (AC #7)
   - Query params: `?format=json|csv`
   - Response: File download with all rules

9. **POST /api/v1/compatibility/import** - Import rules (AC #7)
   - Body: Multipart form with file upload
   - Response: `200` with `{ imported: number, errors: Array<{line, message}> }`

[Source: docs/architecture/backend-architecture.md:38-178]

## Repository Pattern

[Source: docs/architecture/backend-architecture.md:183-283]

Follow the existing `BaseRepository` pattern used in `apps/api/src/repositories/base.repository.ts`.

### ComponentCompatibilityRepository Methods:

```typescript
class ComponentCompatibilityRepository extends BaseRepository<ComponentCompatibility> {
  // Find compatibility between two specific components
  async findByComponents(componentAId: string, componentBId: string, tx?): Promise<ComponentCompatibility | null>

  // Find all rules for a component
  async findByComponent(componentId: string, tx?): Promise<ComponentCompatibility[]>

  // Bulk create multiple rules
  async bulkCreate(rules: CreateCompatibilityRule[], tx?): Promise<ComponentCompatibility[]>

  // Check if components are compatible (respects effective dates)
  async areCompatible(componentAId: string, componentBId: string, checkDate: Date = new Date(), tx?): Promise<boolean>

  // Get matrix data for UI
  async getMatrix(categoryFilter?: ComponentCategory, tx?): Promise<{ components: Component[], rules: ComponentCompatibility[] }>
}
```

Use Prisma TransactionClient for all methods to support transactions.

## Service Layer Pattern

[Source: docs/architecture/backend-architecture.md:38-178]

### CompatibilityService Methods:

```typescript
class CompatibilityService {
  constructor(
    private compatibilityRepo: ComponentCompatibilityRepository,
    private componentRepo: ComponentRepository
  ) {}

  // Create rule with validation (AC #2: default incompatible)
  async createRule(data: CreateRuleDTO): Promise<ComponentCompatibility>

  // Bulk create for category (AC #3)
  async bulkCreateForCategory(categoryFilter, targetComponentIds, isCompatible, dates): Promise<ComponentCompatibility[]>

  // Check compatibility of component set (AC #4)
  async checkCompatibility(componentIds: string[]): Promise<CompatibilityCheckResult>

  // Export rules (AC #7)
  async exportRules(format: 'json' | 'csv'): Promise<Buffer>

  // Import rules (AC #7)
  async importRules(file: Buffer, format: 'json' | 'csv'): Promise<ImportResult>
}
```

## Frontend Architecture

[Source: docs/architecture/frontend-architecture.md]

### State Management with Zustand

Create a compatibility store at `apps/web/src/stores/compatibilityStore.ts`:

```typescript
interface CompatibilityState {
  rules: Map<string, ComponentCompatibility>;
  matrix: { components: Component[], rules: ComponentCompatibility[] };

  loadMatrix: (category?: ComponentCategory) => Promise<void>;
  createRule: (rule: CreateRuleDTO) => Promise<void>;
  bulkCreateRules: (bulk: BulkCreateDTO) => Promise<void>;
  updateRule: (id: string, updates: Partial<ComponentCompatibility>) => Promise<void>;
  deleteRule: (id: string) => Promise<void>;
  checkCompatibility: (componentIds: string[]) => Promise<CompatibilityCheckResult>;
}
```

Use Zustand with immer middleware for immutable updates.

[Source: docs/architecture/frontend-architecture.md:108-191]

### Component Organization

[Source: docs/architecture/frontend-architecture.md:4-106]

Use Material-UI DataGrid for the matrix visualization (AC #5):
- Color coding: Green (compatible), Red (incompatible), Gray (no rule/undefined)
- Cell click to toggle compatibility
- Hover tooltips showing effective dates and notes
- Row/column headers showing component names

Use React Hook Form for rule editor forms.

### API Client Pattern

[Source: docs/architecture/frontend-architecture.md:254-336]

Follow existing pattern in `apps/web/src/services/api/`:
- Use axios client with interceptors
- Add Bearer token automatically
- Handle 401 with token refresh
- All methods return typed promises

## Validation with Zod

[Source: docs/architecture/tech-stack.md:40]
[Source: docs/architecture/coding-standards.md:13]

Use Zod for all input validation on both frontend and backend. Share schemas via `packages/shared/`.

### Example Schemas:

```typescript
// packages/shared/src/schemas/compatibility.schema.ts
export const CreateCompatibilityRuleSchema = z.object({
  componentAId: z.string().uuid(),
  componentBId: z.string().uuid(),
  isCompatible: z.boolean().default(false), // AC #2: fail-safe default
  notes: z.string().optional(),
  effectiveDate: z.date().optional(),
  expiryDate: z.date().optional(),
});

export const BulkCreateSchema = z.object({
  categoryFilter: z.object({
    category: z.enum(['Enclosure', 'PCB', 'Fiber', 'Material', 'Other']),
    subCategory: z.string().optional(),
  }),
  targetComponentIds: z.array(z.string().uuid()).min(1),
  isCompatible: z.boolean(),
  effectiveDate: z.date().optional(),
  expiryDate: z.date().optional(),
});

export const CompatibilityCheckSchema = z.object({
  componentIds: z.array(z.string().uuid()).min(2),
});
```

## Testing

[Source: docs/architecture/testing-strategy.md]

### Backend Tests Location:
```
apps/api/tests/
├── unit/
│   ├── services/
│   │   └── compatibility.service.test.ts
│   └── repositories/
│       └── component-compatibility.repository.test.ts
└── integration/
    └── api/
        └── compatibility.test.ts
```

### Frontend Tests Location:
```
apps/web/tests/
├── unit/
│   └── components/
│       └── inventory/
│           └── CompatibilityMatrix.test.tsx
└── integration/
    └── pages/
        └── Compatibility.test.tsx
```

### E2E Tests Location:
```
e2e/tests/
└── component-compatibility.spec.ts
```

**Testing Frameworks:**
- Backend: Jest (version 29.7+)
- Frontend: Vitest (version 1.2+)
- E2E: Playwright (version 1.41+)

[Source: docs/architecture/tech-stack.md:19-21]

### Test Coverage Requirements:
- Unit tests for all service methods
- Integration tests for all API endpoints
- Component tests for UI interactions
- E2E test for full workflow (create rule, view matrix, bulk create, export/import)

## Error Handling

[Source: docs/architecture/coding-standards.md:7-8]

Use standard error handler middleware. All API routes must use proper error handling:

```typescript
try {
  // operation
} catch (error) {
  next(error); // Pass to error handler middleware
}
```

Frontend: Show error notifications using existing notification system.

## Authentication & Authorization

[Source: docs/architecture/backend-architecture.md:286-431]

All compatibility endpoints require authentication with JWT Bearer token.

Role requirements:
- Create/Update/Delete rules: **Engineer** or **Admin**
- Read/Check compatibility: Any authenticated user

Use existing `authenticate` and `authorize` middleware:

```typescript
router.post('/compatibility',
  authenticate,
  authorize(['Engineer', 'Admin']),
  compatibilityController.createRule
);
```

## Key Technical Constraints

1. **Fail-safe Default (AC #2):** All new compatibility rules default to `isCompatible = false` unless explicitly set
2. **Effective Dates (AC #6):** Compatibility checks must respect effectiveDate and expiryDate
3. **Bidirectional Rules:** Compatibility between A→B implies B→A (ensure this in business logic)
4. **Category-based Bulk (AC #3):** Must efficiently create rules for all components in a category
5. **Real-time Updates:** Consider WebSocket updates if matrix UI needs live updates (optional enhancement)

## Migration Strategy

Create Prisma migration to add fields to existing `ComponentCompatibility` table:

```prisma
// Migration file
ALTER TABLE component_compatibility
  ADD COLUMN effective_date TIMESTAMPTZ,
  ADD COLUMN expiry_date TIMESTAMPTZ,
  ADD COLUMN created_by VARCHAR(255),
  ALTER COLUMN is_compatible SET DEFAULT false;
```

Run migration: `npx prisma migrate dev --name add_compatibility_effective_dates`

## Import/Export Format (AC #7)

**JSON Format:**
```json
{
  "version": "1.0",
  "exportDate": "2024-10-21T...",
  "rules": [
    {
      "componentASku": "ENC-D2-001",
      "componentBSku": "PCB-STD-001",
      "isCompatible": true,
      "notes": "Standard D2 compatibility",
      "effectiveDate": "2024-01-01",
      "expiryDate": null
    }
  ]
}
```

**CSV Format:**
```csv
ComponentA_SKU,ComponentB_SKU,IsCompatible,Notes,EffectiveDate,ExpiryDate
ENC-D2-001,PCB-STD-001,true,Standard D2 compatibility,2024-01-01,
```

Use SKUs for human readability in export/import. Map to IDs internally.

## No Information Found

- **Specific UI mockups:** Not provided in architecture docs. Use Material-UI DataGrid best practices.
- **WebSocket events for matrix updates:** Not specified. Implement as REST-only initially.
- **Versioning of compatibility rules:** Not required for this story.
- **Audit logging for compatibility changes:** Not explicitly required but recommended via existing AuditLog model.
