# Backend Architecture

## Service Architecture

### Modular Service Pattern

To maintain code modularity and prevent service files from exceeding 500 lines, complex services are organized using a two-tier pattern of **specialized services** and **helper modules**. This pattern is currently implemented for strap operations:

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

### Controller/Route Organization

**Modular Controller Pattern:**
Controllers follow the same modular organization as services to maintain <500 line files.

```text
src/
├── controllers/
│   ├── auth.controller.ts
│   ├── component.controller.ts
│   ├── pcb.controller.ts
│   ├── workflow.controller.ts
│   ├── strap.controller.ts                 # Thin coordinator (53 lines)
│   ├── strap-kanban.controller.ts          # Kanban operations (83 lines)
│   ├── strap-creation.controller.ts        # Creation operations (95 lines)
│   ├── strap-pcb.controller.ts             # PCB assignment (318 lines)
│   ├── strap-step.controller.ts            # Step operations (318 lines)
│   ├── strap-scrap.controller.ts           # Scrap operations (118 lines)
│   ├── strap-completion.controller.ts      # Completion operations (115 lines)
│   └── order.controller.ts
├── services/
│   ├── auth.service.ts
│   ├── inventory.service.ts
│   ├── workflow.service.ts
│   ├── pcb.service.ts
│   ├── strap.service.ts                    # Main coordinator (398 lines)
│   ├── strap-creation.service.ts           # Strap creation (313 lines)
│   ├── strap-pcb.service.ts                # PCB assignment (181 lines)
│   ├── strap-scrap.service.ts              # Scrap operations (384 lines)
│   ├── strap-step.service.ts               # Step operations (367 lines)
│   ├── strap-completion.service.ts         # Completion & inventory (318 lines)
│   ├── order.service.ts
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

  // For row-level locking in transactions
  async findByIdForUpdate(id: string, tx: Prisma.TransactionClient): Promise<T | null> {
    const result = await tx.$queryRaw`
      SELECT * FROM ${Prisma.raw(this.model)}
      WHERE id = ${id}
      FOR UPDATE
    `;
    return result[0] || null;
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

### Auth Flow
```mermaid
sequenceDiagram
    participant C as Client
    participant API as API Server
    participant Auth as Auth Service
    participant DB as Database
    participant Redis as Redis Cache

    C->>API: POST /auth/login {email, password}
    API->>Auth: Validate credentials
    Auth->>DB: Query user by email
    DB-->>Auth: User record
    Auth->>Auth: Verify password hash

    alt Valid credentials
        Auth->>Auth: Generate JWT token
        Auth->>Redis: Store refresh token
        Auth-->>API: Return tokens
        API-->>C: 200 {token, refreshToken, user}
    else Invalid credentials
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
        C->>API: POST /auth/refresh
        API->>Redis: Validate refresh token
        Redis-->>API: Token valid
        API->>Auth: Generate new JWT
        Auth-->>API: New tokens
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
  const provider = process.env.AUTH_PROVIDER || 'local';

  switch (provider) {
    case 'sso':
      return new SSOAuthProvider();
    default:
      return new LocalAuthProvider();
  }
};
```
