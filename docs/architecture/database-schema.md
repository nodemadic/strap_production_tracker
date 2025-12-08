# Database Schema

> **Database:** SQLite (all environments)
> **ORM:** Prisma 6.17+
> **Migration:** Story 6.6 - Migrated from PostgreSQL to SQLite for serverless compatibility

## SQLite Considerations

SQLite differs from PostgreSQL in several ways that affect schema design:

| PostgreSQL Feature | SQLite Equivalent |
|-------------------|-------------------|
| `uuid_generate_v4()` | Application-generated UUIDs (`crypto.randomUUID()`) |
| `ENUM` types | `TEXT` with application validation (Zod) |
| Triggers | Prisma middleware / service layer |
| Views | Cached service queries |
| `FOR UPDATE` locking | Application-level optimistic locking |
| `TIMESTAMPTZ` | `TEXT` (ISO 8601 format) |

## Prisma Schema

```prisma
// prisma/schema.prisma

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")  // file:./data/strap-db.sqlite (local) or file:/tmp/strap-db.sqlite (Lambda)
}

generator client {
  provider = "prisma-client-js"
}

// ============================================
// USER MANAGEMENT
// ============================================

model User {
  id            String    @id @default(uuid())
  email         String    @unique
  name          String
  passwordHash  String    @map("password_hash")
  role          String    @default("Technician")  // Engineer, OrderManagement, Technician, Admin
  isActive      Boolean   @default(true) @map("is_active")
  createdAt     DateTime  @default(now()) @map("created_at")
  lastLoginAt   DateTime? @map("last_login_at")
  updatedAt     DateTime  @updatedAt @map("updated_at")

  // Relations
  createdComponents      Component[]           @relation("ComponentCreator")
  flashedPcbs            Pcb[]                 @relation("PcbFlasher")
  testedPcbs             Pcb[]                 @relation("PcbTester")
  createdWorkflows       Workflow[]            @relation("WorkflowCreator")
  createdStraps          Strap[]               @relation("StrapCreator")
  assignedStraps         Strap[]               @relation("StrapAssignee")
  createdOrders          Order[]               @relation("OrderCreator")
  inventoryAdjustments   InventoryAdjustment[] @relation("AdjustmentPerformer")
  compatibilityCreated   ComponentCompatibility[] @relation("CompatibilityCreator")
  auditLogs              AuditLog[]            @relation("AuditUser")
  standingAdjustments    StandingInventoryAdjustment[] @relation("StandingAdjuster")

  @@index([email])
  @@index([role])
  @@map("users")
}

// ============================================
// COMPONENT & INVENTORY
// ============================================

model Component {
  id               String    @id @default(uuid())
  sku              String    @unique
  name             String
  category         String    // Enclosure, PCB, Fiber, Material, Other
  subCategory      String?   @map("sub_category")
  unitOfMeasure    String    @default("ea") @map("unit_of_measure")
  currentStock     Float     @default(0) @map("current_stock")
  reorderThreshold Float     @default(0) @map("reorder_threshold")
  compatibilityRules String  @default("{}") @map("compatibility_rules")  // JSON string
  metadata         String    @default("{}") // JSON string
  isActive         Boolean   @default(true) @map("is_active")
  createdAt        DateTime  @default(now()) @map("created_at")
  createdById      String?   @map("created_by")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  // Relations
  createdBy              User?                    @relation("ComponentCreator", fields: [createdById], references: [id])
  pcbs                   Pcb[]
  adjustments            InventoryAdjustment[]
  compatibilityAsA       ComponentCompatibility[] @relation("CompatibilityComponentA")
  compatibilityAsB       ComponentCompatibility[] @relation("CompatibilityComponentB")

  @@index([sku])
  @@index([category])
  @@map("components")
}

model Pcb {
  id               String    @id @default(uuid())
  serialNumber     String    @unique @map("serial_number")  // 6-digit, zero-padded
  componentId      String    @map("component_id")
  status           String    @default("Unflashed")  // Unflashed, Flashed, Available, Assigned, InUse, Failed, Salvaged, Quarantined
  firmwareVersion  String?   @map("firmware_version")
  testStatus       String?   @map("test_status")  // Pending, Pass, Fail
  testResults      String    @default("{}") @map("test_results")  // JSON string
  currentStrapId   String?   @map("current_strap_id")
  quarantineReason String?   @map("quarantine_reason")
  history          String    @default("[]")  // JSON array string
  flashedAt        DateTime? @map("flashed_at")
  flashedById      String?   @map("flashed_by")
  testedAt         DateTime? @map("tested_at")
  testedById       String?   @map("tested_by")
  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  // Relations
  component        Component @relation(fields: [componentId], references: [id])
  flashedBy        User?     @relation("PcbFlasher", fields: [flashedById], references: [id])
  testedBy         User?     @relation("PcbTester", fields: [testedById], references: [id])
  straps           Strap[]

  @@index([serialNumber])
  @@index([status])
  @@index([currentStrapId])
  @@map("pcbs")
}

model InventoryAdjustment {
  id               String   @id @default(uuid())
  componentId      String   @map("component_id")
  adjustmentType   String   @map("adjustment_type")  // Increment, Decrement, Recount, Consumption
  previousQuantity Float    @map("previous_quantity")
  newQuantity      Float    @map("new_quantity")
  quantityChange   Float    @map("quantity_change")
  reason           String
  relatedStrapId   String?  @map("related_strap_id")
  performedAt      DateTime @default(now()) @map("performed_at")
  performedById    String?  @map("performed_by")

  // Relations
  component        Component @relation(fields: [componentId], references: [id])
  performedBy      User?     @relation("AdjustmentPerformer", fields: [performedById], references: [id])
  relatedStrap     Strap?    @relation(fields: [relatedStrapId], references: [uid])

  @@index([componentId])
  @@index([performedAt])
  @@index([relatedStrapId])
  @@map("inventory_adjustments")
}

model ComponentCompatibility {
  id            String   @id @default(uuid())
  componentAId  String   @map("component_a_id")
  componentBId  String   @map("component_b_id")
  isCompatible  Boolean  @default(false) @map("is_compatible")
  notes         String?
  createdAt     DateTime @default(now()) @map("created_at")
  createdById   String?  @map("created_by")

  // Relations
  componentA    Component @relation("CompatibilityComponentA", fields: [componentAId], references: [id])
  componentB    Component @relation("CompatibilityComponentB", fields: [componentBId], references: [id])
  createdBy     User?     @relation("CompatibilityCreator", fields: [createdById], references: [id])

  @@unique([componentAId, componentBId])
  @@index([componentAId, componentBId])
  @@map("component_compatibility")
}

// ============================================
// WORKFLOW
// ============================================

model Workflow {
  id                 String    @id @default(uuid())
  name               String
  version            Int       @default(1)
  productLine        String    @map("product_line")
  description        String?
  steps              String    // JSON string - array of workflow steps
  status             String    @default("Draft")  // Draft, Published, Archived
  sizeConfiguration  String?   @map("size_configuration")  // JSON string
  isActive           Boolean   @default(true) @map("is_active")
  isDefault          Boolean   @default(false) @map("is_default")
  createdAt          DateTime  @default(now()) @map("created_at")
  createdById        String?   @map("created_by")
  updatedAt          DateTime  @updatedAt @map("updated_at")

  // Relations
  createdBy          User?     @relation("WorkflowCreator", fields: [createdById], references: [id])
  straps             Strap[]

  @@unique([name, version])
  @@index([productLine])
  @@map("workflows")
}

// ============================================
// PRODUCTION (STRAPS)
// ============================================

model Strap {
  uid               String    @id  // Format: PRODUCT-YYYY-NNNN (e.g., RESP-2024-0001)
  workflowId        String    @map("workflow_id")
  workflowVersion   Int       @map("workflow_version")
  workflowSnapshot  String    @map("workflow_snapshot")  // JSON string
  currentStepIndex  Int       @default(0) @map("current_step_index")
  status            String    @default("Queued")  // Queued, InProgress, Blocked, Testing, Complete, Scrapped
  priority          String    @default("Normal")  // Low, Normal, High, Urgent
  size              String?   // S, M, L, XL, etc.
  components        String    @default("[]")  // JSON array string
  pcbId             String?   @map("pcb_id")
  orderId           String?   @map("order_id")
  productionNotes   String?   @map("production_notes")
  stepHistory       String    @default("[]") @map("step_history")  // JSON array string
  scrapReason       String?   @map("scrap_reason")
  startedAt         DateTime  @default(now()) @map("started_at")
  completedAt       DateTime? @map("completed_at")
  scrappedAt        DateTime? @map("scrapped_at")
  createdById       String?   @map("created_by")
  assignedToId      String?   @map("assigned_to")
  updatedAt         DateTime  @updatedAt @map("updated_at")

  // Relations
  workflow          Workflow  @relation(fields: [workflowId], references: [id])
  pcb               Pcb?      @relation(fields: [pcbId], references: [id])
  order             Order?    @relation(fields: [orderId], references: [id])
  createdBy         User?     @relation("StrapCreator", fields: [createdById], references: [id])
  assignedTo        User?     @relation("StrapAssignee", fields: [assignedToId], references: [id])
  inventoryAdjustments InventoryAdjustment[]

  @@index([status])
  @@index([workflowId])
  @@index([orderId])
  @@index([pcbId])
  @@index([priority, startedAt])
  @@map("straps")
}

// ============================================
// ORDERS
// ============================================

model Order {
  id                String    @id @default(uuid())
  orderNumber       String    @unique @map("order_number")
  customer          String    // JSON string
  items             String    // JSON string
  status            String    @default("Draft")  // Draft, Confirmed, InProduction, ReadyToShip, Shipped, Delivered, Cancelled
  requestedDelivery DateTime  @map("requested_delivery")
  estimatedDelivery DateTime? @map("estimated_delivery")
  allocatedStraps   String    @default("[]") @map("allocated_straps")  // JSON array of strap UIDs
  shippingInfo      String?   @map("shipping_info")  // JSON string
  notes             String?
  createdAt         DateTime  @default(now()) @map("created_at")
  createdById       String?   @map("created_by")
  updatedAt         DateTime  @updatedAt @map("updated_at")

  // Relations
  createdBy         User?     @relation("OrderCreator", fields: [createdById], references: [id])
  straps            Strap[]

  @@index([orderNumber])
  @@index([status])
  @@index([requestedDelivery])
  @@map("orders")
}

// ============================================
// STANDING INVENTORY
// ============================================

model StandingInventory {
  id            String    @id @default(uuid())
  productLine   String    @map("product_line")
  targetCount   Int       @map("target_count")
  currentCount  Int       @default(0) @map("current_count")
  trackingMode  String    @map("tracking_mode")  // TOTAL, PER_SIZE
  size          String?   // S, M, L, XL - required if trackingMode=PER_SIZE
  isActive      Boolean   @default(true) @map("is_active")
  createdAt     DateTime  @default(now()) @map("created_at")
  updatedAt     DateTime  @updatedAt @map("updated_at")

  // Relations
  adjustments   StandingInventoryAdjustment[]

  @@unique([productLine, size])
  @@index([productLine, isActive])
  @@map("standing_inventory")
}

model StandingInventoryAdjustment {
  id            String   @id @default(uuid())
  inventoryId   String   @map("inventory_id")
  previousCount Int      @map("previous_count")
  newCount      Int      @map("new_count")
  adjustedById  String   @map("adjusted_by")
  adjustedAt    DateTime @default(now()) @map("adjusted_at")
  reason        String?

  // Relations
  inventory     StandingInventory @relation(fields: [inventoryId], references: [id], onDelete: Cascade)
  adjustedBy    User              @relation("StandingAdjuster", fields: [adjustedById], references: [id])

  @@index([inventoryId])
  @@index([adjustedAt])
  @@map("standing_inventory_adjustments")
}

// ============================================
// AUDIT LOG
// ============================================

model AuditLog {
  id          String   @id @default(uuid())
  entityType  String   @map("entity_type")
  entityId    String   @map("entity_id")
  action      String
  changes     String?  // JSON string
  userId      String?  @map("user_id")
  ipAddress   String?  @map("ip_address")
  userAgent   String?  @map("user_agent")
  createdAt   DateTime @default(now()) @map("created_at")

  // Relations
  user        User?    @relation("AuditUser", fields: [userId], references: [id])

  @@index([entityType, entityId])
  @@index([userId])
  @@index([createdAt])
  @@map("audit_logs")
}
```

## Application-Layer Logic (Replaces PostgreSQL Features)

### UUID Generation

```typescript
// services/helpers/uuid.helper.ts
import { randomUUID } from 'crypto';

export function generateUUID(): string {
  return randomUUID();
}
```

### Next PCB Serial Number

```typescript
// services/pcb.service.ts
export async function getNextPcbSerial(): Promise<string> {
  const maxPcb = await prisma.pcb.findFirst({
    orderBy: { serialNumber: 'desc' },
    select: { serialNumber: true }
  });

  if (!maxPcb) {
    return '000001';
  }

  const nextNumber = parseInt(maxPcb.serialNumber, 10) + 1;
  return nextNumber.toString().padStart(6, '0');
}
```

### Updated At Middleware

```typescript
// prisma/middleware.ts
import { Prisma } from '@prisma/client';

// Note: Prisma handles @updatedAt automatically, but for custom logic:
export function updatedAtMiddleware(): Prisma.Middleware {
  return async (params, next) => {
    if (params.action === 'update' || params.action === 'updateMany') {
      params.args.data = {
        ...params.args.data,
        updatedAt: new Date()
      };
    }
    return next(params);
  };
}
```

### Cached Queries (Replaces Views)

```typescript
// services/component.service.ts

// Replaces: CREATE VIEW low_stock_components
export async function getLowStockComponents() {
  return prisma.component.findMany({
    where: {
      isActive: true,
      currentStock: { lte: prisma.component.fields.reorderThreshold }
    },
    orderBy: {
      currentStock: 'asc'
    }
  });
}

// Replaces: CREATE VIEW available_pcbs
export async function getAvailablePcbs() {
  return prisma.pcb.findMany({
    where: {
      status: { in: ['Available', 'Salvaged'] },
      testStatus: 'Pass'
    },
    include: {
      component: {
        select: { name: true, sku: true }
      }
    },
    orderBy: { serialNumber: 'asc' }
  });
}

// Replaces: CREATE VIEW active_production
export async function getActiveProduction() {
  return prisma.strap.findMany({
    where: {
      status: { in: ['Queued', 'InProgress', 'Blocked', 'Testing'] }
    },
    include: {
      workflow: {
        select: { name: true, productLine: true }
      },
      assignedTo: {
        select: { name: true }
      },
      order: {
        select: { orderNumber: true }
      }
    },
    orderBy: [
      { priority: 'desc' },
      { startedAt: 'asc' }
    ]
  });
}
```

## Enum Validation (Application Layer)

```typescript
// schemas/enums.ts
import { z } from 'zod';

export const UserRole = z.enum(['Engineer', 'OrderManagement', 'Technician', 'Admin']);
export const ComponentCategory = z.enum(['Enclosure', 'PCB', 'Fiber', 'Material', 'Other']);
export const PcbStatus = z.enum(['Unflashed', 'Flashed', 'Available', 'Assigned', 'InUse', 'Failed', 'Salvaged', 'Quarantined']);
export const TestStatus = z.enum(['Pending', 'Pass', 'Fail']);
export const StrapStatus = z.enum(['Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped']);
export const StrapPriority = z.enum(['Low', 'Normal', 'High', 'Urgent']);
export const OrderStatus = z.enum(['Draft', 'Confirmed', 'InProduction', 'ReadyToShip', 'Shipped', 'Delivered', 'Cancelled']);
export const WorkflowStatus = z.enum(['Draft', 'Published', 'Archived']);
export const AdjustmentType = z.enum(['Increment', 'Decrement', 'Recount', 'Consumption']);
export const TrackingMode = z.enum(['TOTAL', 'PER_SIZE']);

// Type exports
export type UserRole = z.infer<typeof UserRole>;
export type ComponentCategory = z.infer<typeof ComponentCategory>;
export type PcbStatus = z.infer<typeof PcbStatus>;
export type TestStatus = z.infer<typeof TestStatus>;
export type StrapStatus = z.infer<typeof StrapStatus>;
export type StrapPriority = z.infer<typeof StrapPriority>;
export type OrderStatus = z.infer<typeof OrderStatus>;
export type WorkflowStatus = z.infer<typeof WorkflowStatus>;
export type AdjustmentType = z.infer<typeof AdjustmentType>;
export type TrackingMode = z.infer<typeof TrackingMode>;
```

## Optimistic Locking (Replaces FOR UPDATE)

```typescript
// services/helpers/optimistic-lock.helper.ts

interface OptimisticLockOptions {
  maxRetries?: number;
  retryDelay?: number;
}

export async function withOptimisticLock<T>(
  getRecord: () => Promise<{ updatedAt: Date } & T>,
  updateRecord: (record: T) => Promise<T>,
  options: OptimisticLockOptions = {}
): Promise<T> {
  const { maxRetries = 3, retryDelay = 100 } = options;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const record = await getRecord();
    const originalUpdatedAt = record.updatedAt;

    try {
      // Attempt update with version check
      const updated = await updateRecord(record);
      return updated;
    } catch (error) {
      // Check if it's a concurrent modification
      const currentRecord = await getRecord();
      if (currentRecord.updatedAt.getTime() !== originalUpdatedAt.getTime()) {
        // Record was modified, retry
        await new Promise(resolve => setTimeout(resolve, retryDelay));
        continue;
      }
      throw error;
    }
  }

  throw new Error('Optimistic lock failed after max retries');
}
```

## Migration Notes

### From PostgreSQL to SQLite

1. **JSON Fields:** SQLite stores JSON as TEXT. Use `JSON.parse()` and `JSON.stringify()` in application code.

2. **Decimal Precision:** SQLite uses `REAL` for floats. For precise decimals, consider storing as integers (cents instead of dollars).

3. **Date/Time:** SQLite stores dates as TEXT (ISO 8601). Prisma handles conversion automatically.

4. **Case Sensitivity:** SQLite `LIKE` is case-insensitive by default. Use `GLOB` for case-sensitive matching.

5. **Concurrent Writes:** SQLite supports only one writer at a time. The CQRS pattern with SQS FIFO queue ensures serialized writes.

### Running Migrations

```bash
# Generate migration
npx prisma migrate dev --name <migration-name>

# Apply migrations
npx prisma migrate deploy

# Generate Prisma client
npx prisma generate
```
