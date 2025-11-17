# Testing

## Test File Locations

### Backend Tests
[Source: docs/architecture/testing-strategy.md#Backend Tests]

**Unit Tests:**
- `apps/api/tests/unit/services/inventory.service.test.ts`
- `apps/api/tests/unit/repositories/inventory.repository.test.ts`

**Integration Tests:**
- `apps/api/tests/integration/api/inventory.test.ts`

### Frontend Tests
[Source: docs/architecture/testing-strategy.md#Frontend Tests]

**Integration Tests:**
- `apps/web/tests/integration/InventoryDashboard.test.tsx`
- `apps/web/tests/integration/AdjustmentDialog.test.tsx`
- `apps/web/tests/integration/AdjustmentHistory.test.tsx`
- `apps/web/tests/integration/BulkAdjustmentDialog.test.tsx`
- `apps/web/tests/integration/SnapshotDialog.test.tsx`

## Testing Standards

### Testing Pyramid
[Source: docs/architecture/testing-strategy.md#Testing Pyramid]
```
        E2E Tests (10%)
        /              \
    Integration Tests (30%)
    /                      \
Frontend Unit (30%)  Backend Unit (30%)
```

### Backend Unit Testing Standards
[Source: docs/architecture/testing-strategy.md#Backend Tests]

**Framework:** Jest 29.7+

**Focus Areas:**
- Service layer business logic in isolation
- Mock repositories using Jest mocks
- Test validation logic with Zod schemas
- Test error conditions and edge cases
- Test transaction behavior (success and rollback)

**Example Test Structure:**
```typescript
// apps/api/tests/unit/services/inventory.service.test.ts
import { InventoryService } from '../../../src/services/inventory.service';
import { InventoryRepository } from '../../../src/repositories/inventory.repository';
import { ComponentRepository } from '../../../src/repositories/component.repository';
import { AppError } from '../../../src/utils/errors';

describe('InventoryService', () => {
  let inventoryService: InventoryService;
  let mockPrisma: any;
  let mockInventoryRepo: jest.Mocked<InventoryRepository>;
  let mockComponentRepo: jest.Mocked<ComponentRepository>;

  beforeEach(() => {
    mockPrisma = {
      $transaction: jest.fn((callback) => callback(mockPrisma))
    };
    mockInventoryRepo = {
      create: jest.fn(),
      findByComponent: jest.fn()
    } as any;
    mockComponentRepo = {
      findByIdForUpdate: jest.fn(),
      update: jest.fn()
    } as any;

    inventoryService = new InventoryService(
      mockPrisma,
      mockInventoryRepo,
      mockComponentRepo
    );
  });

  describe('adjustInventory', () => {
    it('should increment stock correctly', async () => {
      // Test implementation
    });

    it('should throw error when decrement causes negative stock', async () => {
      // Test implementation
    });

    it('should create adjustment record atomically', async () => {
      // Test implementation
    });
  });

  describe('bulkAdjustInventory', () => {
    it('should process multiple adjustments in transaction', async () => {
      // Test implementation
    });
  });
});
```

### Backend Integration Testing Standards
[Source: docs/architecture/testing-strategy.md#Backend Tests]

**Framework:** Jest 29.7+

**Focus Areas:**
- Full API request/response flow
- Test with actual database (use test DB or transaction rollback)
- Test authentication and authorization middleware
- Test actual database operations and constraints
- Test error responses with proper status codes

**Example Test Structure:**
```typescript
// apps/api/tests/integration/api/inventory.test.ts
import request from 'supertest';
import { app } from '../../../src/app';
import { prisma } from '../../../src/prisma/client';

describe('POST /api/v1/components/:id/adjust', () => {
  let authToken: string;
  let testComponent: any;

  beforeAll(async () => {
    // Setup: create test user, login to get token
    authToken = 'Bearer test-jwt-token';
    testComponent = await prisma.component.create({
      data: { sku: 'TEST-001', name: 'Test Component', currentStock: 100 }
    });
  });

  afterAll(async () => {
    // Cleanup test data
    await prisma.inventoryAdjustment.deleteMany();
    await prisma.component.deleteMany();
  });

  it('should adjust inventory with valid data', async () => {
    const response = await request(app)
      .post(`/api/v1/components/${testComponent.id}/adjust`)
      .set('Authorization', authToken)
      .send({
        adjustmentType: 'Increment',
        quantity: 10,
        reason: 'Received shipment'
      });

    expect(response.status).toBe(200);
    expect(response.body.currentStock).toBe(110);
  });

  it('should return 401 without authentication', async () => {
    const response = await request(app)
      .post(`/api/v1/components/${testComponent.id}/adjust`)
      .send({ adjustmentType: 'Increment', quantity: 10, reason: 'Test' });

    expect(response.status).toBe(401);
  });

  it('should return 403 for unauthorized role', async () => {
    // Test with Technician role token
  });
});
```

### Frontend Integration Testing Standards
[Source: docs/architecture/testing-strategy.md#Frontend Tests]

**Framework:** Vitest 1.2+ with jsdom (configured in Story 1.5)

**Focus Areas:**
- Component rendering and user interactions
- Mock API services
- Test form validation
- Test loading and error states
- Follow patterns from LoginPage.test.tsx and DashboardPage.test.tsx

**Example Test Structure:**
```typescript
// apps/web/tests/integration/AdjustmentDialog.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AdjustmentDialog } from '../../src/components/inventory/AdjustmentDialog';
import { inventoryService } from '../../src/services/inventoryService';

// Mock service at top of file
vi.mock('../../src/services/inventoryService');

describe('AdjustmentDialog', () => {
  const mockComponent = {
    id: 'test-id',
    sku: 'TEST-001',
    name: 'Test Component',
    currentStock: 100,
    reorderThreshold: 20
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render adjustment form', () => {
    render(<AdjustmentDialog open={true} component={mockComponent} onClose={() => {}} />);

    expect(screen.getByText('Adjust Inventory')).toBeInTheDocument();
    expect(screen.getByText('Current Stock: 100')).toBeInTheDocument();
  });

  it('should validate quantity is positive', async () => {
    render(<AdjustmentDialog open={true} component={mockComponent} onClose={() => {}} />);

    const quantityInput = screen.getByLabelText('Quantity');
    await userEvent.type(quantityInput, '-10');

    const submitButton = screen.getByRole('button', { name: 'Submit' });
    await userEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText(/must be positive/i)).toBeInTheDocument();
    });
  });

  it('should submit adjustment successfully', async () => {
    const mockAdjust = vi.mocked(inventoryService.adjustInventory);
    mockAdjust.mockResolvedValue({ ...mockComponent, currentStock: 110 });

    const onClose = vi.fn();
    render(<AdjustmentDialog open={true} component={mockComponent} onClose={onClose} />);

    // Fill form
    await userEvent.selectOptions(screen.getByLabelText('Adjustment Type'), 'Increment');
    await userEvent.type(screen.getByLabelText('Quantity'), '10');
    await userEvent.type(screen.getByLabelText('Reason'), 'Received shipment');

    // Submit
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => {
      expect(mockAdjust).toHaveBeenCalledWith(mockComponent.id, {
        adjustmentType: 'Increment',
        quantity: 10,
        reason: 'Received shipment'
      });
      expect(onClose).toHaveBeenCalled();
    });
  });

  it('should display error state on API failure', async () => {
    const mockAdjust = vi.mocked(inventoryService.adjustInventory);
    mockAdjust.mockRejectedValue(new Error('Network error'));

    render(<AdjustmentDialog open={true} component={mockComponent} onClose={() => {}} />);

    // Fill and submit form
    await userEvent.selectOptions(screen.getByLabelText('Adjustment Type'), 'Increment');
    await userEvent.type(screen.getByLabelText('Quantity'), '10');
    await userEvent.type(screen.getByLabelText('Reason'), 'Test');
    await userEvent.click(screen.getByRole('button', { name: 'Submit' }));

    await waitFor(() => {
      expect(screen.getByText(/error/i)).toBeInTheDocument();
    });
  });
});
```

## Testing Requirements for This Story

### Backend Unit Tests (Required)

**inventory.service.test.ts:**
- ✅ `adjustInventory()` with Increment type
- ✅ `adjustInventory()` with Decrement type
- ✅ `adjustInventory()` with Recount type
- ✅ Decrement prevents negative stock (throws error)
- ✅ Creates InventoryAdjustment record atomically
- ✅ Updates Component.currentStock correctly
- ✅ Transaction rollback on error
- ✅ `bulkAdjustInventory()` processes all adjustments in transaction
- ✅ `bulkAdjustInventory()` returns success/failure per component
- ✅ `createSnapshot()` captures all component data
- ✅ `getAdjustmentHistory()` filters by component
- ✅ `getAdjustmentHistory()` filters by date range
- ✅ Validation errors for invalid input

**inventory.repository.test.ts:**
- ✅ `findByComponent()` returns filtered adjustments
- ✅ `findByComponent()` with date range filtering
- ✅ `createSnapshot()` stores snapshot data correctly

### Backend Integration Tests (Required)

**inventory.test.ts:**
- ✅ POST `/components/:id/adjust` with valid Increment
- ✅ POST `/components/:id/adjust` with valid Decrement
- ✅ POST `/components/:id/adjust` with valid Recount
- ✅ POST `/components/:id/adjust` returns 401 without auth
- ✅ POST `/components/:id/adjust` returns 403 for Technician role
- ✅ POST `/components/:id/adjust` returns 400 for negative stock
- ✅ POST `/components/:id/adjust` returns 404 for invalid component
- ✅ POST `/inventory/bulk-adjust` processes multiple adjustments
- ✅ POST `/inventory/bulk-adjust` returns success/failure for each component (partial success supported)
- ✅ POST `/inventory/bulk-adjust` commits successful adjustments even when some fail
- ✅ POST `/inventory/bulk-adjust` continues processing after individual failures
- ✅ POST `/inventory/snapshot` creates checkpoint
- ✅ GET `/inventory/adjustments` returns filtered history
- ✅ GET `/inventory/adjustments` paginates results
- ✅ GET `/inventory/levels` returns real-time inventory
- ✅ GET `/inventory/levels` filters by lowStock parameter
- ✅ Concurrent adjustments handled correctly with row locking

### Frontend Integration Tests (Required)

**InventoryDashboard.test.tsx:**
- ✅ Renders component list with current stock levels
- ✅ Displays low-stock indicators for components below threshold
- ✅ Opens adjustment dialog when clicking adjust button
- ✅ Filters components by category
- ✅ Shows loading state while fetching data
- ✅ Displays error message on API failure

**AdjustmentDialog.test.tsx:**
- ✅ Renders form with current stock display
- ✅ Validates quantity is positive number
- ✅ Validates reason is non-empty
- ✅ Submits adjustment successfully
- ✅ Displays error state on API failure
- ✅ Previews new stock level before submission
- ✅ Closes dialog after successful submission

**AdjustmentHistory.test.tsx:**
- ✅ Renders adjustment history list
- ✅ Displays timestamp, user, quantity changes, reason
- ✅ Filters by component
- ✅ Filters by date range
- ✅ Paginates large histories
- ✅ Shows empty state when no history

**BulkAdjustmentDialog.test.tsx:**
- ✅ Accepts CSV file upload
- ✅ Parses CSV and validates rows
- ✅ Displays preview of changes
- ✅ Submits bulk adjustments
- ✅ Shows success/failure results per component
- ✅ Handles validation errors for invalid CSV data

**SnapshotDialog.test.tsx:**
- ✅ Renders snapshot creation form
- ✅ Validates snapshot name is non-empty
- ✅ Submits snapshot creation
- ✅ Displays success message
- ✅ Shows current inventory summary

### Test Coverage Goals
- Backend Service Layer: 80%+ coverage
- Backend Controllers: 70%+ coverage
- Frontend Components: 70%+ coverage
- Critical paths (inventory adjustment flow): 100% coverage
