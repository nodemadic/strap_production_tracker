# High Level Architecture

## Technical Summary

The Strap Production Tracker employs a **serverless CQRS (Command Query Responsibility Segregation) architecture** with full environment parity across local development, AWS Dev, and AWS Prod. The system uses **SQLite** as its database in all environments, with writes serialized through a FIFO queue pattern to ensure consistency. The frontend utilizes React with TypeScript and Material-UI for a drag-and-drop production management interface, while the backend runs Node.js with Express, providing RESTful APIs. Real-time production updates flow through WebSocket connections (API Gateway WebSocket in AWS, local adapter in development). Infrastructure is managed via **SST Ion** (Pulumi-based) for AWS deployments and **Docker Compose** for local development.

## Platform and Infrastructure

| Component | Local Dev | AWS Dev | AWS Prod |
|-----------|-----------|---------|----------|
| Frontend Host | Vite Dev Server | CloudFront + S3 | CloudFront + S3 |
| API Gateway | Express.js | API Gateway HTTP v2 | API Gateway HTTP v2 |
| Compute | Local handlers | Lambda Functions | Lambda Functions |
| Database | SQLite (file) | SQLite on S3 | SQLite on S3 |
| Write Queue | In-memory FIFO | SQS FIFO | SQS FIFO |
| WebSocket | Local WS Adapter | API Gateway WS | API Gateway WS |
| Connections | In-memory Map | DynamoDB | DynamoDB |
| Auth | MockAuthProvider | MockAuthProvider | CognitoAuthProvider |
| IaC | Docker Compose | SST Ion | SST Ion |

## Repository Structure

- **Structure:** Monorepo with clear package boundaries
- **Monorepo Tool:** pnpm workspaces
- **Package Organization:**
  - `apps/web` - React frontend
  - `apps/api` - Express backend + Lambda handlers
  - `packages/shared` - Types, constants, utilities
  - `stacks/` - SST infrastructure definitions

## High Level Architecture Diagram

```
                                   UNIFIED ARCHITECTURE
                           (Local Docker / AWS Dev / AWS Prod)

    +------------------------------------------------------------------+
    |                           CLIENT LAYER                            |
    |                                                                   |
    |   +-------------------+              +-------------------+        |
    |   |   React Web App   |              |   Tablet Browser  |        |
    |   |  TypeScript + MUI |              |  Production Floor |        |
    |   +--------+----------+              +--------+----------+        |
    |            |                                  |                   |
    +------------+----------------------------------+-------------------+
                 |                                  |
                 v                                  v
    +------------------------------------------------------------------+
    |                         CDN / HOSTING                             |
    |                                                                   |
    |   Local: Vite Dev Server      AWS: CloudFront + S3               |
    |                                                                   |
    +------------------------------------------------------------------+
                 |
                 v
    +------------------------------------------------------------------+
    |                         API GATEWAY                               |
    |                                                                   |
    |   Local: Express.js           AWS: API Gateway HTTP v2           |
    |                                                                   |
    |   +------------+    +---------------+    +------------------+    |
    |   | GET /api/* |    | POST/PUT/DEL  |    | WebSocket        |    |
    |   |            |    | (except auth) |    | Connections      |    |
    |   +-----+------+    +-------+-------+    +--------+---------+    |
    |         |                   |                     |              |
    +---------|-------------------|---------------------|---------------+
              |                   |                     |
              v                   v                     v
    +------------------------------------------------------------------+
    |                      COMPUTE LAYER                                |
    |                                                                   |
    |   +--------------+     +-------------+     +-----------------+   |
    |   |    READER    |     | FIFO QUEUE  |     |  WS HANDLERS    |   |
    |   |              |     |             |     |                 |   |
    |   | - Read SQLite|     | - Serialize |     | - $connect      |   |
    |   | - Return JSON|     |   writes    |     | - $disconnect   |   |
    |   |              |     | - 3x retry  |     | - $default      |   |
    |   |              |     |             |     |                 |   |
    |   | Local: Func  |     | Local: Mem  |     | Local: Adapter  |   |
    |   | AWS: Lambda  |     | AWS: SQS    |     | AWS: Lambda     |   |
    |   +--------------+     +------+------+     +-----------------+   |
    |         |                     |                     |            |
    |         |                     v                     |            |
    |         |              +--------------+             |            |
    |         |              |    WRITER    |             |            |
    |         |              |              |             |            |
    |         |              | - Concur = 1 |             |            |
    |         |              | - Write SQL  |             |            |
    |         |              | - Broadcast  +-------------+            |
    |         |              |              |                          |
    |         |              | Local: Func  |                          |
    |         |              | AWS: Lambda  |                          |
    |         |              +--------------+                          |
    |         |                     |                                  |
    +---------+---------------------+----------------------------------+
              |                     |
              v                     v
    +------------------------------------------------------------------+
    |                        STORAGE LAYER                              |
    |                                                                   |
    |   +------------------------+    +---------------------------+    |
    |   |    SQLite Database     |    |    Connections Store      |    |
    |   |                        |    |                           |    |
    |   | Local: ./data/*.sqlite |    | Local: In-memory Map      |    |
    |   | AWS: S3 + versioning   |    | AWS: DynamoDB + TTL       |    |
    |   +------------------------+    +---------------------------+    |
    |                                                                   |
    +------------------------------------------------------------------+
                                    |
                                    v
    +------------------------------------------------------------------+
    |                     AUTHENTICATION LAYER                          |
    |                                                                   |
    |   Local Dev:  MockAuthProvider (any username/password)           |
    |   AWS Dev:    MockAuthProvider (any username/password)           |
    |   AWS Prod:   CognitoAuthProvider (real authentication)          |
    |                                                                   |
    +------------------------------------------------------------------+
```

## CQRS Pattern

The system implements a Command Query Responsibility Segregation (CQRS) pattern to handle SQLite's single-writer constraint:

### Read Flow (Synchronous)
```
Client -> GET /api/* -> Reader Handler -> SQLite (cached) -> 200 OK + data
```

### Write Flow (Asynchronous)
```
Client -> POST/PUT/DELETE -> Queue (enqueue) -> 202 Accepted
                                    |
                                    v
                             Writer Handler (concurrency=1)
                                    |
                                    +-> Write to SQLite
                                    +-> Broadcast via WebSocket
```

### Why CQRS?

1. **SQLite Single-Writer**: SQLite only supports one concurrent writer
2. **Eventual Consistency**: Writes return 202 Accepted, clients update via WebSocket
3. **Serialized Writes**: FIFO queue ensures ordering and prevents conflicts
4. **Scalable Reads**: Multiple readers can access cached SQLite simultaneously

## Architectural Patterns

| Pattern | Implementation | Rationale |
|---------|----------------|-----------|
| **CQRS** | Separate read/write handlers with queue | SQLite single-writer constraint, scalable reads |
| **Event-Driven** | WebSocket broadcasts after writes | Real-time UI updates, multi-user coordination |
| **Adapter Pattern** | Infrastructure adapters (Queue, Storage, WS) | Same code runs in all environments |
| **Repository Pattern** | Prisma + service layer | Abstracts database, enables testing |
| **API-First** | RESTful APIs with OpenAPI | Mobile-ready, third-party integrations |

## Environment Parity

The only code difference between environments is the authentication provider:

| Environment | AUTH_PROVIDER |
|-------------|---------------|
| Local Docker | `mock` |
| AWS Dev | `mock` |
| AWS Prod | `cognito` |

All other differences are infrastructure adapters selected via environment variables:
- `STORAGE_PROVIDER`: `local` | `s3`
- `QUEUE_PROVIDER`: `local` | `sqs`
- `WEBSOCKET_PROVIDER`: `local` | `api-gateway`
- `CONNECTIONS_STORE`: `local` | `dynamodb`
