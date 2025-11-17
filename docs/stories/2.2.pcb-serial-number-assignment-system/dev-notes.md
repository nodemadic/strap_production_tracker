# Dev Notes

## Story Dependencies

**Dependency on Story 2.1 (Component Type Management):**

This story assumes Component Type Management (Story 2.1) is complete and provides:
- `GET /api/v1/components?category=PCB` endpoint for fetching PCB-type components
- Component data model with `id`, `name`, `sku`, `category` fields
- At least one Component record with `category='PCB'` exists in the database

**If Story 2.1 is not complete:**
- The PCB flashing UI can use a hardcoded `componentId` temporarily (create a seed component)
- Alternatively, display a warning message: "Component selection will be enabled after Component Management is implemented"
- Backend PCB creation will still work with any valid component UUID
- Story 2.1 should be prioritized before this story for full functionality

## Previous Story Insights

Story 2.1 (Component Type Management) was in Draft status when this story was created. This story (2.2) focuses specifically on PCB serial number assignment during DFU flashing, which is a specialized subset of component management. The PCB entity extends the Component model with lifecycle tracking capabilities.

## Data Models

### PCB Data Model
[Source: architecture/data-models.md#66-107]

The PCB model tracks individual PCBs through their lifecycle with unique serial numbers:

```typescript
interface PCB {
  id: string;                    // UUID - Database identifier
  serialNumber: string;          // 6-digit unique serial (e.g., "000001")
  status: PCBStatus;            // Current lifecycle state
  firmwareVersion: string | null;
  componentId: string;           // Reference to Component record
  flashedAt: Date | null;        // DFU flash timestamp
  flashedBy: string | null;      // User ID who flashed
  testStatus: TestStatus | null; // Pass/Fail/Pending
  testedAt: Date | null;
  currentStrapId: string | null; // If assigned to a strap
  quarantineReason: string | null;
  history: PCBHistoryEntry[];    // Complete lifecycle history
}

type PCBStatus = 'Unflashed' | 'Flashed' | 'Available' | 'Assigned' |
                 'InUse' | 'Failed' | 'Salvaged' | 'Quarantined';

type TestStatus = 'Pending' | 'Pass' | 'Fail';
```

**Key Points:**
- Serial number is separate from database ID for human-readable tracking
- Status starts as 'Unflashed', moves to 'Flashed' after DFU operation
- History array tracks all state changes and strap assignments
- PCB references a Component record (category='PCB') for inventory tracking

## Database Schema

### PCBs Table Structure
[Source: architecture/database-schema.md#70-96]

```sql
CREATE TABLE pcbs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    serial_number CHAR(6) UNIQUE NOT NULL CHECK (serial_number ~ '^[0-9]{6}$'),
    component_id UUID NOT NULL REFERENCES components(id),
    status pcb_status NOT NULL DEFAULT 'Unflashed',
    firmware_version VARCHAR(50),
    test_status test_status,
    test_results JSONB DEFAULT '{}',
    current_strap_id UUID,
    quarantine_reason TEXT,
    history JSONB DEFAULT '[]',
    flashed_at TIMESTAMPTZ,
    flashed_by UUID REFERENCES users(id),
    tested_at TIMESTAMPTZ,
    tested_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
```

**Critical Constraints:**
- `serial_number` is CHAR(6) with UNIQUE constraint and regex validation `^[0-9]{6}$`
- Regex enforces exactly 6 digits, zero-padded format
- Database will reject invalid formats and duplicate serials automatically

### Database Function: get_next_pcb_serial()
[Source: architecture/database-schema.md#245-264]

```sql
CREATE OR REPLACE FUNCTION get_next_pcb_serial()
RETURNS CHAR(6) AS $$
DECLARE
    max_serial CHAR(6);
    next_number INTEGER;
BEGIN
    SELECT serial_number INTO max_serial
    FROM pcbs
    ORDER BY serial_number DESC
    LIMIT 1;

    IF max_serial IS NULL THEN
        RETURN '000001';
    END IF;

    next_number := CAST(max_serial AS INTEGER) + 1;
    RETURN LPAD(next_number::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;
```

**Usage:**
- Call this function from repository layer to get next sequential serial
- Handles edge case when no PCBs exist (returns '000001')
- Automatically zero-pads to 6 digits using LPAD

### Indexes for Performance
[Source: architecture/database-schema.md#90-95]

```sql
CREATE INDEX idx_pcbs_serial ON pcbs(serial_number);
CREATE INDEX idx_pcbs_status ON pcbs(status);
CREATE INDEX idx_pcbs_available ON pcbs(status)
    WHERE status IN ('Available', 'Salvaged');
```

- Serial number lookups are O(1) for uniqueness checks
- Status-based queries optimized for PCB availability searches

## API Specifications

### PCB Endpoints
[Source: architecture/api-specification.md#101-136]

**GET /api/v1/pcbs/next-serial**
- Returns next available sequential serial number
- Response: `{ serialNumber: "000042" }`
- Authentication required (JWT Bearer token) for audit trail consistency
- Must be instant response (use database function)

**POST /api/v1/pcbs**
- Creates new PCB record during DFU flashing
- Request body:
  ```json
  {
    "serialNumber": "000042",
    "firmwareVersion": "v2.1.3",
    "componentId": "uuid-of-pcb-component"
  }
  ```
- Auto-populates: `flashedAt` (now), `flashedBy` (from JWT), `status` ('Flashed')
- Validates:
  - Serial format: exactly 6 digits
  - Serial uniqueness: no duplicate serials
  - Component exists and is category='PCB'
- Returns: Complete PCB object
- Error responses:
  - 400: Invalid serial format
  - 409: Duplicate serial number
  - 404: Component not found

**POST /api/v1/pcbs/bulk**
- Batch PCB registration for flashing multiple units
- Request body: Array of PCB objects (same as single POST), maximum 100 items
- Uses database transaction: all succeed or all fail
- Validates all serials before inserting any
- Returns: Array of created PCB objects
- Error responses:
  - 400: Batch size exceeds 100 PCBs, invalid serial format, or validation failure
  - 409: Duplicate serial number in batch or database

## Backend Architecture

### File Locations
[Source: architecture/backend-architecture.md#6-35 & architecture/unified-project-structure.md#26-43]

```
apps/api/src/
├── controllers/pcb.controller.ts     # Request handling, response formatting
├── services/pcb.service.ts            # Business logic, validation
├── repositories/pcb.repository.ts     # Database access layer
├── schemas/pcb.schema.ts              # Zod validation schemas
└── routes/pcb.routes.ts               # Route definitions
```

### Controller Pattern
[Source: architecture/backend-architecture.md#38-177]

Controllers should:
- Extract request data (body, params, query)
- Get user context from `req.user` (populated by auth middleware)
- Delegate to service layer for business logic
- Return appropriate HTTP status codes
- Use try/catch with `next(error)` for error handling

Example structure:
```typescript
export class PCBController {
  constructor(private pcbService: PCBService) {}

  async getNextSerial(req: Request, res: Response, next: NextFunction) {
    try {
      const serial = await this.pcbService.getNextSerial();
      res.json({ serialNumber: serial });
    } catch (error) {
      next(error);
    }
  }

  async createPCB(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const pcb = await this.pcbService.registerPCB(req.body, userId);
      res.status(201).json(pcb);
    } catch (error) {
      next(error);
    }
  }
}
```

### Repository Pattern
[Source: architecture/backend-architecture.md#180-283]

Repositories should:
- Extend `BaseRepository<PCB>` for standard CRUD operations
- Use Prisma client for type-safe queries
- Support transaction parameter for atomic operations
- Handle database-specific operations (e.g., calling SQL functions)

Example structure:
```typescript
export class PCBRepository extends BaseRepository<PCB> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'pcb');
  }

  async getNextSerial(): Promise<string> {
    const result = await this.prisma.$queryRaw`SELECT get_next_pcb_serial() as serial`;
    return result[0].serial;
  }

  async findBySerial(serialNumber: string): Promise<PCB | null> {
    return this.prisma.pcb.findUnique({ where: { serialNumber } });
  }
}
```

### Authentication & Authorization
[Source: architecture/backend-architecture.md#334-430]

All PCB endpoints require authentication:
- Use `authenticate` middleware to verify JWT token
- Use `authorize(['Engineer', 'Admin'])` to restrict access to specific roles
- User context available in controllers via `req.user.id`

Route setup:
```typescript
router.get('/pcbs/next-serial', authenticate, pcbController.getNextSerial);
router.post('/pcbs', authenticate, authorize(['Engineer', 'Admin']), pcbController.createPCB);
router.post('/pcbs/bulk', authenticate, authorize(['Engineer', 'Admin']), pcbController.createBulkPCBs);
```

## Frontend Architecture

### File Locations
[Source: architecture/frontend-architecture.md#6-44 & architecture/unified-project-structure.md#10-25]

```
apps/web/src/
├── components/pcb/
│   ├── SerialAssignment.tsx           # Single PCB registration form
│   ├── BulkSerialAssignment.tsx       # Batch PCB registration
│   └── PCBHistory.tsx                 # PCB lifecycle history view
├── pages/Inventory/
│   └── PCBFlashing/                   # New page for DFU flashing workflow
│       └── index.tsx
├── services/api/
│   └── pcbService.ts                  # API client for PCB endpoints
├── hooks/
│   └── usePCBSerial.ts                # Custom hook for serial management
└── utils/
    └── validation.ts                  # Client-side validation helpers
```

### Component Guidelines
[Source: architecture/frontend-architecture.md#46-106]

Components should:
- Use TypeScript with strict typing
- Import types from `@/types` (packages/shared)
- Use Material-UI components for consistency
- Handle loading and error states explicitly
- Use React Hook Form for form state management
- Implement optimistic UI updates where appropriate

Example component structure:
```typescript
export const SerialAssignment: FC = () => {
  const { data: nextSerial, isLoading } = useQuery({
    queryKey: ['nextPCBSerial'],
    queryFn: () => pcbService.getNextSerial()
  });

  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: { serialNumber: nextSerial }
  });

  const mutation = useMutation({
    mutationFn: (data) => pcbService.createPCB(data),
    onSuccess: () => { /* show success, reset form */ }
  });

  return (
    <form onSubmit={handleSubmit(mutation.mutate)}>
      {/* form fields */}
    </form>
  );
};
```

### API Service Layer
[Source: architecture/frontend-architecture.md#253-335]

Frontend services should:
- Use axios `apiClient` with pre-configured auth interceptors
- Handle errors gracefully with user notifications
- Return typed responses matching backend API spec
- Never make direct HTTP calls - always use service layer

Example service:
```typescript
class PCBService {
  async getNextSerial(): Promise<{ serialNumber: string }> {
    const { data } = await apiClient.get('/pcbs/next-serial');
    return data;
  }

  async createPCB(payload: CreatePCBRequest): Promise<PCB> {
    const { data } = await apiClient.post('/pcbs', payload);
    return data;
  }

  async createBulkPCBs(pcbs: CreatePCBRequest[]): Promise<PCB[]> {
    const { data } = await apiClient.post('/pcbs/bulk', pcbs);
    return data;
  }
}

export const pcbService = new PCBService();
```

## Validation Requirements

### Backend Validation
[Source: architecture/coding-standards.md#12]

Use Zod schemas for all user input validation:
```typescript
// schemas/pcb.schema.ts
import { z } from 'zod';

export const createPCBSchema = z.object({
  serialNumber: z.string().regex(/^[0-9]{6}$/, 'Serial must be exactly 6 digits'),
  firmwareVersion: z.string().min(1, 'Firmware version required'),
  componentId: z.string().uuid('Invalid component ID')
});

export const bulkCreatePCBSchema = z.array(createPCBSchema);
```

Apply in validation middleware before controller receives data.

### Frontend Validation
[Source: architecture/frontend-architecture.md#253-335 & tech-stack.md#40]

Use Zod schemas shared from backend via `packages/shared`:
```typescript
import { createPCBSchema } from '@shared/schemas/pcb';

// In component
const { register, handleSubmit, formState: { errors } } = useForm({
  resolver: zodResolver(createPCBSchema)
});
```

Provide real-time validation feedback:
- Format validation as user types
- Uniqueness validation on blur (debounced API call)
- Clear error messages with format examples

## Testing Requirements

### Backend Testing
[Source: architecture/testing-strategy.md#12-35]

**Unit Tests** (`apps/api/tests/unit/`):
- Test service methods in isolation (mock repository)
- Test validation logic
- Test error handling
- Use Jest framework

**Integration Tests** (`apps/api/tests/integration/`):
- Test API endpoints end-to-end
- Use test database with fixtures
- Test transaction rollback behavior
- Verify HTTP status codes and response format

### Frontend Testing
[Source: architecture/testing-strategy.md#14-23]

**Unit Tests** (`apps/web/tests/unit/`):
- Test component rendering with various props
- Test form validation logic
- Test utility functions
- Use Vitest framework

**Integration Tests** (`apps/web/tests/integration/`):
- Test complete user workflows
- Mock API responses
- Test error handling and loading states

## Technical Constraints

### Performance Requirements
- Next serial API must respond < 100ms (use database function, not application logic)
- Bulk operations must handle up to 100 PCBs per batch (enforce maximum limit)
- Requests exceeding 100 PCBs must return 400 error with clear message
- Serial uniqueness check must be instant (database index ensures O(1) lookup)

### Security Considerations
- All endpoints require authentication (JWT Bearer token)
- Only Engineer and Admin roles can create PCBs
- Audit trail: Always record `flashedBy` user ID
- Input validation prevents SQL injection (Zod + Prisma parameterized queries)

### Data Integrity
- Serial number format strictly enforced: exactly 6 digits, zero-padded
- Unique constraint on serial_number prevents duplicates at database level
- Bulk operations use transactions: all succeed or all rollback
- History JSONB field tracks all state changes for audit compliance

## Technology Stack

[Source: architecture/tech-stack.md]

**Backend:**
- Language: TypeScript 5.3+
- Framework: Express 4.18+
- ORM: Prisma 5.7+
- Validation: Zod 3.22+
- Testing: Jest 29.7+
- Database: PostgreSQL 15+

**Frontend:**
- Language: TypeScript 5.3+
- Framework: React 18.2+
- UI Library: Material-UI 5.15+
- Forms: React Hook Form 7.48+
- Data Fetching: TanStack Query 5.17+
- Testing: Vitest 1.2+

## Project Structure Notes

This story adds new PCB management capabilities. Files should be organized according to the established monorepo structure:

- Backend API code: `apps/api/src/`
- Frontend web code: `apps/web/src/`
- Shared types: `packages/shared/src/types/`
- Shared validation: `packages/shared/src/schemas/`

All file paths must follow the unified project structure documented in architecture/unified-project-structure.md.
