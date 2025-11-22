# Dev Notes

## Previous Story Insights

### From Story 2.1 (Component Type Management)
- Component CRUD foundation established with repository pattern extending BaseRepository
- Soft delete pattern implemented (`isActive` field) to preserve historical data
- CSV bulk import pattern established for initial data loading
- Testing patterns established with Jest (backend) and Vitest (frontend)
- Shared types pattern: all types defined in `packages/shared/src/types/`
- Service layer pattern: controllers delegate to services, services use repositories
- Authentication/authorization middleware properly configured
- MUI DataGrid used for component lists with virtualization

### From Story 1.5 (Basic Frontend Shell and Navigation)
- Navigation framework in place with role-based menu visibility
- Vitest configured for frontend integration testing with jsdom
- API service pattern established with axios interceptors
- Test patterns follow LoginPage.test.tsx and DashboardPage.test.tsx structure
- Health service pattern demonstrates API integration approach

## Data Models

### InventoryAdjustment Model
The InventoryAdjustment entity provides complete audit trail for all inventory changes, both manual and automatic.

**Database Schema:** [Source: docs/architecture/database-schema.md#Inventory adjustments table]
```sql
CREATE TABLE inventory_adjustments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    component_id UUID NOT NULL REFERENCES components(id),
    adjustment_type adjustment_type NOT NULL,
    previous_quantity DECIMAL(10,2) NOT NULL,
    new_quantity DECIMAL(10,2) NOT NULL,
    quantity_change DECIMAL(10,2) NOT NULL,
    reason TEXT NOT NULL,
    related_strap_id VARCHAR(50) REFERENCES straps(uid),
    performed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    performed_by UUID REFERENCES users(id)
);

CREATE TYPE adjustment_type AS ENUM ('Increment', 'Decrement', 'Recount', 'Consumption');
```

**Key Indexes:** [Source: docs/architecture/database-schema.md#Inventory adjustments table]
- `idx_adjustments_component` on component_id (for component history queries)
- `idx_adjustments_date` on performed_at (for date range queries)
- `idx_adjustments_strap` on related_strap_id WHERE related_strap_id IS NOT NULL (for strap-related adjustments)

**TypeScript Interface:** [Source: docs/architecture/data-models.md#InventoryAdjustment]
```typescript
interface InventoryAdjustment {
  id: string;
  componentId: string;
  adjustmentType: 'Increment' | 'Decrement' | 'Recount' | 'Consumption';
  previousQuantity: number;
  newQuantity: number;
  quantity: number;  // quantity_change in DB
  reason: string;
  relatedStrapId?: string;
  performedAt: Date;
  performedBy: string;
}
```

### Component Model (Extended for Inventory Tracking)
**Relevant Fields for This Story:** [Source: docs/architecture/data-models.md#Component]
```typescript
interface Component {
  id: string;
  sku: string;
  name: string;
  currentStock: number;         // Real-time inventory level (AC #1, #7)
  reorderThreshold: number;     // Threshold for low-stock warnings (AC #4)
  unitOfMeasure: string;
  isActive: boolean;
}
```

**Low Stock View:** [Source: docs/architecture/database-schema.md#Views]
```sql
CREATE VIEW low_stock_components AS
SELECT
    c.*,
    (c.current_stock - c.reorder_threshold) as stock_variance
FROM components c
WHERE c.is_active = true
    AND c.current_stock <= c.reorder_threshold
ORDER BY stock_variance ASC;
```

## API Specifications

### Inventory Management Endpoints
[Source: docs/architecture/api-specification.md#Component Management]

**Base Path:** `/api/v1`

**POST /components/{id}/adjust** (AC #2)
- Parameters: id (path) - Component UUID
- Request Body:
  ```typescript
  {
    adjustmentType: 'Increment' | 'Decrement' | 'Recount';
    quantity: number;  // Positive number
    reason: string;    // Non-empty explanation
  }
  ```
- Response: 200 with updated Component including new currentStock
- Authentication: Required (Bearer JWT)
- Authorization: Engineer, Admin roles only
- Creates InventoryAdjustment record atomically with Component update

**POST /inventory/bulk-adjust** (AC #5)
- Request Body:
  ```typescript
  {
    adjustments: Array<{
      componentId: string;
      adjustmentType: 'Increment' | 'Decrement' | 'Recount';
      quantity: number;
      reason: string;
    }>;
  }
  ```
- Response: 200 with array of results (success/failure per component)
  ```typescript
  {
    results: Array<{
      success: boolean;
      componentId: string;
      data?: Component;      // Present if success: true
      error?: string;        // Present if success: false
    }>;
  }
  ```
- Behavior: Partial success pattern - successful adjustments are committed even if some fail
- Use case: Periodic physical counts where some data may have issues

**POST /inventory/snapshot** (AC #6)
- Request Body:
  ```typescript
  {
    name: string;          // e.g., "January 2025 Month-End"
    description?: string;
  }
  ```
- Response: 201 with snapshot metadata
- Captures current inventory state for all components

**GET /inventory/adjustments** (AC #3)
- Query Parameters:
  - `componentId` (optional) - Filter by specific component
  - `startDate` (optional) - ISO date string
  - `endDate` (optional) - ISO date string
  - `userId` (optional) - Filter by user who performed adjustment
  - `page` (optional) - Pagination page number
  - `limit` (optional) - Results per page
- Response: 200 with paginated adjustment history
- Returns: timestamp, user name, adjustment type, quantities, reason

**GET /inventory/levels** (AC #1, #7)
- Query Parameters:
  - `category` (optional) - Filter by component category
  - `lowStock` (boolean, optional) - Only show components at/below reorder threshold
  - `includeInactive` (boolean, optional) - Include soft-deleted components
- Response: 200 with real-time inventory levels for all matching components
- Returns: Component with currentStock, reorderThreshold, calculated variance

### Authentication & Authorization
[Source: docs/architecture/backend-architecture.md#Authentication and Authorization]
- All endpoints require JWT Bearer token authentication via `authenticate` middleware
- Adjustment endpoints require `authorize(['Engineer', 'Admin'])` middleware
- Read-only endpoints (GET /inventory/levels, GET /inventory/adjustments) accessible to all authenticated users
- Token payload provides userId for tracking who performed adjustments

## Frontend Architecture Patterns

### Component Organization
[Source: docs/architecture/frontend-architecture.md#Component Organization]
```text
apps/web/src/
├── pages/
│   └── Inventory/
│       └── InventoryDashboard.tsx          (AC #1, #4)
├── components/
│   └── inventory/
│       ├── AdjustmentDialog.tsx            (AC #2)
│       ├── AdjustmentHistory.tsx           (AC #3)
│       ├── BulkAdjustmentDialog.tsx        (AC #5)
│       ├── SnapshotDialog.tsx              (AC #6)
│       └── StockLevelIndicator.tsx         (AC #4)
├── services/
│   └── inventoryService.ts                 (AC #7)
└── stores/
    └── inventoryStore.ts                   (AC #1, #4)
```

### State Management Pattern
[Source: docs/architecture/frontend-architecture.md#State Management Architecture]
Use Zustand for inventory state management with optimistic updates:

```typescript
// stores/inventoryStore.ts
import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';

interface InventoryState {
  components: Map<string, Component>;  // componentId -> Component
  lowStockComponents: string[];        // componentIds below threshold
  adjustmentHistory: InventoryAdjustment[];

  // Actions
  loadInventoryLevels: () => Promise<void>;
  adjustInventoryOptimistic: (componentId: string, adjustment: AdjustmentData) => void;
  reconcileFromServer: (componentId: string, serverData: Component) => void;
  loadAdjustmentHistory: (filters?: HistoryFilters) => Promise<void>;
}

export const useInventoryStore = create<InventoryState>()(
  immer((set, get) => ({
    // Implementation following kanbanStore pattern from frontend-architecture.md
  }))
);
```

### Form Handling Pattern
[Source: docs/architecture/tech-stack.md#Form Handling]
Use React Hook Form 7.48+ for adjustment forms:

```typescript
// components/inventory/AdjustmentDialog.tsx
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { adjustmentSchema } from '@/schemas/adjustment.schema';

const { register, handleSubmit, formState: { errors } } = useForm({
  resolver: zodResolver(adjustmentSchema)
});
```

### Data Fetching Pattern
[Source: docs/architecture/tech-stack.md#Data Fetching]
Use TanStack Query 5.17+ for server state management with caching:

```typescript
// In InventoryDashboard.tsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const { data: inventoryLevels } = useQuery({
  queryKey: ['inventory', 'levels', filters],
  queryFn: () => inventoryService.getInventoryLevels(filters),
  refetchInterval: 30000  // Refresh every 30s for real-time accuracy
});

const adjustMutation = useMutation({
  mutationFn: inventoryService.adjustInventory,
  onSuccess: () => queryClient.invalidateQueries(['inventory'])
});
```

### Visual Threshold Indicators (AC #4)
[Source: docs/architecture/tech-stack.md#UI Component Library - Material-UI]
Use MUI components for kanban-style visual warnings:

```typescript
// components/inventory/StockLevelIndicator.tsx
import { Chip } from '@mui/material';

const getStockStatus = (current: number, threshold: number) => {
  const variance = current - threshold;
  if (variance <= 0) return { label: 'Critical', color: 'error' };
  if (variance <= threshold * 0.2) return { label: 'Low', color: 'warning' };
  return { label: 'OK', color: 'success' };
};

<Chip
  label={status.label}
  color={status.color}
  size="small"
/>
```

## Backend Architecture Patterns

### Repository Pattern
[Source: docs/architecture/backend-architecture.md#Data Access Layer]
Extend BaseRepository for inventory operations:

```typescript
// repositories/inventory.repository.ts
import { BaseRepository } from './base.repository';
import { InventoryAdjustment, Prisma } from '@prisma/client';

export class InventoryRepository extends BaseRepository<InventoryAdjustment> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'inventoryAdjustment');
  }

  async findByComponent(
    componentId: string,
    options?: { startDate?: Date; endDate?: Date },
    tx?: Prisma.TransactionClient
  ): Promise<InventoryAdjustment[]> {
    const client = tx || this.prisma;
    return client.inventoryAdjustment.findMany({
      where: {
        componentId,
        ...(options?.startDate && { performedAt: { gte: options.startDate } }),
        ...(options?.endDate && { performedAt: { lte: options.endDate } })
      },
      include: {
        performedBy: { select: { name: true, email: true } }
      },
      orderBy: { performedAt: 'desc' }
    });
  }
}

// repositories/snapshot.repository.ts
import { BaseRepository } from './base.repository';
import { InventorySnapshot, Prisma } from '@prisma/client';

export class SnapshotRepository extends BaseRepository<InventorySnapshot> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'inventorySnapshot');
  }

  async createSnapshot(
    name: string,
    description: string | undefined,
    snapshotData: SnapshotData,
    userId: string,
    tx?: Prisma.TransactionClient
  ): Promise<InventorySnapshot> {
    const client = tx || this.prisma;
    return client.inventorySnapshot.create({
      data: {
        name,
        description,
        snapshotData,
        createdBy: userId
      }
    });
  }
}
```

### Service Layer Pattern
[Source: docs/architecture/backend-architecture.md#Service Architecture]
Services contain business logic and use transactions for atomic operations:

```typescript
// services/inventory.service.ts
import { PrismaClient } from '@prisma/client';
import { InventoryRepository } from '../repositories/inventory.repository';
import { ComponentRepository } from '../repositories/component.repository';
import { AppError } from '../utils/errors';

export class InventoryService {
  constructor(
    private prisma: PrismaClient,
    private inventoryRepo: InventoryRepository,
    private componentRepo: ComponentRepository,
    private snapshotRepo: SnapshotRepository
  ) {}

  async adjustInventory(
    componentId: string,
    adjustmentType: AdjustmentType,
    quantity: number,
    reason: string,
    userId: string
  ): Promise<Component> {
    return await this.prisma.$transaction(async (tx) => {
      // Get component with row lock
      const component = await this.componentRepo.findByIdForUpdate(componentId, tx);
      if (!component) throw new AppError('Component not found', 404);

      // Calculate new quantity
      let newQuantity: number;
      switch (adjustmentType) {
        case 'Increment':
          newQuantity = component.currentStock + quantity;
          break;
        case 'Decrement':
          newQuantity = component.currentStock - quantity;
          if (newQuantity < 0) throw new AppError('Cannot reduce stock below zero', 400);
          break;
        case 'Recount':
          newQuantity = quantity;  // Set to exact count
          break;
      }

      // Create adjustment record
      await this.inventoryRepo.create({
        componentId,
        adjustmentType,
        previousQuantity: component.currentStock,
        newQuantity,
        quantityChange: newQuantity - component.currentStock,
        reason,
        performedBy: userId,
        performedAt: new Date()
      }, tx);

      // Update component stock
      const updated = await this.componentRepo.update(
        componentId,
        { currentStock: newQuantity },
        tx
      );

      return updated;
    });
  }

  async bulkAdjustInventory(adjustments: AdjustmentData[], userId: string) {
    // IMPORTANT: This uses partial success pattern (not all-or-nothing)
    // Individual adjustment failures are caught and reported, allowing other adjustments to succeed
    // This is optimal for periodic physical counts where some data may have issues
    return await this.prisma.$transaction(async (tx) => {
      const results = [];
      for (const adj of adjustments) {
        try {
          const result = await this.adjustInventory(
            adj.componentId, adj.adjustmentType, adj.quantity, adj.reason, userId
          );
          results.push({ success: true, componentId: adj.componentId, data: result });
        } catch (error) {
          // Catch individual failures - continue processing remaining adjustments
          results.push({ success: false, componentId: adj.componentId, error: error.message });
        }
      }
      return results; // Returns array with mix of successes and failures
    });
  }

  async createSnapshot(name: string, description: string | undefined, userId: string): Promise<InventorySnapshot> {
    // Fetch all active components with current inventory levels
    const components = await this.componentRepo.findMany({ isActive: true });

    const snapshotData: SnapshotData = {
      snapshotDate: new Date(),
      components: components.map(c => ({
        componentId: c.id,
        sku: c.sku,
        name: c.name,
        currentStock: c.currentStock,
        reorderThreshold: c.reorderThreshold
      }))
    };

    return await this.snapshotRepo.createSnapshot(name, description, snapshotData, userId);
  }
}
```

### Controller Pattern
[Source: docs/architecture/backend-architecture.md#Controller Template]
Controllers handle HTTP requests and delegate to services:

```typescript
// controllers/inventory.controller.ts
import { Request, Response, NextFunction } from 'express';
import { InventoryService } from '../services/inventory.service';
import { AppError } from '../utils/errors';

export class InventoryController {
  constructor(private inventoryService: InventoryService) {}

  async adjustInventory(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const { adjustmentType, quantity, reason } = req.body;
      const userId = req.user!.id;

      const updated = await this.inventoryService.adjustInventory(
        id, adjustmentType, quantity, reason, userId
      );

      res.json(updated);
    } catch (error) {
      next(error);
    }
  }

  // Additional controller methods...
}
```

### Transaction Pattern (Critical for Inventory Accuracy)
[Source: docs/architecture/coding-standards.md#Database Transactions]
ALWAYS use Prisma transactions for inventory adjustments to ensure atomicity:
- Component stock update and adjustment record creation must be atomic
- Use row-level locking (`findByIdForUpdate`) to prevent race conditions
- Transaction ensures consistency even with concurrent adjustments
- On error, entire transaction rolls back automatically

## File Locations

### Backend Files
[Source: docs/architecture/unified-project-structure.md]
- Controllers: `apps/api/src/controllers/inventory.controller.ts`
- Services: `apps/api/src/services/inventory.service.ts`
- Repositories:
  - `apps/api/src/repositories/inventory.repository.ts` (for InventoryAdjustment)
  - `apps/api/src/repositories/snapshot.repository.ts` (for InventorySnapshot)
- Schemas: `apps/api/src/schemas/inventory.schema.ts`
- Routes: Add to `apps/api/src/routes/` or register in main app.ts
- Prisma schema: `apps/api/src/prisma/schema.prisma`
- Migrations: `apps/api/src/prisma/migrations/` (create migration for inventory_snapshots table)

### Frontend Files
[Source: docs/architecture/unified-project-structure.md]
- Pages: `apps/web/src/pages/Inventory/InventoryDashboard.tsx`
- Components: `apps/web/src/components/inventory/` (AdjustmentDialog.tsx, AdjustmentHistory.tsx, BulkAdjustmentDialog.tsx, SnapshotDialog.tsx, StockLevelIndicator.tsx)
- Services: `apps/web/src/services/inventoryService.ts`
- Stores: `apps/web/src/stores/inventoryStore.ts`
- Schemas: `apps/web/src/schemas/adjustment.schema.ts` (client-side validation)

### Shared Types
[Source: docs/architecture/coding-standards.md#Type Sharing]
- CRITICAL: Define ALL inventory types in `packages/shared/src/types/inventory.types.ts`
- Import from `@shared/types` in both frontend and backend
- NEVER duplicate type definitions
- Required interfaces for this story:
  ```typescript
  // packages/shared/src/types/inventory.types.ts
  export interface InventoryAdjustment {
    id: string;
    componentId: string;
    adjustmentType: AdjustmentType;
    previousQuantity: number;
    newQuantity: number;
    quantity: number;  // quantity_change in DB
    reason: string;
    relatedStrapId?: string;
    performedAt: Date;
    performedBy: string;
  }

  export interface InventorySnapshot {
    id: string;
    name: string;
    description?: string;
    snapshotData: SnapshotData;
    createdAt: Date;
    createdBy: string;
  }

  export interface SnapshotData {
    snapshotDate: Date;
    components: Array<{
      componentId: string;
      sku: string;
      name: string;
      currentStock: number;
      reorderThreshold: number;
    }>;
  }

  export type AdjustmentType = 'Increment' | 'Decrement' | 'Recount' | 'Consumption';
  ```

### Test Files
[Source: docs/architecture/testing-strategy.md#Test Organization]
- Backend Unit: `apps/api/tests/unit/services/inventory.service.test.ts`
- Backend Integration: `apps/api/tests/integration/api/inventory.test.ts`
- Frontend Integration: `apps/web/tests/integration/InventoryDashboard.test.tsx`, `apps/web/tests/integration/AdjustmentDialog.test.tsx`

## Technical Constraints

### Technology Stack
[Source: docs/architecture/tech-stack.md]
- **Backend:** TypeScript 5.3+, Express 4.18+, Prisma 5.7+ (ORM)
- **Frontend:** TypeScript 5.3+, React 18.2+, Material-UI 5.15+
- **Validation:** Zod 3.22+ (frontend and backend)
- **State Management:** Zustand 4.4+ (client state), TanStack Query 5.17+ (server state)
- **Form Handling:** React Hook Form 7.48+
- **Testing:** Jest 29.7+ (backend), Vitest 1.2+ (frontend)
- **Database:** PostgreSQL 15+ with ACID compliance for inventory accuracy

### Decimal Precision for Inventory
[Source: docs/architecture/database-schema.md#Components]
- Use `DECIMAL(10,2)` for all quantity fields
- Supports fractional units (e.g., meters of fiber: 2.5m)
- Prevents floating-point precision errors
- Use JavaScript `Number` type but validate precision in Zod schemas

### Real-Time Requirements (AC #7)
- Inventory queries must reflect current state immediately after adjustments
- Use database transactions to ensure read-after-write consistency
- Consider implementing WebSocket broadcasts for multi-user scenarios (future enhancement)
- TanStack Query refetchInterval for periodic polling as interim solution

## Coding Standards

[Source: docs/architecture/coding-standards.md#Critical Fullstack Rules]

**CRITICAL RULES - MUST FOLLOW:**
1. **Type Sharing:** Define types in `packages/shared`, import everywhere
2. **API Calls:** Use inventoryService layer, never direct axios calls
3. **Environment Variables:** Access through config objects only
4. **Error Handling:** All routes use standard error handler middleware
5. **State Updates:** Never mutate - use Zustand immer middleware
6. **Database Transactions:** ALL inventory adjustments MUST use transactions
7. **Component Imports:** Use `@/` path aliases
8. **Validation:** Zod schemas for ALL user input
9. **Async Operations:** Handle loading and error states in UI

**Naming Conventions:** [Source: docs/architecture/coding-standards.md#Naming Conventions]
- Components: PascalCase (`AdjustmentDialog.tsx`)
- Hooks: camelCase with 'use' (`useInventory.ts`)
- API Routes: kebab-case (`/inventory/bulk-adjust`)
- Database Tables: snake_case (`inventory_adjustments`)

### Validation Requirements
[Source: docs/architecture/coding-standards.md#Validation]
Use Zod for all adjustment input validation:

```typescript
// schemas/inventory.schema.ts
import { z } from 'zod';

export const adjustmentSchema = z.object({
  componentId: z.string().uuid(),
  adjustmentType: z.enum(['Increment', 'Decrement', 'Recount']),
  quantity: z.number().positive(),
  reason: z.string().min(1).max(500)
});

export const bulkAdjustmentSchema = z.object({
  adjustments: z.array(adjustmentSchema).min(1).max(100)  // Limit bulk size
});
```

## Security Considerations

### Authorization
[Source: docs/architecture/backend-architecture.md#Middleware/Guards]
- **Critical:** Only Engineer and Admin roles can perform inventory adjustments
- Use `authorize(['Engineer', 'Admin'])` middleware on all POST endpoints
- All users can view inventory levels and adjustment history (read-only)
- Implement in routes:
  ```typescript
  router.post('/components/:id/adjust',
    authenticate,
    authorize(['Engineer', 'Admin']),
    inventoryController.adjustInventory
  );
  ```

### Input Validation
[Source: docs/architecture/coding-standards.md#Validation]
- Validate ALL adjustment data with Zod schemas on both frontend and backend
- Prevent negative inventory (check in service layer)
- Sanitize reason text to prevent injection
- Validate quantity is positive number
- Validate componentId exists before adjustment
- Validate adjustmentType matches enum values

### Audit Trail (AC #3)
[Source: docs/architecture/data-models.md#InventoryAdjustment]
- Every adjustment creates immutable InventoryAdjustment record
- Track: who performed adjustment, when, what changed, why
- Include previous and new quantities for full audit trail
- Cannot delete or modify adjustment history
- Used for compliance and troubleshooting

## Performance Optimization

### Database Optimization
[Source: docs/architecture/database-schema.md#Inventory adjustments table]
- Use indexes for frequent queries:
  - `idx_adjustments_component` for component history
  - `idx_adjustments_date` for date range queries
- Use `low_stock_components` view for efficient threshold queries (AC #4)
- Use pagination for adjustment history to avoid loading large datasets
- Use row-level locking in transactions to prevent race conditions

### Frontend Optimization
[Source: docs/architecture/tech-stack.md#Data Fetching]
- Use TanStack Query caching to reduce API calls
- Implement optimistic updates for immediate UI feedback
- Use MUI DataGrid virtualization for large component lists
- Lazy load adjustment history and bulk dialogs
- Debounce search/filter inputs

### Bulk Operations (AC #5)
- Limit bulk adjustments to 100 components per request
- Process in single transaction for consistency
- Provide progress feedback for large batches
- Return detailed results (success/failure per component)

## Snapshot/Checkpoint Feature (AC #6)

### Purpose
Month-end reconciliation requires capturing point-in-time inventory state for:
- Financial reporting
- Audit compliance
- Variance analysis
- Historical tracking

### Implementation Approach
**NEW TABLE TO BE CREATED IN THIS STORY**

**Snapshot Table Schema (to be added to database-schema.md):**
```sql
CREATE TABLE inventory_snapshots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    snapshot_data JSONB NOT NULL,  -- Complete component inventory at time
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id)
);

CREATE INDEX idx_snapshots_date ON inventory_snapshots(created_at);
CREATE INDEX idx_snapshots_created_by ON inventory_snapshots(created_by);
```

**Snapshot Data Structure:**
```typescript
{
  snapshotDate: Date,
  components: Array<{
    componentId: string,
    sku: string,
    name: string,
    currentStock: number,
    reorderThreshold: number
  }>
}
```

**Service Method:**
```typescript
async createSnapshot(name: string, description: string, userId: string) {
  const components = await this.componentRepo.findMany({ isActive: true });
  const snapshotData = {
    snapshotDate: new Date(),
    components: components.map(c => ({
      componentId: c.id,
      sku: c.sku,
      name: c.name,
      currentStock: c.currentStock,
      reorderThreshold: c.reorderThreshold
    }))
  };

  return await this.snapshotRepo.create({
    name, description, snapshotData, createdBy: userId
  });
}
```

## CSV Bulk Import for Bulk Adjustments (AC #5)

### CSV Format
Expected columns:
1. `sku` (required) - Component SKU to identify component
2. `adjustmentType` (required) - Increment/Decrement/Recount
3. `quantity` (required) - Positive number
4. `reason` (required) - Explanation for adjustment

### Import Flow
1. User uploads CSV file in BulkAdjustmentDialog
2. Frontend parses CSV (use papaparse or similar)
3. Map SKU to componentId via component lookup
4. Validate each row with Zod schema
5. Preview changes to user before submission
6. Submit validated adjustments to POST `/inventory/bulk-adjust`
7. Display results with success/error per component

## Integration with Future Stories

### Story 2.2 (PCB Serial Numbers)
- When PCB assigned to strap, do NOT adjust inventory (PCBs tracked individually)
- PCB availability is status-based, not quantity-based

### Story 2.4 (Component Compatibility Matrix)
- No direct integration with inventory tracking
- Compatibility affects what can be used together, not quantities

### Future Workflow Integration
- Workflow step completion will trigger automatic inventory consumption
- Use `adjustmentType: 'Consumption'` with `relatedStrapId`
- Implement in Workflow service, not this story
