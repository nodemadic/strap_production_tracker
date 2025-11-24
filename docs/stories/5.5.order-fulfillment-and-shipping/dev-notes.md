# Dev Notes

### Previous Story Insights
- Story 5.1 establishes the Order data model and order entry system
- Order status workflow: Draft → Confirmed → Allocated → Fulfilled → Shipped
- This story focuses on the Fulfilled → Shipped transition and inventory removal

### Data Models

**Order Model** [Source: architecture/data-models.md#order]
```typescript
interface Order {
  id: string;
  orderNumber: string;
  customer: {
    name: string;
    email: string;
    company?: string;
  };
  items: OrderItem[];
  status: 'Draft' | 'Confirmed' | 'Allocated' | 'InProduction' | 'Fulfilled' | 'Shipped' | 'Cancelled';
  requestedDelivery: Date;
  estimatedDelivery: Date | null;
  allocatedStraps: string[];
  shippingInfo: ShippingInfo | null;
  createdAt: Date;
  createdBy: string;
  notes: string | null;
}

interface ShippingInfo {
  carrier: string;
  trackingNumber: string;
  shippedAt: Date;
  estimatedArrival: Date;
}
```

**Strap Model** [Source: architecture/data-models.md#strap]
```typescript
interface Strap {
  uid: string;
  workflowId: string;
  currentStepIndex: number;
  status: 'Queued' | 'InProgress' | 'Blocked' | 'Testing' | 'Complete' | 'Scrapped';
  orderId: string | null;
  completedAt: Date | null;
  // ... other fields
}
```

### Database Schema

**Orders Table** [Source: architecture/database-schema.md]
```sql
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_number VARCHAR(50) UNIQUE NOT NULL,
    customer JSONB NOT NULL,
    items JSONB NOT NULL,
    status order_status NOT NULL DEFAULT 'Draft',
    requested_delivery DATE NOT NULL,
    estimated_delivery DATE,
    allocated_straps TEXT[],
    shipping_info JSONB,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TYPE order_status AS ENUM ('Draft', 'Confirmed', 'InProduction', 'ReadyToShip', 'Shipped', 'Delivered', 'Cancelled');
```

### API Specifications

**Order Fulfillment Endpoints** [Source: architecture/api-specification.md]

- `GET /orders/{id}/packing-list` - Generate packing list with strap serials
- `POST /orders/{id}/ship` - Process shipping with tracking information
  - Request body: `{ carrier: string, trackingNumber: string, cost?: number, estimatedArrival?: Date }`
  - Updates order status to 'Shipped'
  - Removes inventory from available stock
  - Returns updated order with shipping info

### Backend Architecture

**Service Organization** [Source: architecture/backend-architecture.md]
- Location: `apps/api/src/services/order.service.ts`
- Follow modular service pattern (keep main service < 500 lines)
- Use Prisma transactions for atomic operations
- Implement error handling with standard AppError class

**Controller Pattern** [Source: architecture/backend-architecture.md]
- Location: `apps/api/src/controllers/order.controller.ts`
- Use async/await with try-catch and next(error) pattern
- Validate requests using Zod schemas
- Return standardized response format

### Frontend Architecture

**Component Locations** [Source: architecture/frontend-architecture.md]
- Order components: `apps/web/src/components/orders/`
- Pages: `apps/web/src/pages/Orders/`
- Services: `apps/web/src/services/orderService.ts`

**Form Handling** [Source: architecture/tech-stack.md]
- Use React Hook Form (v7.48+) for form state management
- Use Zod (v3.22+) for schema validation
- Material-UI components for UI consistency

**State Management** [Source: architecture/frontend-architecture.md]
- Use Zustand for order state management if needed
- TanStack Query for server state caching
- Optimistic updates for better UX

### File Locations

**Backend Files:**
- Service: `apps/api/src/services/order.service.ts`
- Controller: `apps/api/src/controllers/order.controller.ts`
- Routes: `apps/api/src/routes/order.routes.ts`
- Schemas: `apps/api/src/schemas/order.schema.ts`

**Frontend Files:**
- Components: `apps/web/src/components/orders/FulfillmentChecklist.tsx`
- Components: `apps/web/src/components/orders/ShippingInfoForm.tsx`
- Components: `apps/web/src/components/orders/PackingListViewer.tsx`
- Components: `apps/web/src/components/orders/FulfillmentMetrics.tsx`
- Service: `apps/web/src/services/orderService.ts`
- Store: `apps/web/src/stores/orderStore.ts` (if needed)

**Shared Types:**
- Location: `packages/shared/src/types/order.ts`
- Always define shared types here and import from both frontend and backend

### Testing Requirements

[Source: architecture/testing-strategy.md]

**Backend Tests:**
- Unit tests: `apps/api/tests/unit/services/order.service.test.ts`
- Integration tests: `apps/api/tests/integration/api/order-fulfillment.test.ts`
- Test fixtures: `apps/api/tests/fixtures/orders.ts`
- Use Jest (v29.7+) for backend testing
- Mock Prisma client for unit tests
- Use test database for integration tests

**Frontend Tests:**
- Unit tests: `apps/web/tests/unit/components/orders/`
- Integration tests: `apps/web/tests/integration/OrderFulfillment.test.tsx`
- Use Vitest (v1.2+) for frontend testing
- Mock API calls using MSW (Mock Service Worker)
- Test user interactions with @testing-library/react

**E2E Tests:**
- Location: `e2e/tests/order-fulfillment.spec.ts`
- Use Playwright (v1.41+)
- Test complete fulfillment workflow from order allocation to shipping

### Technical Constraints

**Transaction Management** [Source: architecture/backend-architecture.md]
- CRITICAL: Use Prisma transactions for all multi-step operations
- Shipping process must be atomic: order update + inventory removal + audit log
- Example pattern:
```typescript
await prisma.$transaction(async (tx) => {
  // All database operations here
});
```

**Validation** [Source: architecture/coding-standards.md]
- Use Zod schemas for all user input validation
- Validate shipping info: carrier (non-empty), tracking number (non-empty), cost (positive number if provided)
- Validate order status transitions (only 'ReadyToShip' can transition to 'Shipped')

**Error Handling** [Source: architecture/backend-architecture.md]
- Use standard AppError class for all business logic errors
- HTTP status codes: 400 (validation), 404 (not found), 409 (conflict), 500 (server error)
- Return structured error responses with error code, message, and details

**WebSocket Events** [Source: architecture/backend-architecture.md]
- Broadcast order updates via WebSocket
- Event types: 'order.shipped', 'inventory.updated'
- Use Socket.io with Redis adapter for horizontal scaling

**Security Requirements** [Source: architecture/security-and-performance.md]
- Role-based access: Only 'OrderManagement' and 'Admin' roles can process shipping
- Use JWT authentication for all API requests
- Sanitize customer email addresses before storing notifications

**Performance Considerations** [Source: architecture/security-and-performance.md]
- Cache packing list generation for 5 minutes
- Index orders table by status for fast queries
- Use pagination for fulfillment metrics (default: 30 days)

### Coding Standards

[Source: architecture/coding-standards.md]

**Critical Rules:**
- Type Sharing: Define types in `packages/shared` and import from there
- API Calls: Use service layer, never direct HTTP calls
- State Updates: Never mutate state directly
- Database Transactions: Complex operations must use transactions
- Component Imports: Use path aliases (@/) instead of relative imports
- Validation: Use Zod schemas for all user input

**Naming Conventions:**
- Components: PascalCase (e.g., `FulfillmentChecklist.tsx`)
- Hooks: camelCase with 'use' prefix (e.g., `useOrderFulfillment.ts`)
- API Routes: kebab-case (e.g., `/api/orders/{id}/packing-list`)
- Database Tables: snake_case (e.g., `orders`, `order_items`)

### Core Workflow Reference

**Workflow 4: Order Allocation and Fulfillment** [Source: architecture/core-workflows.md#workflow-4]
- This story implements the fulfillment → shipping portion of the workflow
- Order status transitions: Allocated → Fulfilled → Shipped
- Inventory removal happens atomically with shipping confirmation
- WebSocket broadcasts update order UI in real-time
