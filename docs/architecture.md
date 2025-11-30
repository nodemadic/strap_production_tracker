# Strap Production Tracker Fullstack Architecture Document

## Introduction

This document outlines the complete fullstack architecture for the Strap Production Tracker, including backend systems, frontend implementation, and their integration. It serves as the single source of truth for AI-driven development, ensuring consistency across the entire technology stack.

This unified approach combines what would traditionally be separate backend and frontend architecture documents, streamlining the development process for modern fullstack applications where these concerns are increasingly intertwined.

### Starter Template or Existing Project
N/A - Greenfield project (however, the PRD specifies Docker-first development with specific requirements for containerization)

### Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-10-16 | 1.0 | Initial fullstack architecture based on PRD and front-end spec | Winston (Architect) |
| 2025-11-28 | 2.0 | Updated deployment architecture to cost-optimized EC2/S3 approach per Epic 6 requirements; removed ECS Fargate, RDS, Redis; added PM2, Nginx, local PostgreSQL | Sarah (PO) |
| 2025-11-28 | 3.0 | Migrated to serverless-first architecture: Lambda + API Gateway + Neon.tech + S3/CloudFront; aligns with company standards; zero server maintenance | Winston (Architect) |
| 2025-11-29 | 4.0 | Epic 5 restructure: Added ProductLine entity, StrapSignOutLog model, workflow versioning/copying behavior, engineer sign-out system, strap components API, auto-generated SKU pattern, UID generation using ProductLine code | John (PM Agent) |

## High Level Architecture

### Technical Summary
The Strap Production Tracker employs a serverless-first architecture aligned with company standards, deployed on AWS using Lambda, API Gateway, and Neon.tech serverless PostgreSQL. The frontend utilizes React with TypeScript and Material-UI for a drag-and-drop production management interface, hosted on S3 with CloudFront CDN. The backend runs Node.js with Express wrapped via serverless-http, providing RESTful APIs optimized for mobile readiness. Real-time production updates flow through WebSocket connections (Socket.io via API Gateway WebSocket API). PostgreSQL runs on Neon.tech with connection pooling optimized for serverless environments, handling relational data and JSONB fields for flexible workflow definitions. The entire system operates within Docker containers for development consistency, with Neon's automatic point-in-time recovery for disaster recovery, achieving the PRD goals of scaling from 36 to 100+ units/week while maintaining sub-2% inventory variance through automated component consumption tracking.

### Platform and Infrastructure Choice
- **Platform:** AWS (Amazon Web Services) + Neon.tech
- **Key Services:** Lambda, API Gateway (HTTP API), S3, CloudFront, CloudWatch, SSM Parameter Store
- **Database:** Neon.tech serverless PostgreSQL (external, managed)
- **Deployment Method:** SST (Serverless Stack) with GitHub Actions CI/CD
- **Cost Target:** ~$3-5/month at low usage (scales with traffic)

### Cost Breakdown (Estimated)

| Usage Level | Requests/day | Lambda | API GW | Neon | S3/CF | Total |
|-------------|--------------|--------|--------|------|-------|-------|
| Minimal | 100 | $0.01 | $0.10 | $0 | $0.50 | ~$1/mo |
| Low | 1,000 | $0.10 | $1.00 | $0 | $1.00 | ~$3/mo |
| Medium | 10,000 | $1.00 | $10.00 | $19 | $2.00 | ~$32/mo |
| High | 100,000 | $10.00 | $35.00 | $39 | $5.00 | ~$89/mo |

### Repository Structure
- **Structure:** Monorepo with clear package boundaries
- **Monorepo Tool:** pnpm workspaces (fast, efficient disk space, strict dependency management)
- **Package Organization:** Three main workspaces - apps/web (React frontend), apps/api (Express backend), packages/shared (types, constants, utilities)

### High Level Architecture Diagram

```mermaid
graph TB
    subgraph "Client Layer"
        WEB[React Web App<br/>TypeScript + Material-UI]
        TABLET[Tablet Browser<br/>Production Floor]
    end

    subgraph "AWS Edge"
        CF[CloudFront CDN<br/>SSL + Caching]
        S3_WEB[S3 Bucket<br/>Static Hosting]
    end

    subgraph "AWS Serverless"
        APIGW[API Gateway<br/>HTTP API]
        LAMBDA[Lambda Function<br/>Express + serverless-http]
        SSM[SSM Parameter Store<br/>Secrets]
    end

    subgraph "Neon.tech"
        PG[(Serverless PostgreSQL<br/>Connection Pooling)]
    end

    subgraph "AWS CloudWatch"
        CW[CloudWatch<br/>Logs + Metrics + Alarms]
    end

    subgraph "External Services"
        AUTH[JWT Auth<br/>Lambda Authorizer]
        PCB[PCB Test Scripts<br/>DFU Interface]
    end

    WEB --> CF
    TABLET --> CF
    CF --> S3_WEB
    CF --> APIGW
    APIGW --> AUTH
    APIGW --> LAMBDA
    LAMBDA --> SSM
    LAMBDA --> PG
    LAMBDA --> PCB
    LAMBDA --> CW
```

### Production Infrastructure Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              FRONTEND                                    │
│                                                                          │
│    CloudFront ─── S3 (static hosting) ─── React SPA                     │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                              API LAYER                                   │
│                                                                          │
│    API Gateway (HTTP API) ─── Lambda Functions ─── Prisma               │
│         │                          │                                     │
│         │                          ├── /api/auth/*                      │
│         │                          ├── /api/straps/*                    │
│         │                          ├── /api/orders/*                    │
│         │                          ├── /api/inventory/*                 │
│         │                          └── /api/workflows/*                 │
│         │                                                                │
│    (JWT validation via Lambda Authorizer)                               │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
                                    │
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                            DATA LAYER                                    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                     Neon.tech                                    │    │
│  │               Serverless PostgreSQL                              │    │
│  │         (Connection pooling, Auto-scaling, PITR)                │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Architectural Patterns
- **Monolithic with Modular Boundaries:** Single deployable unit with clear service boundaries for workflows, inventory, and orders - *Rationale:* Simplifies MVP deployment while maintaining future microservice migration paths
- **API-First Design:** All functionality exposed through RESTful APIs with OpenAPI documentation - *Rationale:* Enables future mobile app development and third-party integrations
- **Component-Based UI:** Reusable React components with TypeScript for type safety - *Rationale:* Ensures consistency across complex UI and reduces development time
- **Repository Pattern:** Abstract database access behind repository interfaces - *Rationale:* Enables unit testing and potential future database migrations
- **Event-Driven Updates:** WebSocket connections for real-time kanban board synchronization - *Rationale:* Critical for multi-user production floor coordination
- **Optimistic UI Updates:** Frontend updates immediately with server reconciliation - *Rationale:* Provides responsive feel crucial for drag-and-drop interactions
- **Docker-First Development:** All services containerized for development consistency - *Rationale:* Ensures environment consistency and zero local installation requirements
- **Serverless-First Deployment:** Lambda + API Gateway + managed database - *Rationale:* Zero server maintenance, automatic scaling, pay-per-use pricing, aligns with company standards

## Tech Stack

### Technology Stack Table

| Category | Technology | Version | Purpose | Rationale |
|----------|------------|---------|---------|-----------|
| Frontend Language | TypeScript | 5.3+ | Type-safe frontend development | Prevents runtime errors, improves IDE support, essential for complex drag-and-drop interactions |
| Frontend Framework | React | 18.2+ | UI component framework | Mature ecosystem, excellent drag-and-drop libraries, strong community support |
| UI Component Library | Material-UI (MUI) | 5.15+ | Pre-built UI components | Industrial aesthetic matches requirements, comprehensive component set, excellent data grid |
| State Management | Zustand | 4.4+ | Client state management | Simpler than Redux, TypeScript-first, perfect for kanban board state |
| Backend Language | TypeScript | 5.3+ | Type-safe backend development | Code sharing with frontend, consistent development experience |
| Backend Framework | Express | 4.18+ | HTTP server framework | Mature, simple, extensive middleware ecosystem, team familiarity |
| API Style | REST | OpenAPI 3.0 | API architecture | Simple, well-understood, mobile-friendly with proper design |
| Database | Neon PostgreSQL | 15+ | Primary data store | Serverless PostgreSQL, JSONB for workflows, ACID compliance, auto-scaling, connection pooling |
| File Storage | AWS S3 | - | Static hosting + assets | Frontend hosting via CloudFront, file uploads with presigned URLs |
| Secrets | AWS SSM | - | Secret management | DATABASE_URL, JWT_SECRET stored securely |
| Authentication | JWT (jsonwebtoken) | 9.0+ | Token-based auth | Stateless, mobile-ready, pluggable provider architecture |
| Frontend Testing | Vitest | 1.2+ | Unit/integration testing | Fast, ESM-native, Jest-compatible, works great with React |
| Backend Testing | Jest | 29.7+ | Unit/integration testing | Mature, extensive mocking capabilities, wide adoption |
| E2E Testing | *Planned* | - | End-to-end testing | Playwright planned for future implementation |
| Build Tool | Vite | 5.0+ | Frontend build tool | Lightning fast HMR, ESM-based, excellent DX |
| Bundler | esbuild (via Vite) | 0.19+ | JavaScript bundler | Extremely fast builds, built into Vite |
| Compute | AWS Lambda | Node 20 | Serverless compute | Auto-scaling, pay-per-use, zero maintenance |
| API Gateway | AWS API Gateway | HTTP API | Request routing | Low latency, JWT authorizer, CORS handling |
| CDN | AWS CloudFront | - | Content delivery | Global edge caching, SSL termination, SPA routing |
| IaC | SST | 3.0+ | Infrastructure as Code | TypeScript-native, excellent DX, built on AWS CDK |
| CI/CD | GitHub Actions | - | Continuous integration/deployment | Free for public repos, great AWS integration, preview environments |
| Monitoring | CloudWatch | - | Application monitoring | Lambda metrics, custom alarms, log aggregation |
| Logging | CloudWatch Logs | - | Structured logging | Automatic from Lambda, 30-day retention |
| CSS-in-JS | Emotion | 11.11+ | Styling solution | Integrated with MUI, CSS-in-JS approach |

### Additional Key Libraries

| Category | Technology | Version | Purpose | Rationale |
|----------|------------|---------|---------|-----------|
| Serverless Adapter | serverless-http | 3.2+ | Express to Lambda adapter | Minimal code changes, wraps existing Express app |
| Drag & Drop | @dnd-kit | 6.1+ | Drag-and-drop library | Modern, accessible, touch-friendly, performant |
| WebSocket | Socket.io | 4.6+ | Real-time communication | Reliable fallbacks, room support for production areas |
| ORM/Query Builder | Prisma | 5.10+ | Database toolkit | Type-safe queries, migrations, serverless-optimized |
| API Documentation | Swagger UI Express | 5.0+ | API documentation UI | Interactive API testing, auto-generated from OpenAPI |
| Form Handling | React Hook Form | 7.48+ | Form state management | Performant, minimal re-renders, built-in validation |
| Data Fetching | TanStack Query | 5.17+ | Server state management | Caching, synchronization, optimistic updates |
| Date Handling | date-fns | 2.30+ | Date manipulation | Tree-shakeable, immutable, no moment.js bloat |
| Validation | Zod | 3.22+ | Schema validation | TypeScript-first, works frontend and backend |
| Immutable State | Immer | 10.0+ | Immutable updates | Mutable syntax for immutable state |
| HTTP Client | Axios | 1.6+ | API requests | Interceptors, request/response transformation |
| Charting | Recharts | 2.10+ | Data visualization | React-based charts for metrics |
| Security | Helmet | 7.1+ | HTTP headers | Security headers middleware |
| Rate Limiting | express-rate-limit | 7.1+ | API protection | Request rate limiting |

## Data Models

### User
**Purpose:** Represents system users with role-based access control

**Key Attributes:**
- id: UUID - Unique identifier
- email: string - User email address
- name: string - Display name
- role: UserRole enum - Engineer, OrderManagement, Technician, Admin
- createdAt: DateTime - Account creation timestamp
- lastLoginAt: DateTime - Last authentication timestamp

```typescript
interface User {
  id: string;
  email: string;
  name: string;
  role: 'Engineer' | 'OrderManagement' | 'Technician' | 'Admin';
  createdAt: Date;
  lastLoginAt: Date | null;
}
```

**Relationships:**
- Creates many Workflows
- Creates many Straps
- Performs many InventoryAdjustments
- Creates many Orders

### Component
**Purpose:** Represents all trackable components including enclosures, PCBs, fibers, and materials

**Key Attributes:**
- id: UUID - Unique identifier
- sku: string - Stock keeping unit (unique)
- name: string - Component display name
- category: ComponentCategory - Hierarchical categorization
- unitOfMeasure: string - ea, meters, etc.
- currentStock: number - Real-time inventory level
- reorderThreshold: number - Minimum stock level
- compatibilityRules: JSON - Component compatibility matrix

```typescript
interface Component {
  id: string;
  sku: string;
  name: string;
  category: {
    type: 'Enclosure' | 'PCB' | 'Fiber' | 'Material' | 'Other';
    subCategory?: string;
  };
  unitOfMeasure: string;
  currentStock: number;
  reorderThreshold: number;
  compatibilityRules: Record<string, boolean>;
  isActive: boolean;
}
```

**Relationships:**
- Has many InventoryAdjustments
- Used in many WorkflowSteps
- Assigned to many Straps (through StrapComponents)

### PCB
**Purpose:** Tracks individual PCBs through their lifecycle with unique serial numbers

**Key Attributes:**
- id: UUID - Database identifier
- serialNumber: string - 6-digit unique serial (e.g., "000001")
- status: PCBStatus enum - Current lifecycle state
- firmwareVersion: string - Installed firmware version
- flashedAt: DateTime - DFU flash timestamp
- testStatus: TestStatus - Pass/Fail/Pending
- quarantineReason: string | null - If quarantined, why

```typescript
interface PCB {
  id: string;
  serialNumber: string;
  status: 'Unflashed' | 'Flashed' | 'Available' | 'Assigned' | 'InUse' | 'Failed' | 'Salvaged' | 'Quarantined';
  firmwareVersion: string | null;
  componentId: string;
  flashedAt: Date | null;
  flashedBy: string | null;
  testStatus: 'Pending' | 'Pass' | 'Fail' | null;
  testedAt: Date | null;
  currentStrapId: string | null;
  quarantineReason: string | null;
  history: PCBHistoryEntry[];
}

interface PCBHistoryEntry {
  timestamp: Date;
  action: string;
  strapId?: string;
  userId: string;
  notes?: string;
}
```

**Relationships:**
- Is a Component (special type)
- Has many PCBHistoryEntries
- Assigned to zero or one Strap at a time
- Previously assigned to many Straps (through history)

### Workflow
**Purpose:** Defines production workflows with steps and resource consumption rules

**Key Attributes:**
- id: UUID - Unique identifier
- name: string - Workflow display name
- version: number - Version for change tracking
- productLine: string - Respiration, Blast, Internal
- steps: JSON - Workflow step definitions with rules
- isActive: boolean - Available for new production
- createdBy: string - Engineer who created it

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

**Relationships:**
- Has many WorkflowSteps
- Used by many Straps
- Created by one User
- Has many versions (version history)

### Strap
**Purpose:** Represents a physical strap unit in production or completed

**Key Attributes:**
- uid: string - Unique identifier (e.g., "STR-2024-001")
- workflowId: string - Associated production workflow
- currentStepIndex: number - Current position in workflow
- status: StrapStatus - Production state
- startedAt: DateTime - Production start time
- completedAt: DateTime | null - Production completion time
- components: JSON - Assigned components and quantities

```typescript
interface Strap {
  uid: string;
  workflowId: string;
  workflowVersion: number;
  currentStepIndex: number;
  status: 'Queued' | 'InProgress' | 'Blocked' | 'Testing' | 'Complete' | 'Scrapped';
  priority: 'Normal' | 'High' | 'Urgent';
  components: StrapComponent[];
  pcbId: string | null;
  startedAt: Date;
  completedAt: Date | null;
  scrappedAt: Date | null;
  scrapReason: string | null;
  orderId: string | null;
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

**Relationships:**
- Follows one Workflow
- Has many StrapComponents
- Has zero or one PCB
- Belongs to zero or one Order
- Created by one User
- Has many StepHistoryEntries

### Order
**Purpose:** Tracks customer orders and fulfillment status

**Key Attributes:**
- id: UUID - Unique identifier
- orderNumber: string - Customer-facing order number
- customer: JSON - Customer information
- items: JSON - Order line items with quantities
- status: OrderStatus - Order lifecycle state
- requestedDelivery: Date - Customer requested date
- allocatedStraps: string[] - Assigned strap UIDs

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
  allocatedStraps: string[];
  shippingInfo: ShippingInfo | null;
  createdAt: Date;
  createdBy: string;
  notes: string | null;
}

interface OrderItem {
  productType: string;
  specifications: Record<string, any>;
  quantity: number;
  allocatedQuantity: number;
}

interface ShippingInfo {
  carrier: string;
  trackingNumber: string;
  shippedAt: Date;
  estimatedArrival: Date;
}
```

**Relationships:**
- Has many Straps (through allocation)
- Created by one User
- Has many OrderItems

### InventoryAdjustment
**Purpose:** Tracks all manual inventory adjustments for audit trail

**Key Attributes:**
- id: UUID - Unique identifier
- componentId: string - Affected component
- adjustmentType: string - Increment/Decrement/Recount
- quantity: number - Amount of change
- reason: string - Explanation for adjustment
- performedAt: DateTime - When adjustment was made
- performedBy: string - User who made adjustment

```typescript
interface InventoryAdjustment {
  id: string;
  componentId: string;
  adjustmentType: 'Increment' | 'Decrement' | 'Recount' | 'Consumption';
  previousQuantity: number;
  newQuantity: number;
  quantity: number;
  reason: string;
  relatedStrapId?: string;
  performedAt: Date;
  performedBy: string;
}
```

**Relationships:**
- Belongs to one Component
- Performed by one User
- May relate to one Strap (for automatic consumption)

## API Specification

### REST API Specification

```yaml
openapi: 3.0.0
info:
  title: Strap Production Tracker API
  version: 1.0.0
  description: RESTful API for production tracking, inventory management, and workflow orchestration
servers:
  - url: https://api.straptracker.com/v1
    description: Production server
  - url: http://localhost:3000/api/v1
    description: Local development server

components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT

  schemas:
    Error:
      type: object
      properties:
        error:
          type: object
          properties:
            code:
              type: string
            message:
              type: string
            details:
              type: object
            timestamp:
              type: string
              format: date-time
            requestId:
              type: string

security:
  - bearerAuth: []

paths:
  # Authentication Endpoints
  /auth/login:
    post:
      tags: [Authentication]
      summary: Authenticate user and receive JWT token
      security: []
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                email: { type: string, format: email }
                password: { type: string }
      responses:
        200:
          description: Authentication successful

  # Component Management
  /components:
    get:
      tags: [Components]
      summary: List all components with filtering
      parameters:
        - name: category
          in: query
          schema: { type: string }
        - name: lowStock
          in: query
          schema: { type: boolean }
      responses:
        200:
          description: Component list

    post:
      tags: [Components]
      summary: Create new component
      responses:
        201:
          description: Component created

  /components/{id}/adjust-inventory:
    post:
      tags: [Components]
      summary: Manually adjust component inventory
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: Inventory adjusted

  # PCB Management
  /pcbs:
    get:
      tags: [PCBs]
      summary: List PCBs with filtering
      responses:
        200:
          description: PCB list

    post:
      tags: [PCBs]
      summary: Register new PCB (during DFU flashing)
      responses:
        201:
          description: PCB registered

  /pcbs/next-serial:
    get:
      tags: [PCBs]
      summary: Get next available serial number
      responses:
        200:
          description: Next serial number

  /pcbs/{serialNumber}/status:
    put:
      tags: [PCBs]
      summary: Update PCB status
      parameters:
        - name: serialNumber
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: Status updated

  # Workflow Management
  /workflows:
    get:
      tags: [Workflows]
      summary: List available workflows
      responses:
        200:
          description: Workflow list

    post:
      tags: [Workflows]
      summary: Create new workflow
      responses:
        201:
          description: Workflow created

  /workflows/{id}/validate:
    post:
      tags: [Workflows]
      summary: Validate workflow configuration
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: Validation results

  # Strap Production
  /straps:
    get:
      tags: [Straps]
      summary: List straps (kanban board data)
      responses:
        200:
          description: Strap list

    post:
      tags: [Straps]
      summary: Create new strap (start production)
      responses:
        201:
          description: Strap created

  /straps/search:
    post:
      tags: [Straps]
      summary: Advanced component-based search
      responses:
        200:
          description: Search results

  /straps/{uid}/advance:
    post:
      tags: [Straps]
      summary: Advance strap to next workflow step
      parameters:
        - name: uid
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: Strap advanced

  /straps/{uid}/assign-pcb:
    post:
      tags: [Straps]
      summary: Assign PCB to strap at appropriate step
      parameters:
        - name: uid
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: PCB assigned

  /straps/{uid}/scrap:
    post:
      tags: [Straps]
      summary: Scrap a strap
      parameters:
        - name: uid
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: Strap scrapped

  # Order Management
  /orders:
    get:
      tags: [Orders]
      summary: List orders
      responses:
        200:
          description: Order list

    post:
      tags: [Orders]
      summary: Create new order
      responses:
        201:
          description: Order created

  /orders/{id}/allocate:
    post:
      tags: [Orders]
      summary: Allocate straps to order
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: Straps allocated

  # Real-time WebSocket Events
  /ws:
    get:
      tags: [WebSocket]
      summary: WebSocket connection for real-time updates
      description: |
        WebSocket connection provides real-time updates for production events.

        ## Connection Events
        - join-workflow: Join a workflow room to receive updates
        - leave-workflow: Leave a workflow room
        - joined-workflow: Confirmation of room join
        - left-workflow: Confirmation of room leave
        - error: Error notification

        ## Strap Movement & Updates
        - strap.moved: Strap moved between workflow steps
        - strap.updated: Strap properties updated (status, priority, etc.)
        - strap.created: New strap created
        - strap.scrapped: Strap scrapped/removed from production
        - strap.unscrapped: Strap restored from scrapped status
        - strap.batch.created: Multiple straps created in batch
        - strap.bulk-scrapped: Multiple straps scrapped in bulk

        ## PCB Operations
        - strap.pcb_assigned: PCB assigned to strap

        ## Step Execution Events
        - strap.step.completed: Production step completed
        - strap.step.skipped: Production step skipped
        - strap.step.undone: Production step undone/rolled back
        - strap.blocked: Strap blocked due to issue
        - strap.unblocked: Strap unblocked and ready to proceed

        ## Completion Events
        - strap.completed: Strap production completed successfully
        - strap.quarantined: Strap quarantined due to quality issues
        - strap.status.changed: Direct status change event
      responses:
        101:
          description: WebSocket connection established
```

## Components

### Frontend Components

**Production Kanban Board**
- **Responsibility:** Real-time visualization and management of straps moving through production workflows with drag-and-drop functionality
- **Key Interfaces:** WebSocket subscription to strap.moved, strap.updated, and other strap events, Drag-and-drop handlers for step progression, API calls to /straps/{uid}/advance endpoint, Quick action menus for scrap/flag operations
- **Dependencies:** @dnd-kit for drag-and-drop, Socket.io client for real-time updates, Zustand store for kanban state
- **Technology Stack:** React with TypeScript, @dnd-kit, Material-UI cards, Socket.io-client

**Workflow Builder Canvas**
- **Responsibility:** Visual workflow designer allowing engineers to create and modify production workflows with component consumption rules
- **Key Interfaces:** Workflow CRUD operations via /workflows endpoints, Step library management and drag-and-drop, Validation API calls before saving, Import/export workflow definitions
- **Dependencies:** Component catalog service, Validation engine, @dnd-kit for designer
- **Technology Stack:** React, @dnd-kit, Canvas rendering with SVG connections, Zod for validation

**Component Management Dashboard**
- **Responsibility:** Real-time inventory tracking, manual adjustments, and compatibility matrix management
- **Key Interfaces:** Component inventory queries and updates, Compatibility matrix CRUD operations, Real-time stock level subscriptions (via component consumption reflected in strap events), CSV import/export for bulk operations
- **Dependencies:** Inventory service API, WebSocket for live updates (strap events trigger inventory recalculation)
- **Technology Stack:** React, MUI DataGrid, Recharts for sparklines, TanStack Query for caching

**PCB Lifecycle Manager**
- **Responsibility:** Track PCBs through testing, assignment, and quarantine states with serial number management
- **Key Interfaces:** PCB registration during DFU flashing, Status transition API calls, Conflict resolution for PCB reuse, Batch operations for testing results
- **Dependencies:** PCB service API, Serial number generator, Strap assignment service
- **Technology Stack:** React, MUI Kanban view, React Hook Form for batch operations

### Backend Components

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

### Shared Components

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

### Component Interaction Diagram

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

## External APIs

### PCB DFU (Device Firmware Update) Interface
- **Purpose:** Interface with the DFU flashing tool/script for PCB serial number assignment and firmware loading
- **Documentation:** To be provided by hardware team (internal tool)
- **Base URL(s):** Local process communication (not HTTP)
- **Authentication:** None (local process)
- **Rate Limits:** Sequential operation (one PCB at a time)

**Key Endpoints Used:**
- `CLI COMMAND` - Triggers DFU flash process with serial number parameter

**Integration Notes:** This is likely a command-line tool or local script that the backend will execute via child process. Need to coordinate with hardware team for exact interface specification.

*Note: The system is designed to be largely self-contained for the MVP. Future integrations may include company SSO system, shipping carrier APIs, ERP system for order import, and email service for notifications.*

## Core Workflows

### Workflow 1: Strap Production with PCB Assignment

```mermaid
sequenceDiagram
    participant T as Technician
    participant UI as Kanban UI
    participant WS as WebSocket
    participant API as API Gateway
    participant WE as Workflow Engine
    participant IM as Inventory Mgr
    participant PR as PCB Registry
    participant DB as Database

    T->>UI: Drag strap to "PCB Assembly" step
    UI->>API: POST /straps/{uid}/advance
    API->>WE: Process step transition
    WE->>WE: Validate step requirements
    WE->>API: Return PCB assignment required
    API->>UI: Response: Need PCB

    UI->>T: Show PCB selection modal
    T->>UI: Select PCB serial
    UI->>API: POST /straps/{uid}/assign-pcb
    API->>PR: Check PCB availability
    PR->>DB: Query PCB status

    alt PCB Previously Used
        PR->>API: Return conflict
        API->>UI: Show conflict resolution
        UI->>T: Prompt: Mark old strap as scrap?
        T->>UI: Confirm scrap
        UI->>API: POST /straps/{old}/scrap
        API->>DB: Update old strap status
    end

    PR->>DB: Update PCB status to "Assigned"
    PR->>DB: Record assignment history
    API->>WE: Complete step transition
    WE->>IM: Consume step components
    IM->>DB: Decrement inventory
    WE->>DB: Update strap status

    API->>WS: Emit kanban.update
    WS-->>UI: Broadcast to all clients
    UI->>T: Show success, update board
```

### Workflow 2: Real-time Kanban Synchronization

```mermaid
sequenceDiagram
    participant U1 as User 1
    participant U2 as User 2
    participant UI1 as UI Client 1
    participant UI2 as UI Client 2
    participant WS as WebSocket Server
    participant Redis as Redis PubSub

    UI1->>WS: Connect & Join room "workflow-123"
    UI2->>WS: Connect & Join room "workflow-123"

    U1->>UI1: Drag strap to next column
    UI1->>UI1: Optimistic UI update
    UI1->>WS: Emit strap.move event

    WS->>Redis: Publish to workflow-123 channel
    Redis-->>WS: Broadcast to subscribers

    WS-->>UI2: Send strap.move event
    UI2->>UI2: Update kanban display

    Note over UI1: API call in background
    UI1->>WS: Emit strap.confirmed
    WS->>Redis: Publish confirmation
    Redis-->>WS: Broadcast
    WS-->>UI2: Send confirmation
```

### Workflow 3: Inventory Auto-Consumption

```mermaid
sequenceDiagram
    participant WE as Workflow Engine
    participant IM as Inventory Mgr
    participant DB as Database
    participant WS as WebSocket
    participant UI as Component Dashboard

    WE->>WE: Step completed trigger
    WE->>DB: Get step consumption rules
    DB-->>WE: Return component list & quantities

    loop For each component
        WE->>IM: Request consumption
        IM->>DB: BEGIN TRANSACTION
        IM->>DB: Check current stock
        alt Sufficient Stock
            IM->>DB: UPDATE inventory
            IM->>DB: INSERT adjustment record
            IM->>DB: COMMIT
            IM-->>WE: Success
        else Insufficient Stock
            IM->>DB: ROLLBACK
            IM-->>WE: Error: Insufficient stock
            WE->>WE: Block strap progression
        end
    end

    IM->>WS: Emit inventory.update
    WS-->>UI: Update stock displays

    alt Stock Below Threshold
        IM->>WS: Emit inventory.low_stock alert
        WS-->>UI: Show warning badge
    end
```

### Workflow 4: Order Allocation and Fulfillment

```mermaid
sequenceDiagram
    participant OM as Order Mgmt
    participant UI as Order UI
    participant API as API Gateway
    participant OF as Order Service
    participant IM as Inventory Mgr
    participant DB as Database

    OM->>UI: Create new order
    UI->>API: POST /orders
    API->>OF: Create order
    OF->>DB: Insert order record

    OM->>UI: Check inventory availability
    UI->>API: GET /straps?status=Complete
    API->>DB: Query available straps
    DB-->>API: Return strap list
    API-->>UI: Show available inventory

    OM->>UI: Select straps for allocation
    UI->>API: POST /orders/{id}/allocate
    API->>OF: Process allocation

    OF->>DB: BEGIN TRANSACTION
    OF->>DB: Update strap.orderId
    OF->>DB: Update order.allocatedStraps
    OF->>IM: Reserve inventory
    IM->>DB: Mark straps as allocated
    OF->>DB: COMMIT

    OF-->>API: Allocation complete
    API-->>UI: Update order status

    OM->>UI: Mark order fulfilled
    UI->>API: PUT /orders/{id}/fulfill
    API->>OF: Process fulfillment
    OF->>DB: Update order status
    OF->>IM: Remove from available inventory
    OF-->>API: Success
```

## Database Schema

```sql
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- User roles enum
CREATE TYPE user_role AS ENUM ('Engineer', 'OrderManagement', 'Technician', 'Admin');

-- Component category types
CREATE TYPE component_category AS ENUM ('Enclosure', 'PCB', 'Fiber', 'Material', 'Other');

-- PCB status enum
CREATE TYPE pcb_status AS ENUM ('Unflashed', 'Flashed', 'Available', 'Assigned', 'InUse', 'Failed', 'Salvaged', 'Quarantined');

-- PCB test status
CREATE TYPE test_status AS ENUM ('Pending', 'Pass', 'Fail');

-- Strap status
CREATE TYPE strap_status AS ENUM ('Queued', 'InProgress', 'Blocked', 'Testing', 'Complete', 'Scrapped');

-- Strap priority
CREATE TYPE strap_priority AS ENUM ('Normal', 'High', 'Urgent');

-- Order status
CREATE TYPE order_status AS ENUM ('Draft', 'Confirmed', 'Allocated', 'InProduction', 'Fulfilled', 'Shipped', 'Cancelled');

-- Adjustment types
CREATE TYPE adjustment_type AS ENUM ('Increment', 'Decrement', 'Recount', 'Consumption');

-- Users table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role user_role NOT NULL DEFAULT 'Technician',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    last_login_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role) WHERE is_active = true;

-- Components table
CREATE TABLE components (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sku VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    category component_category NOT NULL,
    sub_category VARCHAR(100),
    unit_of_measure VARCHAR(50) NOT NULL DEFAULT 'ea',
    current_stock DECIMAL(10,2) NOT NULL DEFAULT 0,
    reorder_threshold DECIMAL(10,2) NOT NULL DEFAULT 0,
    compatibility_rules JSONB DEFAULT '{}',
    metadata JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_components_sku ON components(sku);
CREATE INDEX idx_components_category ON components(category) WHERE is_active = true;
CREATE INDEX idx_components_low_stock ON components(current_stock, reorder_threshold)
    WHERE is_active = true AND current_stock <= reorder_threshold;

-- PCBs table (special component type with lifecycle)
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

CREATE INDEX idx_pcbs_serial ON pcbs(serial_number);
CREATE INDEX idx_pcbs_status ON pcbs(status);
CREATE INDEX idx_pcbs_available ON pcbs(status)
    WHERE status IN ('Available', 'Salvaged');
CREATE INDEX idx_pcbs_strap ON pcbs(current_strap_id)
    WHERE current_strap_id IS NOT NULL;

-- Workflows table
CREATE TABLE workflows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    product_line VARCHAR(100) NOT NULL,
    description TEXT,
    steps JSONB NOT NULL,
    is_active BOOLEAN DEFAULT true,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(name, version)
);

CREATE INDEX idx_workflows_active ON workflows(product_line) WHERE is_active = true;
CREATE INDEX idx_workflows_default ON workflows(product_line) WHERE is_default = true;

-- Straps table
CREATE TABLE straps (
    uid VARCHAR(50) PRIMARY KEY,
    workflow_id UUID NOT NULL REFERENCES workflows(id),
    workflow_version INTEGER NOT NULL,
    workflow_snapshot JSONB NOT NULL,
    current_step_index INTEGER NOT NULL DEFAULT 0,
    status strap_status NOT NULL DEFAULT 'Queued',
    priority strap_priority NOT NULL DEFAULT 'Normal',
    components JSONB NOT NULL DEFAULT '[]',
    pcb_id UUID REFERENCES pcbs(id),
    order_id UUID,
    production_notes TEXT,
    step_history JSONB DEFAULT '[]',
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
CREATE INDEX idx_straps_order ON straps(order_id) WHERE order_id IS NOT NULL;
CREATE INDEX idx_straps_pcb ON straps(pcb_id) WHERE pcb_id IS NOT NULL;
CREATE INDEX idx_straps_priority ON straps(priority, started_at)
    WHERE status IN ('Queued', 'InProgress');

-- Orders table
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

CREATE INDEX idx_orders_number ON orders(order_number);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_delivery ON orders(requested_delivery);

-- Inventory adjustments table (audit trail)
CREATE TABLE inventory_adjustments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    component_id UUID NOT NULL REFERENCES components(id),
    adjustment_type adjustment_type NOT NULL,
    previous_quantity DECIMAL(10,2) NOT NULL,
    new_quantity DECIMAL(10,2) NOT NULL,
    quantity_change DECIMAL(10,2) NOT NULL,
    reason TEXT NOT NULL,
    related_strap_id VARCHAR(50) REFERENCES straps(uid),
    performed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    performed_by UUID REFERENCES users(id)
);

CREATE INDEX idx_adjustments_component ON inventory_adjustments(component_id);
CREATE INDEX idx_adjustments_date ON inventory_adjustments(performed_at);
CREATE INDEX idx_adjustments_strap ON inventory_adjustments(related_strap_id)
    WHERE related_strap_id IS NOT NULL;

-- Component compatibility matrix (normalized for queries)
CREATE TABLE component_compatibility (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    component_a_id UUID NOT NULL REFERENCES components(id),
    component_b_id UUID NOT NULL REFERENCES components(id),
    is_compatible BOOLEAN NOT NULL DEFAULT false,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    UNIQUE(component_a_id, component_b_id)
);

CREATE INDEX idx_compatibility_lookup ON component_compatibility(component_a_id, component_b_id);

-- Audit log table (for critical operations)
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    entity_type VARCHAR(50) NOT NULL,
    entity_id VARCHAR(100) NOT NULL,
    action VARCHAR(50) NOT NULL,
    changes JSONB,
    user_id UUID REFERENCES users(id),
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_user ON audit_logs(user_id);
CREATE INDEX idx_audit_date ON audit_logs(created_at);

-- Helper functions and triggers
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at triggers to all tables
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_components_updated_at BEFORE UPDATE ON components
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_pcbs_updated_at BEFORE UPDATE ON pcbs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_workflows_updated_at BEFORE UPDATE ON workflows
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_straps_updated_at BEFORE UPDATE ON straps
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Function to get next PCB serial number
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

-- Views for common queries
CREATE VIEW low_stock_components AS
SELECT
    c.*,
    (c.current_stock - c.reorder_threshold) as stock_variance
FROM components c
WHERE c.is_active = true
    AND c.current_stock <= c.reorder_threshold
ORDER BY stock_variance ASC;

CREATE VIEW available_pcbs AS
SELECT
    p.*,
    c.name as component_name,
    c.sku as component_sku
FROM pcbs p
JOIN components c ON p.component_id = c.id
WHERE p.status IN ('Available', 'Salvaged')
    AND p.test_status = 'Pass'
ORDER BY p.serial_number;

CREATE VIEW active_production AS
SELECT
    s.*,
    w.name as workflow_name,
    w.product_line,
    u.name as assigned_to_name,
    o.order_number
FROM straps s
JOIN workflows w ON s.workflow_id = w.id
LEFT JOIN users u ON s.assigned_to = u.id
LEFT JOIN orders o ON s.order_id = o.id
WHERE s.status IN ('Queued', 'InProgress', 'Blocked', 'Testing')
ORDER BY s.priority DESC, s.started_at ASC;
```

## Frontend Architecture

### Component Architecture

#### Component Organization
```text
src/
├── components/
│   ├── common/
│   │   ├── DataGrid/
│   │   ├── DragDropWrapper/
│   │   ├── StatusIndicator/
│   │   └── QuickActionPanel/
│   ├── kanban/
│   │   ├── KanbanBoard/
│   │   ├── KanbanCard/
│   │   ├── KanbanColumn/
│   │   └── StrapDetails/
│   ├── workflow/
│   │   ├── WorkflowCanvas/
│   │   ├── StepBlock/
│   │   ├── StepLibrary/
│   │   └── ConnectionLine/
│   ├── inventory/
│   │   ├── ComponentCard/
│   │   ├── StockAdjustment/
│   │   └── CompatibilityMatrix/
│   └── pcb/
│       ├── PCBKanban/
│       ├── SerialAssignment/
│       └── PCBHistory/
├── hooks/
│   ├── useWebSocket.ts
│   ├── useOptimisticUpdate.ts
│   ├── useDragDrop.ts
│   └── useKeyboardNav.ts
├── services/
│   ├── api/
│   └── websocket/
└── stores/
    ├── kanbanStore.ts
    ├── workflowStore.ts
    └── inventoryStore.ts
```

#### Component Template
```typescript
// Example: KanbanCard.tsx
import { FC, memo, useCallback } from 'react';
import { Card, CardContent, Chip, Typography } from '@mui/material';
import { useDraggable } from '@dnd-kit/core';
import { useStrapStore } from '@/stores/strapStore';
import { Strap } from '@/types';

interface KanbanCardProps {
  strap: Strap;
  onQuickAction: (action: string, strapId: string) => void;
}

export const KanbanCard: FC<KanbanCardProps> = memo(({ strap, onQuickAction }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: strap.uid,
    data: { type: 'strap', strap }
  });

  const updateStrap = useStrapStore(state => state.updateStrap);

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
    opacity: isDragging ? 0.5 : 1,
  } : undefined;

  const handleDoubleClick = useCallback(() => {
    // Open inline details panel
  }, [strap.uid]);

  return (
    <Card
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onDoubleClick={handleDoubleClick}
      className="kanban-card"
      data-testid={`strap-card-${strap.uid}`}
    >
      <CardContent>
        <Typography variant="h6">{strap.uid}</Typography>
        <Chip
          label={strap.priority}
          color={strap.priority === 'Urgent' ? 'error' : 'default'}
          size="small"
        />
        {strap.pcbId && (
          <Typography variant="caption">
            PCB: {strap.pcbSerialNumber}
          </Typography>
        )}
        <div className="elapsed-time">
          {formatElapsedTime(strap.currentStepStartedAt)}
        </div>
      </CardContent>
    </Card>
  );
});
```

### State Management Architecture

#### State Structure
```typescript
// stores/kanbanStore.ts
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

interface KanbanState {
  straps: Map<string, Strap>;
  columns: Map<number, string[]>; // stepIndex -> strapIds
  activeWorkflow: string | null;
  filters: {
    productLine?: string;
    priority?: string;
    assignee?: string;
  };

  // Actions
  loadStraps: (workflowId: string) => Promise<void>;
  moveStrap: (strapId: string, toStep: number) => void;
  updateStrapOptimistic: (strapId: string, updates: Partial<Strap>) => void;
  reconcileFromServer: (strapId: string, serverData: Strap) => void;
  applyRealtimeUpdate: (update: StrapUpdate) => void;
}

export const useKanbanStore = create<KanbanState>()(
  subscribeWithSelector(
    immer((set, get) => ({
      straps: new Map(),
      columns: new Map(),
      activeWorkflow: null,
      filters: {},

      loadStraps: async (workflowId) => {
        const straps = await strapService.getByWorkflow(workflowId);
        set(state => {
          state.straps.clear();
          state.columns.clear();

          straps.forEach(strap => {
            state.straps.set(strap.uid, strap);
            const column = state.columns.get(strap.currentStepIndex) || [];
            column.push(strap.uid);
            state.columns.set(strap.currentStepIndex, column);
          });

          state.activeWorkflow = workflowId;
        });
      },

      moveStrap: (strapId, toStep) => {
        set(state => {
          const strap = state.straps.get(strapId);
          if (!strap) return;

          // Optimistic update
          const fromColumn = state.columns.get(strap.currentStepIndex) || [];
          const toColumn = state.columns.get(toStep) || [];

          state.columns.set(
            strap.currentStepIndex,
            fromColumn.filter(id => id !== strapId)
          );
          toColumn.push(strapId);
          state.columns.set(toStep, toColumn);

          strap.currentStepIndex = toStep;
        });

        // API call in background
        strapService.advanceStep(strapId, toStep)
          .catch(() => {
            // Rollback on failure
            get().reconcileFromServer(strapId, /* original data */);
          });
      },

      // Additional methods...
    }))
  )
);
```

#### State Management Patterns
- Optimistic updates for drag-drop operations
- Server reconciliation for consistency
- Subscription-based WebSocket updates
- Immer for immutable updates with mutable syntax
- Map-based storage for O(1) lookups

### Routing Architecture

#### Route Organization
```text
src/
├── routes/
│   ├── index.tsx
│   ├── guards/
│   │   └── AuthGuard.tsx
│   └── layouts/
│       ├── MainLayout.tsx
│       └── ProductionLayout.tsx
├── pages/
│   ├── Dashboard/
│   ├── Production/
│   │   ├── Kanban/
│   │   └── Workflows/
│   ├── Inventory/
│   │   ├── Components/
│   │   └── PCBs/
│   └── Orders/
```

#### Protected Route Pattern
```typescript
// routes/guards/AuthGuard.tsx
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

interface AuthGuardProps {
  requiredRole?: UserRole[];
  fallbackPath?: string;
}

export const AuthGuard: FC<AuthGuardProps> = ({
  requiredRole,
  fallbackPath = '/login'
}) => {
  const { user, isAuthenticated } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to={fallbackPath} replace />;
  }

  if (requiredRole && !requiredRole.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <Outlet />;
};
```

### Frontend Services Layer

#### API Client Setup
```typescript
// services/api/client.ts
import axios from 'axios';
import { useAuthStore } from '@/stores/authStore';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for auth
apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Token expired, try refresh or logout
      const refreshed = await useAuthStore.getState().refreshToken();
      if (refreshed) {
        return apiClient(error.config); // Retry original request
      }
    }

    // Show error notification
    showErrorNotification(error.response?.data?.error?.message);
    return Promise.reject(error);
  }
);
```

#### Service Example
```typescript
// services/api/strapService.ts
import { apiClient } from './client';
import { Strap, StrapCreate, PCBAssignment } from '@/types';

class StrapService {
  async getByWorkflow(workflowId: string): Promise<Strap[]> {
    const { data } = await apiClient.get('/straps', {
      params: { workflowId, includeHistory: false }
    });
    return data.data;
  }

  async create(payload: StrapCreate): Promise<Strap> {
    const { data } = await apiClient.post('/straps', payload);
    return data;
  }

  async advanceStep(uid: string, notes?: string): Promise<Strap> {
    const { data } = await apiClient.post(`/straps/${uid}/advance`, { notes });
    return data;
  }

  async assignPCB(uid: string, assignment: PCBAssignment): Promise<Strap> {
    const { data } = await apiClient.post(`/straps/${uid}/assign-pcb`, assignment);
    return data;
  }

  async scrap(uid: string, reason: string, salvagePCB: boolean): Promise<void> {
    await apiClient.post(`/straps/${uid}/scrap`, { reason, salvagePCB });
  }
}

export const strapService = new StrapService();
```

## Backend Architecture

### Service Architecture

#### Controller/Route Organization
```text
src/
├── controllers/
│   ├── auth.controller.ts
│   ├── component.controller.ts
│   ├── pcb.controller.ts
│   ├── workflow.controller.ts
│   ├── strap.controller.ts
│   └── order.controller.ts
├── services/
│   ├── auth.service.ts
│   ├── inventory.service.ts
│   ├── workflow.service.ts
│   ├── pcb.service.ts
│   └── order.service.ts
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

#### Controller Template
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

### Database Architecture

#### Data Access Layer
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

### Authentication and Authorization

#### Auth Flow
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

#### Middleware/Guards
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

## Unified Project Structure

```plaintext
strap-production-tracker/
├── .github/
│   └── workflows/
│       ├── ci.yaml
│       └── deploy.yaml
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── pages/
│   │   │   ├── hooks/
│   │   │   ├── services/
│   │   │   ├── stores/
│   │   │   ├── styles/
│   │   │   └── utils/
│   │   ├── public/
│   │   ├── tests/
│   │   ├── .env.example
│   │   ├── index.html
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── vite.config.ts
│   └── api/
│       ├── src/
│       │   ├── controllers/
│       │   ├── services/
│       │   ├── repositories/
│       │   ├── middleware/
│       │   ├── routes/
│       │   ├── schemas/
│       │   ├── utils/
│       │   ├── websocket/
│       │   ├── jobs/
│       │   ├── prisma/
│       │   └── app.ts
│       ├── tests/
│       ├── .env.example
│       ├── package.json
│       ├── tsconfig.json
│       └── Dockerfile
├── packages/
│   ├── shared/
│   │   ├── src/
│   │   │   ├── types/
│   │   │   ├── constants/
│   │   │   └── utils/
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── ui/
│   │   ├── src/
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── config/
│       ├── eslint/
│       ├── typescript/
│       └── jest/
├── infrastructure/
│   ├── lib/
│   │   ├── ecs-stack.ts
│   │   ├── rds-stack.ts
│   │   ├── vpc-stack.ts
│   │   └── cdn-stack.ts
│   ├── bin/
│   ├── cdk.json
│   └── package.json
├── scripts/
│   ├── setup-dev.sh
│   ├── create-migration.sh
│   ├── seed-db.sh
│   └── deploy.sh
├── docker/
│   ├── dev/
│   │   └── docker-compose.yml
│   └── prod/
│       ├── api.Dockerfile
│       └── web.Dockerfile
├── docs/
│   ├── prd.md
│   ├── front-end-spec.md
│   ├── architecture.md
│   ├── api/
│   └── deployment/
├── e2e/
│   ├── tests/
│   ├── playwright.config.ts
│   └── package.json
├── .env.example
├── package.json
├── tsconfig.json
├── .gitignore
├── .dockerignore
└── README.md
```

## Development Workflow

### Local Development Setup

#### Prerequisites
```bash
# Required software
node --version  # v20.x or higher
pnpm --version  # v8.x or higher (install: npm install -g pnpm)
docker --version # v24.x or higher
docker-compose --version # v2.x or higher
```

#### Initial Setup (Docker-First)

The project uses a **Docker-first development workflow**. All services run in containers.

```bash
# Clone repository
git clone https://github.com/company/strap-production-tracker.git
cd strap-production-tracker

# Install dependencies (pnpm required)
pnpm install

# Start all Docker services (auto-runs migrations)
npm run dev

# Seed database (after services are healthy)
docker exec -w /app/apps/api strap-tracker-api npm run db:seed
```

#### Development Commands
```bash
# Start all services (Docker)
npm run dev

# Start with fresh build
npm run dev:build

# Stop all services
npm run dev:down

# Stop and remove volumes (full cleanup)
npm run dev:clean
```

#### Viewing Logs
```bash
npm run logs         # All services
npm run api:logs     # API logs only
npm run web:logs     # Web logs only
npm run db:logs      # Database logs only
```

#### Running Tests (Docker)
```bash
npm run test:api           # Run API tests in container
npm run test:web           # Run Web tests in container
npm run test:all           # Run all tests
npm run test:regression    # Run regression test suite
```

#### Database Commands (Inside Docker)
```bash
docker exec -w /app/apps/api strap-tracker-api npm run migrate:dev      # Run migrations
docker exec -w /app/apps/api strap-tracker-api npm run prisma:generate  # Generate Prisma client
docker exec -w /app/apps/api strap-tracker-api npm run prisma:studio    # Browse database
docker exec -w /app/apps/api strap-tracker-api npm run migrate:reset    # Reset database
docker exec -w /app/apps/api strap-tracker-api npm run db:seed          # Seed database
```

#### Code Quality
```bash
npm run lint -w apps/api    # Lint API code
npm run lint -w apps/web    # Lint Web code
```

### Environment Configuration

#### Required Environment Variables

```bash
# Frontend (.env.local)
VITE_API_URL=http://localhost:3000/api/v1
VITE_WS_URL=ws://localhost:3000
VITE_ENV=development
VITE_ENABLE_DEBUG=true

# Backend (.env)
NODE_ENV=development
PORT=3000

# Database
DATABASE_URL=postgresql://postgres:password@localhost:5432/strap_tracker
DATABASE_POOL_SIZE=10

# Redis
REDIS_URL=redis://localhost:6379

# Authentication
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d
AUTH_PROVIDER=local

# AWS (for production)
AWS_REGION=us-west-2
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
AWS_S3_BUCKET=

# Monitoring
LOG_LEVEL=debug
ENABLE_METRICS=true

# Shared
API_RATE_LIMIT=100
CORS_ORIGIN=http://localhost:5173
```

## Deployment Architecture

### Cost-Optimized Production Strategy

The production deployment uses a single EC2 instance with local PostgreSQL, targeting ~$11/month operational cost while maintaining acceptable reliability for small-scale production use.

| Component | Specification | Est. Cost/Month |
|-----------|---------------|-----------------|
| EC2 | t3.micro (2 vCPU, 1 GB RAM) | $8.50 |
| EBS | 20 GB gp3 | $1.60 |
| S3 | ~5 GB with lifecycle | $0.15 |
| Data Transfer | Minimal | ~$0.50 |
| **Total** | | **~$11** |

### Deployment Strategy

**Application Deployment:**
- **Platform:** AWS EC2 t3.micro (Amazon Linux 2023)
- **Process Manager:** PM2 for Node.js with auto-restart
- **Reverse Proxy:** Nginx with SSL termination via Let's Encrypt
- **Database:** PostgreSQL 15 running locally on EC2
- **Static Files:** Served directly by Nginx from `/opt/strap-tracker/apps/web/dist`

**Backup Strategy:**
- **Frequency:** Hourly pg_dump to S3
- **RPO (Recovery Point Objective):** 1 hour
- **RTO (Recovery Time Objective):** 30 minutes
- **Retention:** 7 days hot, transition to Glacier, delete at 30 days

### Infrastructure Components

```
EC2 Instance (t3.micro)
├── /opt/strap-tracker/          # Application root
│   ├── apps/api/dist/           # API build output
│   ├── apps/web/dist/           # Frontend static files
│   └── ecosystem.config.js      # PM2 configuration
├── /var/lib/postgresql/         # PostgreSQL data (EBS)
├── /usr/local/bin/
│   ├── backup-db.sh             # Hourly backup script
│   └── restore-db.sh            # Restore script
└── /etc/nginx/conf.d/
    └── strap-tracker.conf       # Nginx configuration
```

### CloudWatch Alarms

| Alarm | Threshold | Action |
|-------|-----------|--------|
| CPU High | > 80% for 5 min | SNS notification |
| Disk High | > 80% | SNS notification |
| Memory High | > 85% | SNS notification |
| Status Check Failed | Any failure | SNS notification |
| Backup Stale | No backup in 2 hours | SNS notification |

### Security Configuration

**Security Group Rules:**
| Port | Protocol | Source | Purpose |
|------|----------|--------|---------|
| 22 | TCP | Admin IPs only | SSH access |
| 80 | TCP | 0.0.0.0/0 | HTTP (redirects to HTTPS) |
| 443 | TCP | 0.0.0.0/0 | HTTPS |
| 5432 | TCP | localhost | PostgreSQL (local only) |

**Security Hardening:**
- SSH key-only authentication
- Root SSH login disabled
- fail2ban for SSH protection
- Automatic security updates enabled
- Let's Encrypt SSL with auto-renewal

### CI/CD Pipeline
```yaml
# .github/workflows/deploy.yaml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm run test

      - name: Type check
        run: npm run typecheck

  deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'
          cache: 'npm'

      - name: Build application
        run: |
          npm ci
          npm run build -w packages/shared
          npm run build -w apps/api
          npm run build -w apps/web

      - name: Deploy to EC2
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.EC2_HOST }}
          username: ec2-user
          key: ${{ secrets.EC2_SSH_KEY }}
          script: |
            cd /opt/strap-tracker
            git pull origin main
            npm ci --production
            npm run build
            pm2 reload ecosystem.config.js
```

### Environments

| Environment | URL | Purpose |
|------------|-----|---------|
| Development | http://localhost:5173 (web) / :3001 (api) | Local Docker development |
| Production | https://your-domain.com | Live environment on EC2 |

### Disaster Recovery

**Scenario: Complete EC2 Failure**
1. Launch new EC2 instance (~5 min)
2. Run setup script (~10 min)
3. Deploy application (~5 min)
4. Restore database from S3 (~5 min)
5. Update DNS/Elastic IP (~5 min)
**Total RTO: ~30 minutes**

### Future Scaling Path

If t3.micro becomes insufficient:
1. **Vertical scaling:** Upgrade to t3.small ($17/month) or t3.medium
2. **Database scaling:** Migrate to RDS if local PostgreSQL becomes bottleneck
3. **Horizontal scaling:** Migrate to ECS Fargate with load balancer for high availability

## Security and Performance

### Security Requirements

**Frontend Security:**
- CSP Headers: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' wss: https://api.straptracker.com`
- XSS Prevention: React's automatic escaping, DOMPurify for user-generated content, input validation with Zod schemas
- Secure Storage: JWT in memory with refresh token in httpOnly cookie, no sensitive data in localStorage

**Backend Security:**
- Input Validation: Zod schemas on all endpoints, SQL injection prevention via Prisma parameterized queries
- Rate Limiting: 100 req/min per user, 20 req/min for auth endpoints, WebSocket connection limits
- CORS Policy: Strict origin validation, credentials support for production domains only

**Authentication Security:**
- Token Storage: Access token in memory (15 min expiry), refresh token in httpOnly cookie (7 days)
- Session Management: Redis session store with sliding expiration, device fingerprinting for anomaly detection
- Password Policy: Minimum 8 characters, complexity requirements, bcrypt with 12 salt rounds

### Performance Optimization

**Frontend Performance:**
- Bundle Size Target: < 250KB initial JS, < 100KB initial CSS
- Loading Strategy: Code splitting by route, lazy loading for modals/heavy components, progressive image loading
- Caching Strategy: Cache-first for static assets (1 year), stale-while-revalidate for API responses, optimistic UI updates

**Backend Performance:**
- Response Time Target: p50 < 100ms, p95 < 500ms, p99 < 1s
- Database Optimization: Connection pooling (10 connections), prepared statements, strategic indexes, query result caching
- Caching Strategy: Redis for session data, 5-minute cache for inventory levels, invalidation on updates

## Testing Strategy

### Testing Pyramid
```text
        E2E Tests (10%)
        /              \
    Integration Tests (30%)
    /                      \
Frontend Unit (30%)  Backend Unit (30%)
```

### Test Organization

**Frontend Tests:**
```text
apps/web/tests/
├── unit/
│   ├── components/
│   ├── hooks/
│   └── stores/
├── integration/
└── setup.ts
```

**Backend Tests:**
```text
apps/api/tests/
├── unit/
│   ├── services/
│   └── utils/
├── integration/
│   ├── api/
│   └── database/
└── fixtures/
```

**E2E Tests:**
```text
e2e/tests/
├── production-flow.spec.ts
├── inventory-management.spec.ts
├── pcb-lifecycle.spec.ts
└── order-fulfillment.spec.ts
```

## Coding Standards

### Critical Fullstack Rules
- **Type Sharing:** Always define types in packages/shared and import from there
- **API Calls:** Never make direct HTTP calls - use the service layer
- **Environment Variables:** Access only through config objects, never process.env directly
- **Error Handling:** All API routes must use the standard error handler
- **State Updates:** Never mutate state directly - use proper state management patterns
- **Database Transactions:** Complex operations must use transactions
- **Component Imports:** Use path aliases (@/) instead of relative imports
- **WebSocket Events:** All events must be typed in shared package
- **Validation:** Use Zod schemas for all user input
- **Async Operations:** Always handle loading and error states

### Naming Conventions

| Element | Frontend | Backend | Example |
|---------|----------|---------|---------|
| Components | PascalCase | - | `UserProfile.tsx` |
| Hooks | camelCase with 'use' | - | `useAuth.ts` |
| API Routes | - | kebab-case | `/api/user-profile` |
| Database Tables | - | snake_case | `user_profiles` |

## Error Handling Strategy

### Error Response Format
```typescript
interface ApiError {
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
    timestamp: string;
    requestId: string;
  };
}
```

## Monitoring and Observability

### Monitoring Stack
- **Frontend Monitoring:** CloudWatch RUM (Real User Monitoring)
- **Backend Monitoring:** CloudWatch Logs, CloudWatch Metrics, X-Ray for tracing
- **Error Tracking:** CloudWatch Logs Insights for error aggregation
- **Performance Monitoring:** CloudWatch Dashboard with custom metrics

### Key Metrics

**Frontend Metrics:**
- Core Web Vitals (LCP, FID, CLS)
- JavaScript error rate
- API response times
- User interaction events
- WebSocket connection stability

**Backend Metrics:**
- Request rate by endpoint
- Error rate (4xx, 5xx)
- Response time (p50, p95, p99)
- Database query performance
- WebSocket concurrent connections
- Component inventory levels
- Production throughput (straps/hour)

## WebSocket Events Reference

This section provides comprehensive documentation of all WebSocket events used in the system, based on the actual implementation.

### Connection Management Events

#### Client-to-Server Events

**join-workflow**
- **When Emitted:** When a client wants to subscribe to updates for a specific workflow
- **Payload:**
  ```typescript
  workflowId: string
  ```
- **Response:** `joined-workflow` event
- **Error Handling:** Emits `error` event if workflow not found or invalid ID

**leave-workflow**
- **When Emitted:** When a client wants to unsubscribe from a workflow
- **Payload:**
  ```typescript
  workflowId: string
  ```
- **Response:** `left-workflow` event

#### Server-to-Client Events

**joined-workflow**
- **When Emitted:** Confirmation after successfully joining a workflow room
- **Payload:**
  ```typescript
  { workflowId: string }
  ```

**left-workflow**
- **When Emitted:** Confirmation after leaving a workflow room
- **Payload:**
  ```typescript
  { workflowId: string }
  ```

**error**
- **When Emitted:** When any error occurs during WebSocket operations
- **Payload:**
  ```typescript
  { message: string }
  ```

### Strap Movement & Update Events

**strap.moved**
- **When Emitted:** When a strap is moved between workflow steps
- **Emitted By:** `/straps/:uid/advance` endpoint
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.moved',
    strapUid: string,
    fromStep: number,
    toStep: number,
    movedBy: string, // User ID
    timestamp: Date
  }
  ```
- **Client Handler:** `useKanbanWebSocket.ts` - Updates kanban board position

**strap.updated**
- **When Emitted:** When strap properties are updated (status, priority, notes, etc.)
- **Emitted By:** Various strap update endpoints
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.updated',
    strapUid: string,
    updates: Partial<Strap>,
    updatedBy: string,
    timestamp: Date
  }
  ```
- **Client Handler:** `useKanbanWebSocket.ts` - Updates strap properties in store

**strap.created**
- **When Emitted:** When a new strap is created
- **Emitted By:** `POST /straps` endpoint
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.created',
    strap: Strap, // Full strap object
    createdBy?: string,
    timestamp?: Date
  }
  ```

**strap.batch.created**
- **When Emitted:** When multiple straps are created in batch
- **Emitted By:** `POST /straps/batch` endpoint
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.batch.created',
    workflowId: string,
    count: number,
    uids: string[]
  }
  ```

**strap.scrapped**
- **When Emitted:** When a strap is scrapped/removed from production
- **Emitted By:** `POST /straps/:uid/scrap` endpoint
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.scrapped',
    data: {
      uid: string,
      scrapReason: string,
      scrappedAt: Date,
      salvagePCB: boolean,
      salvageComponents: string[],
      salvageResults: string[],
      performedBy: string
    }
  }
  ```

**strap.bulk-scrapped**
- **When Emitted:** When multiple straps are scrapped in bulk
- **Emitted By:** `POST /straps/batch/scrap` endpoint
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.bulk-scrapped',
    data: {
      results: Array<{
        uid: string,
        success: boolean,
        scrapReason: string,
        salvagePCB: boolean
      }>,
      totalCount: number,
      successCount: number,
      failureCount: number,
      performedBy: string
    }
  }
  ```

**strap.unscrapped**
- **When Emitted:** When a strap is restored from scrapped status
- **Emitted By:** `POST /straps/:uid/unscrap` endpoint
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.unscrapped',
    data: {
      uid: string,
      restoredStatus: string,
      restoredStepIndex: number,
      performedBy: string
    }
  }
  ```

### PCB Assignment Events

**strap.pcb_assigned**
- **When Emitted:** When a PCB is assigned to a strap
- **Emitted By:** `POST /straps/:uid/assign-pcb` and `POST /straps/batch/assign-pcbs` endpoints
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.pcb_assigned',
    strapUid: string,
    pcbSerialNumber: string,
    workflowId: string,
    pcb: PCB, // Full PCB object for UI update
    userId: string
  }
  ```
- **Client Handler:** `useKanbanWebSocket.ts` - Updates strap PCB data via `updateStrapPCB`

### Production Step Execution Events

**strap.step.completed**
- **When Emitted:** When a production step is completed
- **Emitted By:** `POST /straps/:uid/complete-step` endpoint
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.step.completed',
    strapUid: string,
    stepIndex: number,
    duration: number, // milliseconds
    notes?: string,
    completedBy: string,
    timestamp: Date
  }
  ```
- **Client Handler:** `useKanbanWebSocket.ts` - Updates step history and shows success notification

**strap.step.skipped**
- **When Emitted:** When a production step is skipped (Engineer/Admin only)
- **Emitted By:** `POST /straps/:uid/skip-step` endpoint
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.step.skipped',
    strapUid: string,
    stepIndex: number,
    reason: string,
    skippedBy: string,
    timestamp: Date
  }
  ```
- **Client Handler:** `useKanbanWebSocket.ts` - Updates step history and shows info notification

**strap.step.undone**
- **When Emitted:** When a step is undone/rolled back
- **Emitted By:** `POST /straps/:uid/undo-step` endpoint
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.step.undone',
    strapUid: string,
    fromStepIndex: number,
    toStepIndex: number,
    reason: string,
    undoneBy: string,
    timestamp: Date
  }
  ```
- **Client Handler:** `useKanbanWebSocket.ts` - Updates step position and shows warning notification

**strap.blocked**
- **When Emitted:** When a strap is blocked due to an issue
- **Emitted By:** `POST /straps/:uid/block` endpoint
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.blocked',
    strapUid: string,
    reason: string,
    blockedBy: string,
    timestamp: Date
  }
  ```
- **Client Handler:** `useKanbanWebSocket.ts` - Updates status to Blocked and shows warning notification

**strap.unblocked**
- **When Emitted:** When a strap is unblocked and ready to proceed
- **Emitted By:** `POST /straps/:uid/unblock` endpoint
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.unblocked',
    strapUid: string,
    notes: string,
    unblockedBy: string,
    timestamp: Date
  }
  ```
- **Client Handler:** `useKanbanWebSocket.ts` - Updates status to InProgress and shows success notification

### Completion Events

**strap.completed**
- **When Emitted:** When strap production is completed successfully
- **Emitted By:** `POST /straps/:uid/complete` endpoint
- **Subscribers:** All clients in the workflow room (uses `workflow-${workflowId}` room format)
- **Payload:**
  ```typescript
  {
    type: 'strap.completed',
    strapUid: string,
    workflowId: string,
    completedBy: string,
    completionMetrics: CompletionMetrics,
    isAvailableForOrders: boolean,
    timestamp: Date
  }
  ```
- **Client Handler:** `useKanbanWebSocket.ts` - Moves to complete status, shows metrics summary

**strap.quarantined**
- **When Emitted:** When a strap is quarantined due to quality issues
- **Emitted By:** `POST /straps/:uid/quarantine` endpoint
- **Subscribers:** All clients in the workflow room (uses `workflow-${workflowId}` room format)
- **Payload:**
  ```typescript
  {
    type: 'strap.quarantined',
    strapUid: string,
    workflowId: string,
    reason: string,
    issueDescription: string,
    quarantinedBy: string,
    timestamp: Date
  }
  ```
- **Client Handler:** `useKanbanWebSocket.ts` - Updates status to quarantined and shows warning

**strap.status.changed**
- **When Emitted:** When strap status is directly changed (manual override)
- **Emitted By:** `POST /straps/:uid/change-status` endpoint
- **Subscribers:** All clients in the workflow room
- **Payload:**
  ```typescript
  {
    type: 'strap.status.changed',
    strapUid: string,
    previousStatus: string,
    newStatus: string,
    reason: string,
    changedBy: string,
    timestamp: Date
  }
  ```
- **Client Handler:** `useKanbanWebSocket.ts` - Updates status and handles filter visibility

### Room Naming Conventions

- **Workflow Rooms:** `workflow:${workflowId}` - Standard format for most events
- **Legacy Format:** `workflow-${workflowId}` - Used by completion events (strap.completed, strap.quarantined)

**Note:** There is a room naming inconsistency in the codebase. Most events use `workflow:${workflowId}` format, but completion events use `workflow-${workflowId}` format. This should be standardized in future refactoring.

### WebSocket Connection Architecture

**Server Implementation:**
- File: `/apps/api/src/websocket/server.ts`
- Authentication: JWT-based via `authenticateSocket` middleware
- Rate Limiting: 100 events/minute per connection, 5 max connections per user
- Room Management: Workflow-based rooms for targeted broadcasting

**Client Implementation:**
- File: `/apps/web/src/hooks/useKanbanWebSocket.ts`
- Auto-reconnection: Handled by Socket.IO client
- Event Handlers: Integrated with Zustand store for state updates
- Notifications: Material-UI Snackbar for user feedback

**Broadcast Functions:**
- Location: `/apps/api/src/websocket/handlers.ts` and `/apps/api/src/services/helpers/strap-websocket.helper.ts`
- Pattern: Events broadcasted to workflow rooms after successful database operations
- Error Handling: Events only emitted after successful transaction commit

## Checklist Results Report

### Architecture Completeness Assessment

✅ **Requirements Coverage:** 100% - All PRD requirements addressed
✅ **Technical Stack:** Fully defined with specific versions
✅ **Data Models:** Complete with relationships and TypeScript interfaces
✅ **API Specification:** OpenAPI 3.0 spec with all endpoints
✅ **Security:** Comprehensive security measures defined
✅ **Performance:** Clear targets and optimization strategies
✅ **Testing:** Complete testing strategy with examples
✅ **Deployment:** Full CI/CD pipeline and infrastructure defined
✅ **Monitoring:** CloudWatch integration with key metrics
✅ **Development Experience:** Docker-first with hot reload

### Key Strengths
1. **Comprehensive coverage** of all system aspects from frontend to infrastructure
2. **Clear separation of concerns** with modular architecture
3. **Production-ready** security and performance considerations
4. **Developer-friendly** with TypeScript throughout and Docker development
5. **Scalable design** supporting growth from 36 to 100+ units/week

### Implementation Ready
This architecture document provides sufficient detail for immediate implementation start. All critical decisions have been made and documented, with clear rationale for each choice.

---

*Document generated with AI assistance for the Strap Production Tracker project*
*Version 1.0 - 2025-10-16*