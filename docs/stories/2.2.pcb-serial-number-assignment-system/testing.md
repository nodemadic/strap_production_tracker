# Testing

[Source: architecture/testing-strategy.md]

## Testing Standards

This story follows the standard testing pyramid for the project:

```text
        E2E Tests (10%)
        /              \
    Integration Tests (30%)
    /                      \
Frontend Unit (30%)  Backend Unit (30%)
```

## Backend Testing

### Test File Locations

**Unit Tests:**
```
apps/api/tests/unit/
├── services/pcb.service.test.ts
└── utils/pcb-validation.test.ts
```

**Integration Tests:**
```
apps/api/tests/integration/
├── api/pcb.test.ts
└── database/pcb-repository.test.ts
```

### Testing Framework
- **Framework:** Jest 29.7+ [Source: tech-stack.md#19]
- **Coverage Target:** Minimum 80% coverage for service and repository layers
- **Test Isolation:** Use test database with fixtures, reset between tests

### Backend Test Requirements

**Unit Tests Must Cover:**
1. PCBService.getNextSerial() returns correct 6-digit format
2. PCBService.validateSerialFormat() enforces exactly 6 digits
3. PCBService.checkSerialUniqueness() detects duplicate serials
4. PCBService.registerPCB() creates PCB with all required fields
5. PCBService.registerBulkPCBs() handles batch operations
6. Error handling for invalid inputs

**Integration Tests Must Cover:**
1. GET /api/v1/pcbs/next-serial returns sequential numbers
2. POST /api/v1/pcbs creates PCB successfully (201 status)
3. POST /api/v1/pcbs validates serial format (400 for invalid)
4. POST /api/v1/pcbs rejects duplicate serials (409 status)
5. POST /api/v1/pcbs/bulk creates multiple PCBs atomically
6. POST /api/v1/pcbs/bulk rolls back on validation failure
7. Authentication required for all endpoints (401 without token)
8. Authorization enforced (403 for non-Engineer/Admin roles)

### Example Test Structure

```typescript
// apps/api/tests/integration/api/pcb.test.ts
describe('PCB API Endpoints', () => {
  let authToken: string;

  beforeAll(async () => {
    // Setup test database
    // Create test user and get auth token
  });

  afterEach(async () => {
    // Clean up test data
  });

  describe('GET /api/v1/pcbs/next-serial', () => {
    it('should return next sequential serial number', async () => {
      const response = await request(app)
        .get('/api/v1/pcbs/next-serial')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.serialNumber).toMatch(/^[0-9]{6}$/);
    });
  });

  describe('POST /api/v1/pcbs', () => {
    it('should create PCB with valid data', async () => {
      const payload = {
        serialNumber: '000042',
        firmwareVersion: 'v2.1.3',
        componentId: testComponentId
      };

      const response = await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${authToken}`)
        .send(payload);

      expect(response.status).toBe(201);
      expect(response.body.serialNumber).toBe('000042');
      expect(response.body.status).toBe('Flashed');
      expect(response.body.flashedBy).toBeDefined();
    });

    it('should reject duplicate serial number', async () => {
      // Create first PCB
      await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ serialNumber: '000042', /* ... */ });

      // Attempt duplicate
      const response = await request(app)
        .post('/api/v1/pcbs')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ serialNumber: '000042', /* ... */ });

      expect(response.status).toBe(409);
      expect(response.body.error.message).toContain('duplicate');
    });
  });
});
```

## Frontend Testing

### Test File Locations

**Unit Tests:**
```
apps/web/tests/unit/
├── components/pcb/SerialAssignment.test.tsx
├── components/pcb/BulkSerialAssignment.test.tsx
└── utils/validation.test.ts
```

**Integration Tests:**
```
apps/web/tests/integration/
└── pcb-flashing.test.tsx
```

### Testing Framework
- **Framework:** Vitest 1.2+ [Source: tech-stack.md#18]
- **UI Testing:** @testing-library/react for component tests
- **Coverage Target:** Minimum 80% coverage for components and utilities

### Frontend Test Requirements

**Unit Tests Must Cover:**
1. SerialAssignment component renders with next serial number
2. SerialAssignment validates serial format as user types
3. SerialAssignment form submission calls API correctly
4. SerialAssignment displays error for duplicate serials
5. BulkSerialAssignment generates sequential serials
6. BulkSerialAssignment validates all serials before submit
7. Validation utility functions (validatePCBSerial, formatPCBSerial)

**Integration Tests Must Cover:**
1. Complete PCB flashing workflow from page load to success
2. Fetching next serial number on component mount
3. Creating PCB with suggested serial number
4. Creating PCB with manually entered serial number
5. Validation prevents submission of invalid format
6. Error handling when API returns 409 duplicate error
7. Bulk PCB creation workflow with multiple entries

### Example Test Structure

```typescript
// apps/web/tests/unit/components/pcb/SerialAssignment.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SerialAssignment } from '@/components/pcb/SerialAssignment';
import { pcbService } from '@/services/api/pcbService';

vi.mock('@/services/api/pcbService');

describe('SerialAssignment Component', () => {
  beforeEach(() => {
    vi.mocked(pcbService.getNextSerial).mockResolvedValue({ serialNumber: '000042' });
  });

  it('should display next serial number on load', async () => {
    render(<SerialAssignment />);

    await waitFor(() => {
      expect(screen.getByLabelText(/serial number/i)).toHaveValue('000042');
    });
  });

  it('should validate serial number format', async () => {
    render(<SerialAssignment />);

    const input = screen.getByLabelText(/serial number/i);
    fireEvent.change(input, { target: { value: '12345' } }); // Only 5 digits

    await waitFor(() => {
      expect(screen.getByText(/must be exactly 6 digits/i)).toBeInTheDocument();
    });
  });

  it('should submit valid PCB data', async () => {
    vi.mocked(pcbService.createPCB).mockResolvedValue({ /* mock PCB */ });

    render(<SerialAssignment />);

    fireEvent.change(screen.getByLabelText(/serial number/i), {
      target: { value: '000042' }
    });
    fireEvent.change(screen.getByLabelText(/firmware version/i), {
      target: { value: 'v2.1.3' }
    });

    fireEvent.click(screen.getByRole('button', { name: /flash & register/i }));

    await waitFor(() => {
      expect(pcbService.createPCB).toHaveBeenCalledWith({
        serialNumber: '000042',
        firmwareVersion: 'v2.1.3',
        componentId: expect.any(String)
      });
    });
  });

  it('should display error for duplicate serial', async () => {
    vi.mocked(pcbService.createPCB).mockRejectedValue({
      response: { status: 409, data: { error: { message: 'Serial already exists' } } }
    });

    render(<SerialAssignment />);

    // Fill form and submit
    fireEvent.change(screen.getByLabelText(/serial number/i), {
      target: { value: '000042' }
    });
    fireEvent.click(screen.getByRole('button', { name: /flash & register/i }));

    await waitFor(() => {
      expect(screen.getByText(/serial already exists/i)).toBeInTheDocument();
    });
  });
});
```

## E2E Testing

### Test File Location
```
e2e/tests/pcb-lifecycle.spec.ts
```

### Testing Framework
- **Framework:** Playwright 1.41+ [Source: tech-stack.md#20]

### E2E Test Requirements

While E2E tests for this story are optional (covered primarily by integration tests), if implemented they should cover:

1. Complete DFU flashing workflow from login to PCB registration
2. Navigation to PCB flashing page
3. Automatic serial number suggestion
4. Manual serial entry and validation
5. Successful PCB creation confirmation
6. PCB appears in recent registrations list

## Test Data and Fixtures

### Backend Fixtures
```
apps/api/tests/fixtures/
├── users.ts          # Test users with different roles
├── components.ts     # Test component data (PCB category)
└── pcbs.ts           # Sample PCB data
```

### Test Database
- Use separate test database (configured via `DATABASE_URL_TEST` env var)
- Run migrations before test suite
- Seed with minimal fixture data
- Clean up between tests to ensure isolation

## CI/CD Integration

All tests must pass before merging:
- Backend unit tests: `npm run test:unit` in apps/api
- Backend integration tests: `npm run test:integration` in apps/api
- Frontend unit tests: `npm run test:unit` in apps/web
- Frontend integration tests: `npm run test:integration` in apps/web

Coverage reports uploaded to CI dashboard for tracking.
