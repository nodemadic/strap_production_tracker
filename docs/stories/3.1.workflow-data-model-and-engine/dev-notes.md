# Dev Notes

## Previous Story Insights

From Story 2.4 (Component Compatibility Matrix System):
- Docker-first development is MANDATORY - all npm commands must run inside Docker containers
- Repository -> Service -> Controller layered architecture pattern is established
- Shared types sometimes have build issues - may need local type definitions temporarily
- All database operations use Prisma ORM with proper transaction support
- Testing uses Jest (backend) with 58 total tests passing across repository, service, and integration layers
- Integration tests require valid UUIDs (not simple strings)
- TypeScript compilation must be verified inside Docker environment
- All code must follow established patterns from previous stories (see component.service.ts, compatibility.service.ts)

[Source: docs/stories/2.4.component-compatibility-matrix/dev-agent-record.md]

## Data Models

### Workflow Model
**Purpose:** Defines production workflows with steps and resource consumption rules

[Source: docs/architecture/data-models.md#Workflow]

```typescript
interface Workflow {
  id: string;
  name: string;
  version: number;
  productLine: 'Respiration' | 'Blast' | 'Internal';
  description: string;
  steps: WorkflowStep[];
  isActive: boolean;
  isDefault: boolean;
  createdAt: Date;
  createdBy: string;
  updatedAt: Date;
}

interface WorkflowStep {
  id: string;
  order: number;
  name: string;
  type: 'Manual' | 'ResourceConsumption' | 'QualityGate' | 'PCBAssignment';
  requiredComponents: {
    componentId: string;
    quantity: number;
    consumeOnComplete: boolean;
  }[];
  estimatedDuration: number;
  instructions?: string;
  validationRules?: Record<string, any>;
}
```

**Key Points:**
- Steps stored as JSONB in database for flexibility (AC #1)
- Version number tracks workflow changes (AC #3)
- Four step types support different production needs (AC #2)
- requiredComponents array supports resource consumption (AC #5)
- validationRules supports quality gates (AC #1)

### Strap Model
**Purpose:** Represents a physical strap unit in production that follows a workflow

[Source: docs/architecture/data-models.md#Strap]

```typescript
interface Strap {
  uid: string;
  workflowId: string;
  workflowVersion: number;
  workflowSnapshot: Workflow; // JSONB - Captures workflow at creation time (AC #3)
  currentStepIndex: number;
  status: 'Queued' | 'InProgress' | 'Blocked' | 'Testing' | 'Complete' | 'Scrapped';
  priority: 'Normal' | 'High' | 'Urgent';
  components: StrapComponent[];
  pcbId: string | null;
  orderId: string | null;
  startedAt: Date;
  completedAt: Date | null;
  scrappedAt: Date | null;
  scrapReason: string | null;
  createdBy: string;
  assignedTo: string | null;
  productionNotes: string | null;
  stepHistory: StepHistoryEntry[];
}

interface StrapComponent {
  componentId: string;
  quantity: number;
  consumedAt: Date | null;
}

interface StepHistoryEntry {
  stepIndex: number;
  startedAt: Date;
  completedAt: Date | null;
  completedBy: string | null;
  notes: string | null;
}
```

**Critical Design Pattern (AC #3 - Workflow Versioning):**
- Straps store `workflowSnapshot` as JSONB containing the ENTIRE workflow definition at creation time
- This ensures workflow changes don't affect in-progress straps
- Strap executes against its snapshot, not the live workflow
- `workflowVersion` field links back to original version for reference

**State Machine Implementation (AC #4):**
- `currentStepIndex` tracks position in workflow
- `stepHistory` records all step transitions with timestamps
- State transitions must validate against workflow.steps array
- Cannot skip steps - must advance sequentially

## Database Schema

### Workflows Table
[Source: docs/architecture/database-schema.md#Workflows]

```sql
CREATE TABLE workflows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    product_line VARCHAR(100) NOT NULL,
    description TEXT,
    steps JSONB NOT NULL,                      -- AC #1: Steps with transitions and rules
    is_active BOOLEAN DEFAULT true,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(name, version)                      -- AC #3: Version tracking
);

CREATE INDEX idx_workflows_active ON workflows(product_line) WHERE is_active = true;
CREATE INDEX idx_workflows_default ON workflows(product_line) WHERE is_default = true;
```

### Straps Table
[Source: docs/architecture/database-schema.md#Straps]

```sql
CREATE TABLE straps (
    uid VARCHAR(50) PRIMARY KEY,
    workflow_id UUID NOT NULL REFERENCES workflows(id),
    workflow_version INTEGER NOT NULL,
    workflow_snapshot JSONB NOT NULL,          -- AC #3: Workflow versioning
    current_step_index INTEGER NOT NULL DEFAULT 0,  -- AC #4: State machine
    status strap_status NOT NULL DEFAULT 'Queued',
    priority strap_priority NOT NULL DEFAULT 'Normal',
    components JSONB NOT NULL DEFAULT '[]',    -- AC #5: Resource consumption
    pcb_id UUID REFERENCES pcbs(id),
    order_id UUID,
    production_notes TEXT,
    step_history JSONB DEFAULT '[]',           -- AC #4: Step transition history
    scrap_reason TEXT,
    started_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ,
    scrapped_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id),
    assigned_to UUID REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_straps_status ON straps(status);
CREATE INDEX idx_straps_workflow ON straps(workflow_id);
CREATE INDEX idx_straps_priority ON straps(priority, started_at)
    WHERE status IN ('Queued', 'InProgress');
```

**Key Indexes:**
- `idx_workflows_active`: Fast queries for active workflows by product line
- `idx_straps_status`: Kanban board queries by status
- `idx_straps_priority`: Production queue ordering

## API Specifications

### Workflow Management Endpoints
[Source: docs/architecture/api-specification.md#Workflow Management]

**Base Path:** `/api/v1/workflows`

**GET /workflows**
- Returns: List of available workflows
- Query Parameters: productLine (filter), isActive (filter)
- Authentication: Required (Bearer JWT)
- Use Case: Workflow selection for strap creation

**POST /workflows**
- Body: Workflow creation data (name, productLine, description, steps)
- Returns: 201 with created workflow
- Authentication: Required
- Authorization: Engineer, Admin roles only
- Validation: Steps array must be valid JSONB with correct structure (AC #1, #2)

**POST /workflows/{id}/validate**
- Parameters: id (path)
- Body: Workflow definition for validation
- Returns: 200 with validation results
- Use Case: Pre-creation validation of workflow structure

**Workflow Execution Context (Story 3.2+ - Future):**
The actual workflow execution API (advance step, consume resources) will be implemented
in Story 3.2+. This story (3.1) focuses on the data model and CRUD operations for workflows.

### Authentication & Authorization
[Source: docs/architecture/backend-architecture.md#Authentication and Authorization]

- All endpoints require JWT Bearer token authentication
- Use `authenticate` middleware for token validation
- Use `authorize(['Engineer', 'Admin'])` middleware for role-based access
- Token payload structure:

```typescript
interface JWTPayload {
  userId: string;
  email: string;
  role: string;
}
```

## Backend Implementation Patterns

### Repository Pattern
[Source: docs/architecture/backend-architecture.md#Data Access Layer]

Extend `BaseRepository<T>` for all repositories:

```typescript
// repositories/base.repository.ts provides:
async findById(id: string, tx?: Prisma.TransactionClient): Promise<T | null>
async findMany(where?: any, options?: {...}, tx?: Prisma.TransactionClient): Promise<T[]>
async create(data: any, tx?: Prisma.TransactionClient): Promise<T>
async update(id: string, data: any, tx?: Prisma.TransactionClient): Promise<T>
async findByIdForUpdate(id: string, tx: Prisma.TransactionClient): Promise<T | null>
```

**Workflow Repository Pattern:**
```typescript
export class WorkflowRepository extends BaseRepository<Workflow> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'workflow');
  }

  async findByProductLine(productLine: string, activeOnly: boolean = true): Promise<Workflow[]> {
    return this.findMany({
      productLine,
      ...(activeOnly && { isActive: true })
    }, {
      orderBy: { version: 'desc' }
    });
  }

  async getLatestVersion(name: string): Promise<Workflow | null> {
    // Get latest version of a workflow by name
  }
}
```

### Service Layer Pattern
[Source: docs/architecture/backend-architecture.md#Service Architecture]

Services contain business logic and use repositories for data access:

```typescript
export class WorkflowService {
  constructor(
    private workflowRepository: WorkflowRepository,
    private prisma: PrismaClient
  ) {}

  async create(data: CreateWorkflowDTO, userId: string): Promise<Workflow> {
    // AC #1: Validate steps structure
    this.validateWorkflowSteps(data.steps);

    // AC #3: Determine next version number
    const latestVersion = await this.workflowRepository.getLatestVersion(data.name);
    const version = latestVersion ? latestVersion.version + 1 : 1;

    return this.workflowRepository.create({
      ...data,
      version,
      createdBy: userId
    });
  }

  private validateWorkflowSteps(steps: WorkflowStep[]): void {
    // AC #1: Validate step structure
    // AC #2: Validate step types
    // AC #5: Validate resource consumption rules
    // Throw AppError if invalid
  }
}
```

### Controller Pattern with Transaction Support
[Source: docs/architecture/backend-architecture.md#Controller Template]

```typescript
export class StrapController {
  async advanceStep(req: Request, res: Response, next: NextFunction) {
    try {
      const { uid } = req.params;
      const { notes } = req.body;
      const userId = req.user!.id;

      // AC #7: Use transaction for atomic operation (inventory + step advance)
      const result = await this.prisma.$transaction(async (trx) => {
        // AC #4: Get strap with row lock to prevent concurrent modifications
        const strap = await this.strapRepository.findByIdForUpdate(uid, trx);

        // AC #4: State machine validation
        this.validateStepTransition(strap);

        // AC #5: Calculate and consume resources
        await this.inventoryService.consumeComponents(
          strap.workflowSnapshot.steps[strap.currentStepIndex].requiredComponents,
          uid,
          trx
        );

        // Update strap state
        return this.strapService.advanceStep(uid, notes, userId, trx);
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  }
}
```

## File Locations

### Backend Files
[Source: docs/architecture/unified-project-structure.md]

**Prisma Schema & Migrations:**
- Schema: `apps/api/src/prisma/schema.prisma`
- Migrations: `apps/api/src/prisma/migrations/`
- Workflow and Strap models already exist in schema (confirmed from database-schema.md)
- **May need migration** for any missing fields or indexes

**Repositories:**
- Workflow: `apps/api/src/repositories/workflow.repository.ts`
- Strap: `apps/api/src/repositories/strap.repository.ts`
- Base: `apps/api/src/repositories/base.repository.ts` (may already exist)

**Services:**
- Workflow: `apps/api/src/services/workflow.service.ts`
- Strap: `apps/api/src/services/strap.service.ts`

**Controllers:**
- Workflow: `apps/api/src/controllers/workflow.controller.ts`
- Strap: `apps/api/src/controllers/strap.controller.ts`

**Schemas (Zod Validation):**
- Workflow: `apps/api/src/schemas/workflow.schema.ts`
- Strap: `apps/api/src/schemas/strap.schema.ts`

**Routes:**
- Workflow: `apps/api/src/routes/v1/workflow.routes.ts`
- Strap: `apps/api/src/routes/v1/strap.routes.ts`
- Register in: `apps/api/src/routes/v1/index.ts`

### Shared Types
[Source: docs/architecture/coding-standards.md#Type Sharing]

- `packages/shared/src/types/workflow.ts`
- `packages/shared/src/types/strap.ts`
- Must be imported from shared package in both frontend and backend

### Test Files
[Source: docs/architecture/testing-strategy.md#Test Organization]

**Backend Tests:**
- Repository Unit Tests: `apps/api/tests/unit/repositories/workflow.repository.test.ts`, `strap.repository.test.ts`
- Service Unit Tests: `apps/api/tests/unit/services/workflow.service.test.ts`, `strap.service.test.ts`
- Integration Tests: `apps/api/tests/integration/api/workflow.test.ts`, `strap.test.ts`

## Technical Constraints

### Technology Stack
[Source: docs/architecture/tech-stack.md]

- **Backend:** TypeScript 5.3+, Express 4.18+, Prisma 5.7+ (ORM)
- **Database:** PostgreSQL 15+ (JSONB for workflows)
- **Validation:** Zod 3.22+ (schema validation)
- **Testing:** Jest 29.7+ (backend unit and integration tests)

### Coding Standards
[Source: docs/architecture/coding-standards.md#Critical Fullstack Rules]

**CRITICAL RULES - MUST FOLLOW:**
1. **Type Sharing:** ALWAYS define types in `packages/shared` and import from there
2. **Environment Variables:** Access ONLY through config objects, NEVER `process.env` directly
3. **Error Handling:** ALL API routes MUST use standard error handler middleware
4. **State Updates:** NEVER mutate state directly
5. **Database Transactions:** Complex operations MUST use transactions (AC #7)
6. **Validation:** Use Zod schemas for ALL user input
7. **Async Operations:** ALWAYS handle loading and error states

### Docker-First Development (MANDATORY)
[Source: docs/architecture/docker-workflow.md]

**⚠️ CRITICAL: All commands must run inside Docker containers**

```bash
# ❌ WRONG - Do not run locally
npm install
npx prisma generate
npm test

# ✅ CORRECT - Run inside Docker
docker exec strap-tracker-api npm install
docker exec strap-tracker-api npx prisma generate --schema=src/prisma/schema.prisma
docker exec strap-tracker-api npm test
```

**Running Migrations:**
```bash
docker exec strap-tracker-api npx prisma migrate dev --schema=src/prisma/schema.prisma
```

**Running Tests:**
```bash
docker exec strap-tracker-api npm test
docker exec strap-tracker-api npm test -- workflow.test.ts  # Specific test file
```

**TypeScript Compilation Check:**
```bash
docker exec strap-tracker-api npx tsc --noEmit
```

## State Machine Implementation (AC #4)

### Step Transition Validation

**Rules:**
1. Cannot skip steps - must advance sequentially
2. Cannot go backwards (unless workflow supports it)
3. currentStepIndex must be valid (0 <= index < workflow.steps.length)
4. Status transitions must be valid for current state

```typescript
validateStepTransition(strap: Strap): void {
  const workflow = strap.workflowSnapshot;
  const currentIndex = strap.currentStepIndex;

  // Check if blocked
  if (strap.status === 'Blocked') {
    throw new AppError('Cannot advance blocked strap', 400);
  }

  // Check if already complete
  if (strap.status === 'Complete') {
    throw new AppError('Strap already complete', 400);
  }

  // Check if next step exists
  if (currentIndex + 1 >= workflow.steps.length) {
    throw new AppError('No more steps in workflow', 400);
  }

  // Validate step history matches current index
  const completedSteps = strap.stepHistory.filter(h => h.completedAt !== null).length;
  if (completedSteps !== currentIndex) {
    throw new AppError('Step history inconsistent with current step', 500);
  }
}
```

## Resource Consumption Patterns (AC #5)

### Calculation Logic

```typescript
async consumeStepResources(
  strap: Strap,
  stepIndex: number,
  tx: Prisma.TransactionClient
): Promise<void> {
  const step = strap.workflowSnapshot.steps[stepIndex];

  if (!step.requiredComponents || step.requiredComponents.length === 0) {
    return; // No resources to consume
  }

  for (const required of step.requiredComponents) {
    if (!required.consumeOnComplete) {
      continue; // Skip if not consumed on this step
    }

    // Calculate quantity (may involve parameterization - AC #6)
    const quantity = this.calculateResourceQuantity(required, strap);

    // Consume from inventory with transaction
    await this.inventoryService.consumeComponent(
      required.componentId,
      quantity,
      strap.uid,
      tx
    );

    // Record consumption in strap.components
    await this.recordConsumption(strap.uid, required.componentId, quantity, tx);
  }
}

calculateResourceQuantity(
  required: RequiredComponent,
  strap: Strap
): number {
  // AC #6: Support parameterization
  // Example: quantity might be based on strap parameters
  // For now, return static quantity
  return required.quantity;
}
```

## Workflow Versioning Strategy (AC #3)

### Version Increment Pattern

```typescript
async createNewVersion(name: string, updates: Partial<Workflow>): Promise<Workflow> {
  // Get latest version
  const latest = await this.workflowRepository.getLatestVersion(name);

  if (!latest) {
    throw new AppError(`Workflow ${name} not found`, 404);
  }

  // Create new version (increment version number)
  const newVersion = {
    ...latest,
    ...updates,
    version: latest.version + 1,
    id: undefined, // New UUID will be generated
    createdAt: undefined,
    updatedAt: undefined
  };

  return this.workflowRepository.create(newVersion);
}
```

### In-Progress Strap Protection

**Key Design Decision:**
- Straps store complete workflow snapshot at creation (`workflowSnapshot` JSONB field)
- When workflow is updated, new version created
- Existing straps continue executing against their snapshot
- No impact on in-progress production

## Testing Requirements

### Testing Strategy
[Source: docs/architecture/testing-strategy.md#Testing Pyramid]

```
        E2E Tests (10%)
        /              \
    Integration Tests (30%)
    /                      \
Frontend Unit (30%)  Backend Unit (30%)
```

### Backend Testing Requirements

**Repository Unit Tests:**
- Test findByProductLine with filters
- Test getLatestVersion
- Test version number handling
- Mock Prisma client

**Service Unit Tests:**
- Test workflow creation with version increment (AC #3)
- Test step validation logic (AC #1, #2)
- Test state transition validation (AC #4)
- Test resource consumption calculations (AC #5)
- Mock repository layer

**Integration Tests:**
- Test POST /workflows - creation with steps (AC #1, #2, #3)
- Test GET /workflows - list with filters
- Test POST /workflows/{id}/validate - step validation
- Test workflow versioning (create v1, update to v2, verify v1 unchanged)
- Test authentication and authorization
- Use real test database in Docker

### Test File Pattern
[Source: docs/stories/2.4.component-compatibility-matrix/dev-agent-record.md]

```typescript
// apps/api/tests/unit/services/workflow.service.test.ts
import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { WorkflowService } from '../../../src/services/workflow.service';
import { WorkflowRepository } from '../../../src/repositories/workflow.repository';

describe('WorkflowService', () => {
  let service: WorkflowService;
  let mockRepository: jest.Mocked<WorkflowRepository>;

  beforeEach(() => {
    mockRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      // ... other methods
    } as any;

    service = new WorkflowService(mockRepository, mockPrisma);
  });

  it('should create workflow with version 1 when no previous versions exist', async () => {
    // Test implementation
  });
});
```

## Security Considerations

### Authorization
[Source: docs/architecture/backend-architecture.md#Middleware/Guards]

- Only Engineer and Admin roles can create, update, or delete workflows
- All users can view workflows (read-only)
- Technicians can advance strap steps but not modify workflows

```typescript
router.post('/workflows',
  authenticate,
  authorize(['Engineer', 'Admin']),
  workflowController.create
);
```

### Input Validation
[Source: docs/architecture/coding-standards.md#Validation]

- Validate ALL workflow step structures with Zod
- Validate step types against enum
- Validate component IDs exist
- Validate numeric fields (order, quantity, estimatedDuration >= 0)

## Performance Considerations

### Database Optimization
- Use indexes for workflow queries (productLine, isActive)
- Use indexes for strap queries (status, priority, workflowId)
- JSONB fields (steps, workflowSnapshot) support GIN indexes if needed for complex queries

### Transaction Best Practices
[Source: docs/architecture/backend-architecture.md#Controller Template]
- Keep transactions short and focused
- Lock only necessary rows (FOR UPDATE)
- Handle deadlock errors gracefully
- Use proper isolation level (default READ COMMITTED is usually sufficient)

## Known Patterns from Previous Stories

From Story 2.1 and 2.4:
- Repository extends BaseRepository<T>
- Service constructor uses dependency injection
- Controller methods: (req, res, next) => try-catch with next(error)
- Zod schemas in separate files
- Routes use Express Router
- Tests use fixtures for test data
- All UUIDs in tests must be valid UUID format

## Notes for Implementation

**Workflow CRUD Focus:**
This story (3.1) focuses on the workflow data model and CRUD operations. The actual
workflow execution (advancing straps through steps, consuming resources) will be
enhanced in future stories (3.2+). However, the data structures and validation
logic must support future execution requirements.

**Step Type Implementation (AC #2):**
All four step types must be validated in Zod schema:
- Manual: Simple instruction step
- ResourceConsumption: Consumes components from inventory
- QualityGate: Requires validation before proceeding
- PCBAssignment: Requires PCB to be assigned to strap

**Parameterization (AC #6):**
Initial implementation should support basic quantity variables. Future stories will
expand parameterization capabilities (formulas, conditional logic, etc.).
