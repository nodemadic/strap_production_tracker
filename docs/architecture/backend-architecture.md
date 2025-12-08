# Backend Architecture

## Service Architecture

### Modular Service Pattern

To maintain code modularity and prevent service files from exceeding 500 lines, complex services are organized using a two-tier pattern of **specialized services** and **helper modules**. This pattern is currently implemented for strap and workflow operations:

**Service Module Organization (strap.service.ts ecosystem):**

**Main Coordinator (398 lines):**
- **strap.service.ts**: Thin coordinator that delegates to specialized services
  - WebSocket server management (`setWebSocketServer`, `getWebSocketServer`)
  - Core Kanban operations (`getKanbanData`, `moveStrapToStep`)
  - Re-exports all specialized service functions for backwards compatibility

**Specialized Service Modules (1,563 lines total):**
- **strap-creation.service.ts** (313 lines): Strap creation and initialization
  - `generateStrapUID()`: Unique UID generation with retry logic
  - `preAllocateComponents()`: Component pre-allocation from workflow
  - `createStrap()`: Single strap creation with inventory validation
  - `createStrapBatch()`: Batch creation with transactional safety
- **strap-pcb.service.ts** (181 lines): PCB assignment operations
  - `assignPCB()`: Assign PCB to strap with compatibility checks
  - `bulkAssignPCBs()`: Bulk PCB assignment with conflict handling
  - `getAvailablePCBs()`: Fetch available PCBs for assignment
- **strap-scrap.service.ts** (384 lines): Scrap and salvage operations
  - `scrapStrap()`: Scrap strap with PCB/component salvage
  - `bulkScrapStraps()`: Bulk scrap with transactional rollback
  - `unscrapStrap()`: Scrap reversal within time window
- **strap-step.service.ts** (367 lines): Production step operations
  - `completeStep()`: Complete current step with resource consumption
  - `blockStrap()` / `unblockStrap()`: Block/unblock straps
  - `skipStep()`: Skip step with authorization
  - `undoStep()`: Undo recently completed step
- **strap-completion.service.ts** (318 lines): Completion and finished inventory
  - `completeStrap()`: Complete production with quality check
  - `quarantineStrap()`: Quarantine failed straps
  - `getFinishedInventory()`: Query finished inventory with filters

**Helper Modules (783 lines total):**
- **strap-formatting.helper.ts** (54 lines): Data transformation
  - `formatStrapResponse()`: Converts Prisma models to shared types
  - `formatStrapForKanban()`: Kanban-specific formatting
- **strap-websocket.helper.ts** (236 lines): WebSocket broadcasting
  - Event broadcasting for all strap operations
- **strap-inventory.helper.ts** (98 lines): Inventory checks
  - `checkInventoryAvailability()`: Non-transactional checks
  - `checkInventoryAvailabilityWithTx()`: Transactional with locking
- **strap-validation.helper.ts** (210 lines): Business logic validation
  - Status validations, role checks, time window validations
- **strap-history.helper.ts** (185 lines): Step history manipulation
  - History updates, step transitions, status determination

**Architecture Benefits:**
- **Maintainability**: All files remain under 500 lines (main coordinator: 398 lines)
- **Separation of Concerns**: Each service module handles a distinct domain
- **Testability**: Focused modules are easier to unit test
- **Backwards Compatibility**: Main service re-exports maintain existing imports
- **Scalability**: New functionality can be added as new service modules
- **Team Collaboration**: Different developers can work on different modules

**Service Module Organization (workflow.service.ts ecosystem):**

**Main Coordinator (224 lines):**
- **workflow.service.ts**: Thin coordinator that delegates to specialized workflow services
  - Core workflow operations orchestration
  - Re-exports all specialized service functions for backwards compatibility

**Specialized Service Modules (in workflow/ subdirectory):**
- **workflow-crud.service.ts** (189 lines): Create, Read, Update, Delete operations
  - Workflow CRUD operations with validation
  - Active/inactive workflow management
- **workflow-library.service.ts** (124 lines): Workflow library and template management
  - Save/load workflows to/from library
  - Template cloning and versioning
- **workflow-version.service.ts** (118 lines): Version control
  - Workflow versioning and history
  - Version comparison and rollback
- **workflow-consumption.service.ts** (151 lines): Resource consumption calculation
  - Calculate total component consumption
  - Resource allocation and tracking
- **workflow-import-export.service.ts** (91 lines): Import/export functionality
  - Export workflows to JSON/CSV
  - Import workflows with validation
- **workflow-testing.service.ts** (103 lines): Test data generation
  - Generate test data for workflow validation
  - Dry-run simulations
- **workflow-analytics.service.ts** (78 lines): Analytics and reporting
  - Workflow performance metrics
  - Usage analytics

**Helper Modules:**
- **workflow-validation.helper.ts** (114 lines): Business logic validation
  - Workflow structure validation
  - Step configuration validation
  - Dependency and cycle detection

**Supporting Services (top-level):**
- **workflow-validation.service.ts** (160 lines): Comprehensive validation service coordinator
  - Orchestrates validation across workflow structure, inventory, and configuration
- **workflow-test-data.service.ts** (193 lines): Test data generation service
  - Creates realistic test data for workflow testing and validation

**Workflow Validation Service Modules (in workflow-validation/ subdirectory):**
- **validation-rules.service.ts** (297 lines): Validation rule engine
  - Step configuration validation
  - Component availability checks
  - Workflow structure validation
- **dry-run-execution.service.ts** (235 lines): Dry-run simulation
  - Simulate workflow execution without actual inventory changes
  - Test workflow logic and resource consumption
- **consumption-preview.service.ts** (196 lines): Resource consumption preview
  - Calculate and preview component consumption
  - Inventory impact analysis
- **performance-analysis.service.ts** (118 lines): Performance metrics
  - Analyze workflow performance characteristics
  - Identify bottlenecks and optimization opportunities
- **formula-evaluation.service.ts** (73 lines): Formula calculation
  - Evaluate dynamic consumption formulas
  - Validate formula syntax and logic

### Controller/Route Organization

**Modular Controller Pattern:**
Controllers follow the same modular organization as services to maintain <500 line files.

```text
src/
├── controllers/
│   ├── auth.controller.ts
│   ├── component.controller.ts
│   ├── pcb.controller.ts
│   ├── order.controller.ts
│   ├── workflow.controller.ts              # Thin coordinator (60 lines)
│   ├── workflow/                           # Workflow specialized controllers
│   │   ├── workflow-crud.controller.ts     # CRUD operations (204 lines)
│   │   ├── workflow-library.controller.ts  # Library management (152 lines)
│   │   ├── workflow-validation.controller.ts # Validation (209 lines)
│   │   ├── workflow-version.controller.ts  # Version control (71 lines)
│   │   ├── workflow-import-export.controller.ts # Import/export (83 lines)
│   │   └── workflow-analytics.controller.ts # Analytics (82 lines)
│   ├── strap.controller.ts                 # Thin coordinator (53 lines)
│   ├── strap-kanban.controller.ts          # Kanban operations (83 lines)
│   ├── strap-creation.controller.ts        # Creation operations (95 lines)
│   ├── strap-pcb.controller.ts             # PCB assignment (318 lines)
│   ├── strap-step.controller.ts            # Step operations (318 lines)
│   ├── strap-scrap.controller.ts           # Scrap operations (118 lines)
│   └── strap-completion.controller.ts      # Completion operations (115 lines)
├── services/
│   ├── auth.service.ts
│   ├── inventory.service.ts
│   ├── pcb.service.ts
│   ├── order.service.ts
│   ├── workflow.service.ts                 # Main coordinator (224 lines)
│   ├── workflow-validation.service.ts      # Validation orchestration (160 lines)
│   ├── workflow-test-data.service.ts       # Test data generation (193 lines)
│   ├── strap.service.ts                    # Main coordinator (398 lines)
│   ├── strap-creation.service.ts           # Strap creation (313 lines)
│   ├── strap-pcb.service.ts                # PCB assignment (181 lines)
│   ├── strap-scrap.service.ts              # Scrap operations (384 lines)
│   ├── strap-step.service.ts               # Step operations (367 lines)
│   ├── strap-completion.service.ts         # Completion & inventory (318 lines)
│   ├── workflow/                           # Workflow specialized services
│   │   ├── workflow-crud.service.ts        # CRUD operations (189 lines)
│   │   ├── workflow-library.service.ts     # Library management (124 lines)
│   │   ├── workflow-version.service.ts     # Version control (118 lines)
│   │   ├── workflow-consumption.service.ts # Resource calculation (151 lines)
│   │   ├── workflow-import-export.service.ts # Import/export (91 lines)
│   │   ├── workflow-testing.service.ts     # Testing utilities (103 lines)
│   │   ├── workflow-analytics.service.ts   # Analytics (78 lines)
│   │   └── workflow-validation.helper.ts   # Validation helpers (114 lines)
│   ├── workflow-validation/                # Workflow validation specialized services
│   │   ├── validation-rules.service.ts     # Validation rules (297 lines)
│   │   ├── dry-run-execution.service.ts    # Dry-run simulation (235 lines)
│   │   ├── consumption-preview.service.ts  # Consumption preview (196 lines)
│   │   ├── performance-analysis.service.ts # Performance metrics (118 lines)
│   │   └── formula-evaluation.service.ts   # Formula evaluation (73 lines)
│   └── helpers/
│       ├── strap-formatting.helper.ts      # Formatting (54 lines)
│       ├── strap-websocket.helper.ts       # WebSocket events (236 lines)
│       ├── strap-inventory.helper.ts       # Inventory checks (98 lines)
│       ├── strap-validation.helper.ts      # Validations (210 lines)
│       └── strap-history.helper.ts         # History management (185 lines)
├── repositories/
│   ├── base.repository.ts
│   ├── component.repository.ts
│   ├── pcb.repository.ts
│   └── strap.repository.ts
├── middleware/
│   ├── auth.middleware.ts
│   ├── validation.middleware.ts
│   ├── rateLimit.middleware.ts
│   └── errorHandler.middleware.ts
├── utils/
│   ├── logger.ts
│   ├── cache.ts
│   └── websocket.ts
└── app.ts
```

### Controller Template
```typescript
// controllers/strap.controller.ts
import { Request, Response, NextFunction } from 'express';
import { StrapService } from '../services/strap.service';
import { WorkflowService } from '../services/workflow.service';
import { InventoryService } from '../services/inventory.service';
import { WebSocketManager } from '../utils/websocket';
import { AppError } from '../utils/errors';

export class StrapController {
  constructor(
    private strapService: StrapService,
    private workflowService: WorkflowService,
    private inventoryService: InventoryService,
    private wsManager: WebSocketManager
  ) {}

  async createStrap(req: Request, res: Response, next: NextFunction) {
    try {
      const { workflowId, priority, orderId, notes } = req.body;
      const userId = req.user!.id;

      // Validate workflow exists and is active
      const workflow = await this.workflowService.getById(workflowId);
      if (!workflow.isActive) {
        throw new AppError('Workflow is not active', 400);
      }

      // Check inventory availability for initial components
      const availability = await this.inventoryService.checkAvailability(
        workflow.steps[0].requiredComponents
      );
      if (!availability.available) {
        throw new AppError(`Insufficient inventory: ${availability.missing.join(', ')}`, 400);
      }

      // Create strap with workflow snapshot
      const strap = await this.strapService.create({
        workflowId,
        workflowSnapshot: workflow,
        priority,
        orderId,
        notes,
        createdBy: userId
      });

      // Broadcast to kanban subscribers
      this.wsManager.broadcastToRoom(`workflow-${workflowId}`, {
        type: 'strap.created',
        data: strap
      });

      res.status(201).json(strap);
    } catch (error) {
      next(error);
    }
  }

  async advanceStep(req: Request, res: Response, next: NextFunction) {
    try {
      const { uid } = req.params;
      const { notes } = req.body;
      const userId = req.user!.id;

      // Use transaction for atomic operation
      const result = await this.strapService.advanceStepTransaction(async (trx) => {
        // Get current strap state with lock
        const strap = await this.strapService.getByIdForUpdate(uid, trx);

        if (strap.status === 'Blocked') {
          throw new AppError('Strap is blocked and cannot advance', 400);
        }

        const nextStepIndex = strap.currentStepIndex + 1;
        const workflow = strap.workflowSnapshot;

        if (nextStepIndex >= workflow.steps.length) {
          throw new AppError('No more steps in workflow', 400);
        }

        const nextStep = workflow.steps[nextStepIndex];

        // Check if PCB assignment required
        if (nextStep.type === 'PCBAssignment' && !strap.pcbId) {
          return {
            requiresPCB: true,
            availablePCBs: await this.pcbService.getAvailable(strap.components)
          };
        }

        // Consume components for current step
        if (workflow.steps[strap.currentStepIndex].requiredComponents?.length > 0) {
          await this.inventoryService.consumeComponents(
            workflow.steps[strap.currentStepIndex].requiredComponents,
            strap.uid,
            trx
          );
        }

        // Update strap
        const updatedStrap = await this.strapService.update(
          uid,
          {
            currentStepIndex: nextStepIndex,
            status: nextStepIndex === workflow.steps.length - 1 ? 'Complete' : 'InProgress',
            stepHistory: [
              ...strap.stepHistory,
              {
                stepIndex: strap.currentStepIndex,
                completedAt: new Date(),
                completedBy: userId,
                notes
              }
            ]
          },
          trx
        );

        // Broadcast update
        this.wsManager.broadcastToRoom(`workflow-${strap.workflowId}`, {
          type: 'strap.advanced',
          data: {
            uid: strap.uid,
            fromStep: strap.currentStepIndex,
            toStep: nextStepIndex
          }
        });

        return updatedStrap;
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  // Additional controller methods...
}
```

## Database Architecture

> **Database:** SQLite (all environments)
> **Pattern:** CQRS with write queue serialization

### CQRS Pattern

The backend implements Command Query Responsibility Segregation (CQRS) to handle SQLite's single-writer constraint:

```
┌─────────────────────────────────────────────────────────────────┐
│                         API LAYER                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  GET /api/*                    POST/PUT/DELETE /api/*           │
│       │                              │                          │
│       ▼                              ▼                          │
│  ┌──────────┐                 ┌─────────────┐                   │
│  │  READER  │                 │ WRITE QUEUE │                   │
│  │          │                 │ (FIFO)      │                   │
│  │ Direct   │                 │             │                   │
│  │ SQLite   │                 │ Local: Mem  │                   │
│  │ query    │                 │ AWS: SQS    │                   │
│  └────┬─────┘                 └──────┬──────┘                   │
│       │                              │                          │
│       │                              ▼                          │
│       │                       ┌─────────────┐                   │
│       │                       │   WRITER    │                   │
│       │                       │ (Single)    │                   │
│       │                       │             │                   │
│       │                       │ Concur = 1  │                   │
│       │                       └──────┬──────┘                   │
│       │                              │                          │
│       ▼                              ▼                          │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                      SQLite                               │  │
│  │  Local: file:./data/strap-db.sqlite                       │  │
│  │  AWS: file:/tmp/strap-db.sqlite (synced with S3)          │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Write Operations (CQRS)

Write operations return `202 Accepted` immediately after queuing:

```typescript
// controllers/strap.controller.ts - CQRS Write Pattern
import { WriteQueue } from '../infrastructure/write-queue';

export class StrapController {
  constructor(private writeQueue: WriteQueue) {}

  async createStrap(req: Request, res: Response, next: NextFunction) {
    try {
      const { workflowId, priority, orderId, notes } = req.body;
      const userId = req.user!.id;

      // Enqueue write operation (returns immediately)
      await this.writeQueue.enqueue({
        type: 'CREATE_STRAP',
        payload: { workflowId, priority, orderId, notes, createdBy: userId },
        correlationId: crypto.randomUUID()
      });

      // Return 202 Accepted (write will complete asynchronously)
      res.status(202).json({
        message: 'Accepted',
        status: 'queued'
      });
    } catch (error) {
      next(error);
    }
  }
}
```

### Data Access Layer

```typescript
// repositories/base.repository.ts
import { PrismaClient, Prisma } from '@prisma/client';

export abstract class BaseRepository<T> {
  constructor(
    protected prisma: PrismaClient,
    protected model: any
  ) {}

  async findById(id: string, tx?: Prisma.TransactionClient): Promise<T | null> {
    const client = tx || this.prisma;
    return client[this.model].findUnique({ where: { id } });
  }

  async findMany(
    where?: any,
    options?: {
      orderBy?: any;
      take?: number;
      skip?: number;
      include?: any;
    },
    tx?: Prisma.TransactionClient
  ): Promise<T[]> {
    const client = tx || this.prisma;
    return client[this.model].findMany({
      where,
      ...options
    });
  }

  async create(data: any, tx?: Prisma.TransactionClient): Promise<T> {
    const client = tx || this.prisma;
    return client[this.model].create({ data });
  }

  async update(id: string, data: any, tx?: Prisma.TransactionClient): Promise<T> {
    const client = tx || this.prisma;
    return client[this.model].update({
      where: { id },
      data
    });
  }

  // Optimistic locking for SQLite (replaces FOR UPDATE)
  async findByIdWithVersion(id: string): Promise<(T & { updatedAt: Date }) | null> {
    return this.prisma[this.model].findUnique({
      where: { id },
      select: { updatedAt: true }
    });
  }

  async updateWithOptimisticLock(
    id: string,
    data: any,
    expectedUpdatedAt: Date
  ): Promise<T> {
    const result = await this.prisma[this.model].updateMany({
      where: {
        id,
        updatedAt: expectedUpdatedAt  // Only update if version matches
      },
      data: {
        ...data,
        updatedAt: new Date()
      }
    });

    if (result.count === 0) {
      throw new Error('Concurrent modification detected');
    }

    return this.findById(id) as Promise<T>;
  }
}

// repositories/strap.repository.ts
import { Strap, StrapStatus } from '@prisma/client';
import { BaseRepository } from './base.repository';

export class StrapRepository extends BaseRepository<Strap> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'strap');
  }

  async findByWorkflow(
    workflowId: string,
    status?: StrapStatus[]
  ): Promise<Strap[]> {
    return this.findMany({
      workflowId,
      ...(status && { status: { in: status } })
    }, {
      orderBy: [
        { priority: 'desc' },
        { startedAt: 'asc' }
      ],
      include: {
        pcb: true,
        order: true,
        assignedTo: true
      }
    });
  }

  async getKanbanData(workflowId: string): Promise<Map<number, Strap[]>> {
    const straps = await this.findByWorkflow(workflowId, [
      'Queued', 'InProgress', 'Blocked', 'Testing'
    ]);

    const kanbanMap = new Map<number, Strap[]>();
    straps.forEach(strap => {
      const column = kanbanMap.get(strap.currentStepIndex) || [];
      column.push(strap);
      kanbanMap.set(strap.currentStepIndex, column);
    });

    return kanbanMap;
  }
}
```

## Authentication and Authorization

### Auth Providers

The system supports pluggable authentication providers:

| Provider | Environment | Description |
|----------|-------------|-------------|
| `MockAuthProvider` | Local, AWS Dev | Accepts any username/password for development |
| `CognitoAuthProvider` | AWS Prod | AWS Cognito with JWKS JWT validation |

### Auth Flow (MockAuthProvider - Development)
```mermaid
sequenceDiagram
    participant C as Client
    participant API as API Server
    participant Auth as MockAuthProvider
    participant DB as SQLite

    C->>API: POST /auth/login {email, password}
    API->>Auth: Validate credentials
    Auth->>DB: Query user by email
    DB-->>Auth: User record (or create if not exists)
    Auth->>Auth: Accept any password (dev mode)

    alt Valid credentials
        Auth->>Auth: Generate JWT token
        Auth-->>API: Return token + user
        API-->>C: 200 {token, user}
    else User creation failed
        Auth-->>API: Authentication failed
        API-->>C: 401 Unauthorized
    end

    Note over C,API: Subsequent requests

    C->>API: GET /straps (Bearer token)
    API->>Auth: Validate JWT
    Auth->>Auth: Verify signature & expiry

    alt Valid token
        Auth-->>API: User context
        API->>API: Process request
        API-->>C: 200 Response
    else Expired token
        API-->>C: 401 Token expired
        C->>API: POST /auth/login (re-authenticate)
    end
```

### Auth Flow (CognitoAuthProvider - Production)
```mermaid
sequenceDiagram
    participant C as Client
    participant API as API Server
    participant Auth as CognitoAuthProvider
    participant Cognito as AWS Cognito
    participant DB as SQLite

    C->>API: POST /auth/login {email, password}
    API->>Auth: Validate credentials
    Auth->>Cognito: InitiateAuth (USER_PASSWORD_AUTH)
    Cognito-->>Auth: JWT tokens (access, id, refresh)
    Auth->>Auth: Validate JWT with JWKS
    Auth->>DB: Sync user to local DB
    Auth-->>API: Return tokens + user
    API-->>C: 200 {token, refreshToken, user}

    Note over C,API: Subsequent requests

    C->>API: GET /straps (Bearer token)
    API->>Auth: Validate JWT
    Auth->>Auth: Verify with Cognito JWKS

    alt Valid token
        Auth-->>API: User context
        API->>API: Process request
        API-->>C: 200 Response
    else Expired token
        API-->>C: 401 Token expired
        C->>API: POST /auth/refresh {refreshToken}
        API->>Cognito: InitiateAuth (REFRESH_TOKEN_AUTH)
        Cognito-->>API: New tokens
        API-->>C: 200 New tokens
    end
```

### Middleware/Guards
```typescript
// middleware/auth.middleware.ts
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '../utils/errors';

interface JWTPayload {
  userId: string;
  email: string;
  role: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
      };
    }
  }
}

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      throw new AppError('No authentication token provided', 401);
    }

    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET!
    ) as JWTPayload;

    req.user = {
      id: payload.userId,
      email: payload.email,
      role: payload.role
    };

    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      next(new AppError('Token has expired', 401));
    } else if (error instanceof jwt.JsonWebTokenError) {
      next(new AppError('Invalid token', 401));
    } else {
      next(error);
    }
  }
};

export const authorize = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }

    if (!roles.includes(req.user.role)) {
      return next(
        new AppError(
          `Role ${req.user.role} is not authorized for this resource`,
          403
        )
      );
    }

    next();
  };
};

// Pluggable auth provider interface
export interface AuthProvider {
  authenticate(credentials: any): Promise<{ user: User; token: string }>;
  verify(token: string): Promise<JWTPayload>;
  refresh(refreshToken: string): Promise<{ token: string; refreshToken: string }>;
}

// Auth provider factory
export const getAuthProvider = (): AuthProvider => {
  const provider = process.env.AUTH_PROVIDER || 'mock';

  switch (provider) {
    case 'cognito':
      return new CognitoAuthProvider();
    case 'mock':
    default:
      return new MockAuthProvider();
  }
};
```

### Infrastructure Adapters

The backend uses adapter pattern for environment-specific implementations:

```typescript
// infrastructure/adapters.ts

// Write Queue Adapter
export interface WriteQueueAdapter {
  enqueue(message: WriteMessage): Promise<void>;
}

export class LocalWriteQueue implements WriteQueueAdapter {
  // In-memory FIFO queue for local development
}

export class SQSWriteQueue implements WriteQueueAdapter {
  // AWS SQS FIFO queue for production
}

// WebSocket Adapter
export interface WebSocketAdapter {
  broadcast(room: string, message: any): Promise<void>;
  sendToConnection(connectionId: string, message: any): Promise<void>;
}

export class LocalWSAdapter implements WebSocketAdapter {
  // Native ws package for local development
}

export class APIGatewayWSAdapter implements WebSocketAdapter {
  // API Gateway Management API for AWS
}

// Connection Store Adapter
export interface ConnectionStoreAdapter {
  add(connectionId: string, userId: string, room: string): Promise<void>;
  remove(connectionId: string): Promise<void>;
  getByRoom(room: string): Promise<string[]>;
}

export class LocalConnectionStore implements ConnectionStoreAdapter {
  // In-memory Map for local development
}

export class DynamoDBConnectionStore implements ConnectionStoreAdapter {
  // DynamoDB table for AWS
}

// Storage Adapter
export interface StorageAdapter {
  get(key: string): Promise<Buffer>;
  put(key: string, data: Buffer): Promise<void>;
}

export class LocalStorageAdapter implements StorageAdapter {
  // Filesystem for local development
}

export class S3StorageAdapter implements StorageAdapter {
  // S3 for AWS (SQLite database file)
}
```

### Environment Configuration

```typescript
// config/adapters.ts
export function getAdapters() {
  return {
    writeQueue: process.env.QUEUE_PROVIDER === 'sqs'
      ? new SQSWriteQueue()
      : new LocalWriteQueue(),

    webSocket: process.env.WEBSOCKET_PROVIDER === 'api-gateway'
      ? new APIGatewayWSAdapter()
      : new LocalWSAdapter(),

    connectionStore: process.env.CONNECTIONS_STORE === 'dynamodb'
      ? new DynamoDBConnectionStore()
      : new LocalConnectionStore(),

    storage: process.env.STORAGE_PROVIDER === 's3'
      ? new S3StorageAdapter()
      : new LocalStorageAdapter(),

    auth: process.env.AUTH_PROVIDER === 'cognito'
      ? new CognitoAuthProvider()
      : new MockAuthProvider()
  };
}
```
