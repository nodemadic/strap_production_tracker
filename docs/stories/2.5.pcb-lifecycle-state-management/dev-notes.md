# Dev Notes

## Overview
This story implements comprehensive PCB lifecycle state management, building on the existing PCB model and adding robust state transition validation, history tracking, bulk operations, and reuse warnings. The PCB schema already exists in the database - this story enhances the business logic and API layer.

## Previous Story Insights
- Story 2.4 is currently in Draft status - no completion insights available yet
- Stories 2.1-2.3 have established patterns for component management and inventory tracking
- Follow the same architectural patterns used in previous Epic 2 stories

## Data Models

### PCB Model (Existing Schema)
[Source: apps/api/src/prisma/schema.prisma:159-189]

The PCB model already exists with the following structure:
```typescript
model PCB {
  id           String     @id @default(uuid())
  serialNumber String     @unique @map("serial_number") @db.Char(6)
  componentId  String     @map("component_id")
  status       PCBStatus  @default(Unflashed)
  testStatus   TestStatus @default(Pending) @map("test_status")
  currentStrapId String?  @unique @map("current_strap_id")
  history      Json       @default("[]")
  notes        String?
  // Audit fields...
}
```

### PCB Status Enum
[Source: apps/api/src/prisma/schema.prisma:33-42]
```typescript
enum PCBStatus {
  Unflashed
  Flashed
  Available
  Assigned
  InUse
  Failed
  Salvaged
  Quarantined
}
```

**Mapping to Story Requirements:**
- ✅ unflashed → Unflashed
- ✅ flashed → Flashed
- ✅ tested-pass → Available (existing)
- ⚠️ tested-fail → Failed (existing, but may need clarification)
- ✅ assigned → Assigned
- ✅ in-use → InUse
- ✅ salvaged → Salvaged
- ✅ quarantined → Quarantined

**Note:** The existing schema already supports all required states. The "Available" state represents a tested-pass PCB ready for assignment.

### Test Status Enum
[Source: apps/api/src/prisma/schema.prisma:44-48]
```typescript
enum TestStatus {
  Pending
  Pass
  Fail
}
```

### PCB History Structure
The `history` field is a JSON array. Define the structure in shared types:
```typescript
interface PCBHistoryEntry {
  timestamp: Date;
  fromState: PCBStatus;
  toState: PCBStatus;
  userId: string;
  userName: string;
  strapId?: string;
  notes?: string;
}
```

### User Name Resolution for History Entries
To populate the `userName` field in history entries, query the User table directly:
```typescript
// In PCBLifecycleService.transitionPCBState method:
const user = await this.prisma.user.findUnique({
  where: { id: userId },
  select: { name: true }
});

const historyEntry: PCBHistoryEntry = {
  timestamp: new Date(),
  fromState: currentPCB.status,
  toState: newState,
  userId,
  userName: user?.name || 'Unknown User',
  notes
};
```
**Note:** There is no UserRepository in the codebase yet. Query User table directly via Prisma client.

## State Transition Rules (Finite State Machine)

### Valid State Transitions
```
Unflashed → Flashed (during DFU flashing)
Flashed → Available (test passed)
Flashed → Failed (test failed)
Available → Assigned (assigned to strap)
Assigned → InUse (strap enters production)
InUse → Salvaged (strap completed, PCB recovered)
InUse → Quarantined (issue discovered)
Salvaged → Assigned (PCB reused - with warning)
Failed → Quarantined (optional, for tracking)
```

### Invalid Transitions (Must Block)
- Cannot assign Failed or Quarantined PCBs to new straps
- Cannot transition from Quarantined to any production state without explicit approval
- Cannot skip states (e.g., Unflashed directly to Available)

## API Specifications

### Endpoints to Create
[Source: Based on backend-architecture.md patterns]

1. **POST /api/v1/pcbs/:id/transition**
   - Request: `{ newState: PCBStatus, notes?: string }`
   - Response: Updated PCB with history
   - Validates transition rules
   - Records actor and timestamp

2. **POST /api/v1/pcbs/bulk-transition**
   - Request: `{ pcbIds: string[], newState: PCBStatus, notes?: string }`
   - Response: `{ successful: string[], failed: { id: string, reason: string }[] }`
   - Uses database transaction
   - Validates each transition before executing

3. **GET /api/v1/pcbs/:id/history**
   - Returns complete state change history
   - Includes actor names and timestamps

4. **GET /api/v1/pcbs?status=Available&testStatus=Pass**
   - Query PCBs by state
   - Support filtering by multiple states
   - Pagination support

5. **POST /api/v1/pcbs/:id/quarantine**
   - Request: `{ reason: string }`
   - Requires reason (validated)
   - Transitions to Quarantined state

6. **GET /api/v1/pcbs/quarantined?search=<term>**
   - Search quarantined PCBs by reason
   - Returns list with quarantine details

7. **GET /api/v1/pcbs/:id/warnings**
   - Returns warnings for reused PCBs
   - Shows previous strap assignments from history

### Authentication & Authorization
[Source: architecture/backend-architecture.md:333-430]
- All endpoints require JWT authentication
- Use `authenticate` middleware
- Use `authorize(['Engineer', 'Admin'])` for state transitions
- Bulk operations require 'Engineer' or 'Admin' role

## File Locations

### Files to Create
[Source: architecture/unified-project-structure.md:26-43]

**Backend:**
- `apps/api/src/services/pcb-lifecycle.service.ts` - State transition business logic
- `apps/api/src/controllers/pcb-lifecycle.controller.ts` - HTTP request handlers
- `apps/api/src/routes/v1/pcb-lifecycle.routes.ts` - Route definitions
- `apps/api/src/schemas/pcb-lifecycle.schema.ts` - Zod validation schemas

**Shared Types:**
- `packages/shared/src/types/pcb.ts` - PCB TypeScript interfaces (create or enhance)

**Tests:**
- `apps/api/tests/unit/services/pcb-lifecycle.service.test.ts` - Service unit tests
- `apps/api/tests/unit/repositories/pcb.repository.test.ts` - Repository tests
- `apps/api/tests/integration/api/pcb-lifecycle.test.ts` - API integration tests

### Files to Modify
- **`apps/api/src/repositories/pcb.repository.ts`** - ENHANCE existing repository with lifecycle methods
  - **Existing methods to PRESERVE:** `getNextSerial()`, `findBySerial()`, `createPCB()`, `createBulkPCBs()`
  - **New methods to ADD:** `findByState()`, `findQuarantined()`, `updateState()`, `bulkUpdateState()`
- `apps/api/src/routes/v1/index.ts` - Register new PCB lifecycle routes
- `apps/api/src/prisma/schema.prisma` - Add migration if schema changes needed (unlikely - all fields exist)

## Component Specifications

### Service Layer Pattern
[Source: architecture/backend-architecture.md:3-178]

Follow the service-repository pattern established in the architecture:
1. **Controller** handles HTTP requests/responses
2. **Service** contains business logic and validation
3. **Repository** handles database operations
4. Use **Prisma transactions** for atomic operations

Example service method structure:
```typescript
class PCBLifecycleService {
  constructor(
    private pcbRepository: PCBRepository,
    private userRepository: UserRepository
  ) {}

  async transitionState(
    pcbId: string,
    newState: PCBStatus,
    userId: string,
    notes?: string
  ): Promise<PCB> {
    // 1. Get current PCB state
    const pcb = await this.pcbRepository.findById(pcbId);

    // 2. Validate transition
    if (!this.isValidTransition(pcb.status, newState)) {
      throw new AppError('Invalid state transition', 400);
    }

    // 3. Create history entry
    const historyEntry = {
      timestamp: new Date(),
      fromState: pcb.status,
      toState: newState,
      userId,
      notes
    };

    // 4. Update PCB (in transaction)
    return this.pcbRepository.updateState(
      pcbId,
      newState,
      historyEntry
    );
  }
}
```

### Repository Pattern
[Source: architecture/backend-architecture.md:180-283]

Extend BaseRepository and use Prisma transaction client:
```typescript
class PCBRepository extends BaseRepository<PCB> {
  async updateState(
    pcbId: string,
    newState: PCBStatus,
    historyEntry: PCBHistoryEntry,
    tx?: Prisma.TransactionClient
  ): Promise<PCB> {
    const client = tx || this.prisma;

    const pcb = await client.pcb.findUnique({ where: { id: pcbId } });
    const updatedHistory = [...(pcb.history as any[]), historyEntry];

    return client.pcb.update({
      where: { id: pcbId },
      data: {
        status: newState,
        history: updatedHistory,
        updatedAt: new Date()
      }
    });
  }
}
```

## Testing Requirements

### Test Organization
[Source: architecture/testing-strategy.md:12-44]

**Backend Unit Tests** (30% of test pyramid):
- Location: `apps/api/tests/unit/services/`
- Test state transition validation logic
- Test history entry creation
- Mock repository dependencies
- Use Jest

**Backend Integration Tests** (30% of test pyramid):
- Location: `apps/api/tests/integration/api/`
- Test complete API endpoints
- Use test database
- Test transaction rollback behavior
- Test authentication/authorization

### Test Standards
- Use Jest for backend testing [Source: architecture/tech-stack.md:19]
- Follow existing test patterns in `apps/api/tests/`
- Use test fixtures for sample data
- Achieve >80% code coverage for new services
- Test both success and failure paths
- Test all state transition validations

### Key Test Scenarios
1. Valid state transitions succeed
2. Invalid state transitions return 400 error
3. Bulk transitions are atomic (all or nothing)
4. History entries are created correctly
5. Quarantine requires reason
6. Reused PCB warnings are generated
7. Failed/Quarantined PCBs cannot be assigned

## Technical Constraints

### Technology Stack
[Source: architecture/tech-stack.md]
- **Backend Framework:** Express 4.18+ with TypeScript 5.3+
- **Database:** PostgreSQL 15+ with Prisma 5.7+ ORM
- **Validation:** Zod 3.22+ for all input validation
- **Testing:** Jest 29.7+ for unit/integration tests

### Coding Standards
[Source: architecture/coding-standards.md:1-13]
- Define types in `packages/shared/src/types/` and import
- Use Zod schemas for all user input validation
- All API routes must use standard error handler
- Database transactions for complex operations
- Never access `process.env` directly - use config objects
- Use path aliases (@/) for imports

### Database Considerations
- The PCB table already exists with all necessary fields
- Use `history` JSON field for state change tracking
- Ensure `currentStrapId` is properly maintained
- Use database indexes for state queries (already exists)
- Use Prisma transactions for atomic state updates

### Performance Considerations
- Bulk operations should use single transaction
- Index on `status` field already exists [Source: schema.prisma:186]
- History array will grow - consider eventual archiving (future enhancement)
- Cache available PCB counts in Redis (future optimization)

## WebSocket Events (Optional Enhancement)
While not required by ACs, consider broadcasting PCB state changes:
```typescript
wsManager.broadcastToRoom('pcb-lifecycle', {
  type: 'pcb.state.changed',
  data: { pcbId, fromState, toState }
});
```

## Security Considerations
- Validate all state transitions server-side (never trust client)
- Quarantine reasons may contain sensitive info - apply appropriate access controls
- Audit all state changes via PCB history
- Rate limit bulk operations to prevent abuse

## Project Structure Alignment
All file locations follow the unified project structure defined in:
[Source: architecture/unified-project-structure.md:26-43]

The implementation follows the established patterns:
- Controllers in `apps/api/src/controllers/`
- Services in `apps/api/src/services/`
- Repositories in `apps/api/src/repositories/`
- Routes in `apps/api/src/routes/v1/`
- Schemas in `apps/api/src/schemas/`
- Shared types in `packages/shared/src/types/`

## Migration Notes
Since the PCB table and status enums already exist, no Prisma migration is required unless we discover missing fields during implementation. The existing schema supports all story requirements.

## Dependencies
This story depends on:
- Existing PCB model from earlier stories
- Authentication middleware from Story 1.3
- Base repository pattern established in Story 1.2
- Shared type definitions in packages/shared

## Integration Points

### Strap Assignment Integration (Conditional - Task 9)
**Current Status:** Strap assignment workflow may not be implemented yet.

**Integration Requirements:**
If strap service exists (`apps/api/src/services/strap.service.ts`):
- When PCB is assigned to a strap: Call `pcbLifecycleService.transitionPCBState(pcbId, 'Assigned', userId, 'Assigned to strap ${strapUid}')`
- When strap enters production: Call `pcbLifecycleService.transitionPCBState(pcbId, 'InUse', userId, 'Strap ${strapUid} started production')`
- Before assignment: Call `pcbLifecycleService.getPCBWarnings(pcbId)` and display warning if PCB was previously used
- Record strap UID in history entry notes for tracking

**If strap service does NOT exist:**
- This integration should be deferred to a future strap implementation story
- Document the integration points above for future reference
- Ensure PCBLifecycleService API is complete and ready for integration

### Other Integration Points
- Inventory management (salvaged PCBs may affect counts)
- Component compatibility checks (validate PCB compatibility before assignment)
