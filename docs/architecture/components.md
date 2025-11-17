# Components

## Frontend Components

**Production Kanban Board**
- **Responsibility:** Real-time visualization and management of straps moving through production workflows with drag-and-drop functionality
- **Key Interfaces:** WebSocket subscription to kanban.update events, Drag-and-drop handlers for step progression, API calls to /straps/{uid}/advance endpoint, Quick action menus for scrap/flag operations
- **Dependencies:** @dnd-kit for drag-and-drop, Socket.io client for real-time updates, Zustand store for kanban state
- **Technology Stack:** React with TypeScript, @dnd-kit, Material-UI cards, Socket.io-client

**Workflow Builder Canvas**
- **Responsibility:** Visual workflow designer allowing engineers to create and modify production workflows with component consumption rules
- **Key Interfaces:** Workflow CRUD operations via /workflows endpoints, Step library management and drag-and-drop, Validation API calls before saving, Import/export workflow definitions
- **Dependencies:** Component catalog service, Validation engine, @dnd-kit for designer
- **Technology Stack:** React, @dnd-kit, Canvas rendering with SVG connections, Zod for validation

**Component Management Dashboard**
- **Responsibility:** Real-time inventory tracking, manual adjustments, and compatibility matrix management
- **Key Interfaces:** Component inventory queries and updates, Compatibility matrix CRUD operations, Real-time stock level subscriptions, CSV import/export for bulk operations
- **Dependencies:** Inventory service API, WebSocket for live updates
- **Technology Stack:** React, MUI DataGrid, Recharts for sparklines, TanStack Query for caching

**PCB Lifecycle Manager**
- **Responsibility:** Track PCBs through testing, assignment, and quarantine states with serial number management
- **Key Interfaces:** PCB registration during DFU flashing, Status transition API calls, Conflict resolution for PCB reuse, Batch operations for testing results
- **Dependencies:** PCB service API, Serial number generator, Strap assignment service
- **Technology Stack:** React, MUI Kanban view, React Hook Form for batch operations

## Backend Components

**API Gateway Service**
- **Responsibility:** Route requests, handle authentication, rate limiting, and request validation
- **Key Interfaces:** JWT validation middleware, OpenAPI request/response validation, Rate limiting per user/endpoint, CORS and security headers
- **Dependencies:** Express middleware stack, JWT library, Redis for rate limit tracking
- **Technology Stack:** Express, express-rate-limit, express-jwt, swagger-jsdoc

**Workflow Engine**
- **Responsibility:** Execute workflow steps, validate transitions, manage resource consumption calculations
- **Key Interfaces:** Step execution API, Resource consumption triggers, State machine for step transitions, Workflow versioning and migration
- **Dependencies:** Database service, Inventory manager, Event emitter for notifications
- **Technology Stack:** Node.js state machine, Prisma for data access, Bull for async jobs

**Inventory Manager**
- **Responsibility:** Track component stock levels, process consumption, handle adjustments with audit trail
- **Key Interfaces:** Atomic inventory operations, Consumption calculation based on workflow rules, Reorder threshold monitoring, Transaction history API
- **Dependencies:** Database service, Workflow engine for consumption rules, Event bus for notifications
- **Technology Stack:** PostgreSQL transactions, Prisma, Redis for caching current levels

**PCB Registry**
- **Responsibility:** Manage PCB lifecycle, enforce serial uniqueness, track assignment history
- **Key Interfaces:** Serial number generation and validation, PCB state transitions with business rules, Salvage and quarantine operations, History tracking for audit
- **Dependencies:** Database service, Strap manager for assignments
- **Technology Stack:** PostgreSQL with unique constraints, Prisma, State machine pattern

**Real-time Sync Service**
- **Responsibility:** Manage WebSocket connections, broadcast updates, handle room subscriptions
- **Key Interfaces:** Socket.io server with room management, Event subscription/publishing, Connection state management, Message queuing for offline clients
- **Dependencies:** Redis for pub/sub, API services for data validation
- **Technology Stack:** Socket.io, Redis adapter, JWT for socket authentication

**Order Fulfillment Service**
- **Responsibility:** Manage orders, allocate inventory, track fulfillment status
- **Key Interfaces:** Order CRUD operations, Strap allocation logic, Fulfillment workflow management, Shipping integration preparation
- **Dependencies:** Inventory manager, Strap production service
- **Technology Stack:** Express routes, Prisma, Business logic layer

## Shared Components

**Authentication Provider**
- **Responsibility:** Pluggable authentication with JWT for current implementation, ready for SSO
- **Key Interfaces:** Login/logout endpoints, Token generation and refresh, Role-based access control, Session management
- **Dependencies:** User database, Redis for session storage
- **Technology Stack:** Passport.js with strategies, jsonwebtoken, bcrypt

**Data Access Layer**
- **Responsibility:** Abstract database operations with repository pattern
- **Key Interfaces:** Repository interfaces for each entity, Transaction management, Query builders with filters, Migration runner
- **Dependencies:** PostgreSQL database, Prisma ORM
- **Technology Stack:** Prisma with custom repository wrappers, PostgreSQL

## Component Interaction Diagram

```mermaid
graph TB
    subgraph "Frontend Components"
        KB[Kanban Board]
        WB[Workflow Builder]
        CM[Component Manager]
        PM[PCB Manager]
    end

    subgraph "API Layer"
        AG[API Gateway]
        RT[Real-time Sync]
    end

    subgraph "Backend Services"
        WE[Workflow Engine]
        IM[Inventory Manager]
        PR[PCB Registry]
        OF[Order Fulfillment]
    end

    subgraph "Data Layer"
        DAL[Data Access Layer]
        CACHE[Redis Cache]
        DB[(PostgreSQL)]
    end

    subgraph "Shared"
        AUTH[Auth Provider]
    end

    KB <--> AG
    WB <--> AG
    CM <--> AG
    PM <--> AG

    KB <--> RT
    CM <--> RT

    AG --> AUTH
    AG --> WE
    AG --> IM
    AG --> PR
    AG --> OF

    RT <--> CACHE

    WE --> DAL
    IM --> DAL
    PR --> DAL
    OF --> DAL

    DAL --> DB
    IM --> CACHE
    AUTH --> CACHE
```
