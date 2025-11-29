# Dev Notes

### Previous Story Insights

From Story 4.5.3 (Prototype Size System & Manual Kanban Entry):
- **Inventory Allocation Tracking**: Story 4.5.3 ISSUE 3 implemented `allocatedQuantity` field on Component model to prevent over-commitment. This same pattern should be applied to finished strap allocation for orders. [Source: docs/stories/4.5.3.prototype-size-manual-entry.md:155-182]
- **Form Design Pattern**: Use React Hook Form for complex forms with dynamic fields. Reference ManualStrapEntryDialog.tsx and BatchStrapCreateDialog.tsx for form structure. [Source: docs/stories/4.5.3.prototype-size-manual-entry.md:221]
- **Zod Validation**: Always validate on both frontend and backend using shared Zod schemas from packages/shared. [Source: docs/stories/4.5.3.prototype-size-manual-entry.md:256-257]
- **Backend Testing Strategy**: Complete all backend automated tests (TDD) BEFORE any frontend work begins. No manual testing of backend. [Source: docs/stories/4.5.3.prototype-size-manual-entry.md:261-278]
- **Frontend Testing Strategy**: Manual verification first for UX validation, then automated tests to codify behavior. [Source: docs/stories/4.5.3.prototype-size-manual-entry.md:261-278]
- **Role-Based Authorization**: Use authorize middleware for restricting endpoints to specific roles. Reference strap.routes.ts for authorization patterns. [Source: docs/architecture/backend-architecture.md:557-574]

### Data Models

**Order Model** (Existing in database)
[Source: apps/api/src/prisma/schema.prisma:333-358]
```prisma
model Order {
  id                String      @id @default(uuid())
  orderNumber       String      @unique @map("order_number")
  customer          Json
  items             Json
  allocatedStraps   String[]    @map("allocated_straps")
  status            OrderStatus @default(Draft)
  requestedDelivery DateTime?   @map("requested_delivery")
  notes             String?
  createdAt         DateTime    @default(now()) @map("created_at")
  updatedAt         DateTime    @updatedAt @map("updated_at")
  createdBy         String?     @map("created_by")
  updatedBy         String?     @map("updated_by")

  // Relations
  creator           User?       @relation("OrderCreator", fields: [createdBy], references: [id])
  updater           User?       @relation("OrderUpdater", fields: [updatedBy], references: [id])
  straps            Strap[]
}
```

**OrderStatus Enum** (Existing)
[Source: apps/api/src/prisma/schema.prisma:65-73]
```prisma
enum OrderStatus {
  Draft
  Confirmed
  InProduction
  ReadyToShip
  Shipped
  Delivered
  Cancelled
}
```

**Customer Object Structure**
[Source: docs/architecture/data-models.md:230-234]
```typescript
customer: {
  name: string;
  email: string;
  company?: string;
}
```

**OrderItem Structure** (Updated for Story 5.2 allocation eligibility)
[Source: docs/architecture/data-models.md:288-296]
```typescript
interface OrderItem {
  productType: string;                      // e.g., "Respiration", "Blast", "Internal"
  strapSize: string;                        // e.g., "Small", "Medium", "Large", "XL"
  specifications: Record<string, any>;      // Additional component specifications
  quantity: number;                         // Total quantity ordered
  allocatedQuantity: number;                // How many have been allocated so far
  workflowVersionMode: 'inherit' | 'specific' | 'any';  // How to resolve workflow version constraint
  workflowVersionRequired: string | null;   // Only used when mode = 'specific'
}
```

**Note on Workflow Version Fields**: These fields support Story 5.2's allocation eligibility rules. For Story 5.1 implementation:
- Default `workflowVersionMode` to `'inherit'` when creating new order items
- Default `workflowVersionRequired` to `null`
- Full workflow version constraint UI will be implemented in Story 5.2

**ShippingInfo Structure**
[Source: docs/architecture/data-models.md:253-258]
```typescript
interface ShippingInfo {
  carrier: string;
  trackingNumber: string;
  shippedAt: Date;
  estimatedArrival: Date;
}
```

### Required Database Schema Changes

**New Fields to Add to Order Model**:
- `shippingInfo` (Json, nullable) - Shipping details for AC #2 (shipped status)
- `changeHistory` (Json, default "[]") - Audit trail for modifications (AC #4)
- `workflowVersionDefault` (String, nullable) - Optional order-wide workflow version constraint for allocation (supports Story 5.2)

**Migration Task**: Create Prisma migration to add these fields to existing orders table.

**Note**: The `workflowVersionDefault` field supports Story 5.2's allocation eligibility rules. For Story 5.1, this field should be nullable and default to `null` (no workflow version constraint). The UI for setting this field will be implemented in Story 5.2.

### API Specifications

**Endpoints to Create** (RESTful API):
[Source: docs/architecture/backend-architecture.md]

1. **POST /api/v1/orders** - Create new order
   - Request body: `{ customer, items, requestedDelivery, notes }`
   - Response: Created order object with ID and orderNumber
   - Authorization: OrderManagement, Admin
   - Validation: Check inventory availability

2. **PUT /api/v1/orders/:id** - Update existing order
   - Request body: Partial order object with changes
   - Response: Updated order object
   - Authorization: OrderManagement, Admin
   - Validation: Track changes in changeHistory

3. **DELETE /api/v1/orders/:id** - Cancel order
   - Request body: `{ reason }`
   - Response: 204 No Content
   - Authorization: OrderManagement, Admin
   - Side effects: Release allocated straps, update inventory

4. **GET /api/v1/orders/:id** - Get order details
   - Response: Full order object with relations (straps, change history)
   - Authorization: OrderManagement, Admin

5. **GET /api/v1/orders** - List orders with filtering
   - Query params: `status`, `customer`, `fromDate`, `toDate`, `page`, `limit`
   - Response: Paginated list of orders
   - Authorization: OrderManagement, Admin

### File Locations and Project Structure

[Source: docs/architecture/unified-project-structure.md]

**Backend Files**:
- Controllers: `apps/api/src/controllers/order.controller.ts` (NEW)
- Services: `apps/api/src/services/order.service.ts` (NEW)
- Routes: `apps/api/src/routes/v1/order.routes.ts` (NEW)
- Schemas: `apps/api/src/schemas/order.schema.ts` (NEW)
- Tests: `apps/api/tests/unit/services/order.service.test.ts` (NEW)
- Tests: `apps/api/tests/integration/api/order.test.ts` (NEW)

**Frontend Files**:
- Pages: `apps/web/src/pages/Orders/OrderList.tsx` (NEW)
- Pages: `apps/web/src/pages/Orders/OrderDetail.tsx` (NEW)
- Components: `apps/web/src/components/orders/OrderEntryDialog.tsx` (NEW)
- Components: `apps/web/src/components/orders/OrderEditDialog.tsx` (NEW)
- Components: `apps/web/src/components/orders/OrderStatusStepper.tsx` (NEW)
- Services: `apps/web/src/services/api/orderService.ts` (NEW)
- Stores: `apps/web/src/stores/orderStore.ts` (NEW)
- Hooks: `apps/web/src/hooks/useInventoryCheck.ts` (NEW)
- Tests: `apps/web/src/components/orders/__tests__/OrderEntryDialog.test.tsx` (NEW)
- Tests: `apps/web/src/pages/Orders/__tests__/OrderList.test.tsx` (NEW)

**Shared Files**:
- Types: `packages/shared/src/types/order.ts` (NEW)
- Schemas: `packages/shared/src/schemas/order.schema.ts` (NEW)

### Component Specifications

**OrderEntryDialog Component**:
[Source: docs/architecture/frontend-architecture.md:47-107]
- Use Material-UI Dialog for modal
- Use React Hook Form (v7.48+) for form state management
- Use Zod for client-side validation
- Dynamic order items section with Add/Remove buttons
- Real-time inventory availability feedback via useInventoryCheck hook

**OrderList Page**:
[Source: docs/architecture/frontend-architecture.md:47-107]
- Use Material-UI DataGrid component for table
- Implement filtering with date pickers and status dropdown
- Use TanStack Query for data fetching and caching
- Pagination with Material-UI Pagination component
- Click row to navigate to OrderDetail page

**OrderDetail Page**:
[Source: docs/architecture/frontend-architecture.md:47-107]
- Display all order information in Card components
- OrderStatusStepper to visualize workflow progression
- Change history timeline with timestamps and user names
- Allocated straps table (if any)
- Action buttons: Edit, Cancel (role-based visibility)

### Testing Requirements

[Source: docs/architecture/testing-strategy.md]

**Backend Tests Location**: `apps/api/tests/`
- Unit tests: `apps/api/tests/unit/services/order.service.test.ts`
- Integration tests: `apps/api/tests/integration/api/order.test.ts`
- Use Jest 29.7+ for backend testing

**Frontend Tests Location**: `apps/web/tests/`
- Component tests: `apps/web/src/components/orders/__tests__/`
- Integration tests: `apps/web/tests/integration/orders/`
- Use Vitest 1.2+ for frontend testing

**Testing Approach for This Story**:
1. **Backend Development (TDD)**:
   - Write backend tests first
   - Implement backend features to pass tests
   - Verify all backend tests pass BEFORE frontend work
2. **Frontend Development (Manual-First)**:
   - Implement frontend features
   - Perform manual testing checkpoints (1-4)
   - After manual verification, implement frontend automated tests
   - Verify all frontend tests pass

### Technology Stack

[Source: docs/architecture/tech-stack.md]

**Backend**:
- TypeScript 5.3+
- Express 4.18+
- Prisma 5.7+ ORM
- PostgreSQL 15+
- Zod 3.22+ for validation
- JWT (jsonwebtoken 9.0+) for authentication

**Frontend**:
- TypeScript 5.3+
- React 18.2+
- Material-UI 5.15+ for UI components
- React Hook Form 7.48+ for form handling
- TanStack Query 5.17+ for data fetching
- Zustand 4.4+ for state management
- Zod 3.22+ for validation

### Important Considerations

- **Inventory Availability**: Check finished inventory (FinishedStrap table) for available completed straps
- **Change History**: Track all order modifications with timestamp, user, and changed fields for audit trail (AC #4)
- **Inventory Release on Cancellation**: When order is cancelled, set `orderId` to null for all allocated straps and update FinishedStrap allocation status (AC #5)
- **Status Transitions**: Validate allowed status transitions (e.g., Draft → Confirmed → InProduction → ReadyToShip → Shipped)
- **Role-Based Access**: Only OrderManagement and Admin roles can create, modify, or cancel orders
- **WebSocket Updates**: Broadcast order changes to all connected OrderManagement users for real-time updates
- **Optimistic Updates**: Use optimistic UI updates for order modifications with rollback on error
- **Order Number Generation**: Auto-generate unique order numbers (e.g., "ORD-2025-001") similar to strap UID generation pattern

### Order Number Generation Pattern

Similar to strap UID generation in Story 4.5.3:
[Source: docs/stories/4.5.3.prototype-size-manual-entry.md:222]
- Format: `ORD-{YYYY}-{###}` (e.g., "ORD-2025-001")
- Auto-generated by backend service
- Include retry logic for race condition handling (similar to generateStrapUID)
- Store in `orderNumber` field (already exists in schema as unique field)

### Allocation Pattern from Story 4.5.3

Apply the same allocation tracking pattern used for components:
[Source: docs/stories/4.5.3.prototype-size-manual-entry.md:155-182]
- When order is created, DO NOT automatically allocate straps
- Story 5.2 will handle allocation
- This story (5.1) only creates and manages order metadata
- `allocatedStraps` array in Order model will be populated in Story 5.2
