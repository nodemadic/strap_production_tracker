# Strap Production Tracker Product Requirements Document (PRD)

## Goals and Background Context

### Goals
- Enable 100% inventory accuracy through automatic component consumption tracking during production workflow execution
- Reduce order-to-delivery time by 40% through real-time production visibility and automated workflow management
- Support scaling from 36 to 100+ units/week with consistent production tracking and traceability
- Eliminate PCB misuse incidents through lifecycle management and quarantine enforcement
- Provide drag-and-drop workflow orchestration allowing engineers to modify production processes without code changes
- Transform from "vibes-based" manual tracking to systematic inventory management with < 2% discrepancy
- Enable single-engineer prototype creation while maintaining production readiness
- Establish complete audit trail with timestamp logging for every production action

### Background Context

The Strap Production Tracker addresses critical challenges in fiber optic sensor chest strap manufacturing where manual tracking of complex multi-component assemblies creates inventory discrepancies and inefficient resource allocation. Currently, engineers track component usage informally while simultaneously developing product variations, with order intake through Excel and production tracking relying on team memory. This system provides a unified platform combining workflow orchestration, inventory management, and order tracking specifically designed for the dual nature of rapid prototyping and early production environments. By implementing drag-and-drop workflow builders with automatic resource consumption, sophisticated PCB lifecycle management, and real-time kanban boards, the system enables the transition from current prototype volumes (36 units/week) to commercial scale while maintaining the flexibility needed for ongoing product development.

### Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-10-16 | 1.0 | Initial PRD creation from Project Brief | John (PM Agent) |
| 2025-11-29 | 1.1 | Epic 5 restructure: removed 5.4 (Inline Editing) and 5.5 (Order Fulfillment); added 5.4 (Product Line Management), 5.5 (Workflow Versioning), 5.6 (Kanban Enhancements), 5.7 (Engineer Sign-Out); added FR21-FR28 for new features; updated FR17-19 for component names and auto-generated SKUs | John (PM Agent) |
| 2025-12-07 | 1.2 | Epic 6 rewrite: Updated to reflect SQLite on S3 with CQRS pattern (replacing Neon.tech PostgreSQL); Added Story 6.5 (Serverless Infrastructure) and Story 6.6 (Full Environment Parity); Removed references to ECS Fargate, RDS, Redis; Updated tech stack for serverless architecture | Winston (Architect Agent) |
| 2025-12-07 | 1.2.1 | PM Review: Updated Technical Assumptions section for SQLite/CQRS/SST Ion architecture; Fixed Epic 6 story numbering (6.3-6.8); Added implementation status markers to completed stories; Clean cut from PostgreSQL confirmed (no backward compatibility) | John (PM Agent) |

## Requirements

### Functional Requirements

- FR1: The system shall provide a drag-and-drop workflow builder allowing engineers to create and modify production workflows with automatic resource consumption upon step completion
- FR2: The system shall track component inventory in real-time with automatic decrements when workflow steps complete and support manual adjustments for untracked usage
- FR3: The system shall assign unique 6-digit serial numbers to PCBs during DFU flashing, auto-suggesting the next sequential number while allowing manual override
- FR4: The system shall track PCB lifecycle states including: unassigned, assigned to strap, in-use, failed, salvaged, and quarantined
- FR5: The system shall prevent PCB assignment to straps until the appropriate production stage is reached, maintaining PCB pool availability
- FR6: The system shall prompt users about PCB salvaging when scrapping a strap, automatically updating PCB status to "salvaged" and strap status to "scrapped"
- FR7: The system shall detect PCB reuse conflicts and prompt inline resolution without page navigation (mark previous strap as scrap seamlessly)
- FR8: The system shall enforce component compatibility rules (especially enclosure-PCB combinations) preventing incompatible assemblies during workflow execution
- FR9: The system shall provide a visual kanban board showing all straps in production with drag-and-drop progression through workflow steps
- FR10: The system shall support three user roles (Engineer, Order Management, Technician) with appropriate access controls and permissions
- FR11: The system shall enable order entry with inventory allocation and status tracking from placement through fulfillment
- FR12: The system shall log every action with timestamps creating a complete audit trail for PCB history and strap lifecycle
- FR13: The system shall provide API endpoints for all core operations enabling future integrations
- FR14: The system shall allow engineers to define and modify component compatibility matrices with default-to-incompatible safety settings
- FR15: The system shall maintain complete PCB history including all previous strap assignments, test results, and salvage events
- FR16: The system shall support single-page workflows with inline prompts and actions to minimize navigation requirements
- FR17: The system shall provide advanced search functionality allowing filtering of straps by any combination of component names (e.g., enclosure type, cladding material, PCB model)
- FR18: The system shall display search results showing both completed and in-production items matching the filter criteria with component names (not SKUs)
- FR19: The system shall generate component SKUs automatically using the pattern {CATEGORY}-{sequential number} (e.g., ENC-00001, PCB-00002)
- FR20: The system shall provide search access to both technicians (read-only) and engineers (read and modify) based on role permissions
- FR21: The system shall support product line management allowing engineers to create, modify, and archive product lines with assigned workflows
- FR22: The system shall generate strap UIDs using the product line code, year, and sequential number (e.g., RESP-2024-0001, BLAST-2024-0015)
- FR23: The system shall support workflow versioning where updates to published workflows create new versions while preserving original versions for in-progress straps
- FR24: The system shall allow copying an existing workflow as a template to create new workflows with modifications
- FR25: The system shall display a component details popup when clicking on a strap card in the kanban board, showing consumed and pre-allocated components
- FR26: The system shall enable engineers to sign out finished straps for testing purposes, temporarily excluding them from order allocation
- FR27: The system shall track engineer sign-out/sign-in history for finished straps, including borrower, reason, and timestamps
- FR28: The system shall allow engineers to sign straps back in after testing, returning them to available inventory for order allocation

### Non-Functional Requirements

- NFR1: The system shall maintain 99.5% uptime during working hours (8am-6pm PST)
- NFR2: API responses shall complete within 500ms for 95% of requests
- NFR3: The drag-and-drop interface shall respond to user actions within 100ms
- NFR4: The system shall support 50+ concurrent users without performance degradation
- NFR5: Page load times shall be less than 3 seconds on modern browsers
- NFR6: The system shall handle 1000+ active production records and 10000+ PCB serial numbers
- NFR7: Inventory accuracy variance shall remain below 2% monthly
- NFR8: AWS infrastructure costs shall remain under $100/month for initial deployment
- NFR9: The system shall use HTTPS only and encrypt data at rest and in transit
- NFR10: The workflow builder shall allow engineers to create new workflows in under 30 minutes
- NFR11: Component addition to the system shall take less than 5 minutes
- NFR12: Inline conflict resolution prompts shall appear within 200ms of detection
- NFR13: The system shall maintain PCB serial number uniqueness across all operations
- NFR14: Search queries shall return results within 1 second for up to 10,000 strap records
- NFR15: The system shall support complex multi-component filter combinations without performance degradation

## User Interface Design Goals

### Overall UX Vision
A clean, industrial-focused interface optimized for efficiency and clarity during production operations. The design emphasizes visual workflow management through drag-and-drop interactions, real-time status updates, and minimal navigation requirements. The interface should feel familiar to engineers accustomed to technical tools while remaining accessible to future technicians with varying technical backgrounds.

### Key Interaction Paradigms
- **Drag-and-Drop First:** Primary interactions for workflow building, kanban board management, and production step progression
- **Inline Everything:** Editing, conflict resolution, and data entry happen in-place without page navigation
- **Visual Status Communication:** Color coding, progress bars, and badges for immediate status recognition
- **Smart Defaults with Override:** Auto-suggest next values (PCB serials, components) while allowing manual changes
- **Single-Page Workflows:** Complete complex operations without leaving the current context

### Core Screens and Views
- **Production Kanban Board:** Main dashboard showing all straps in production with drag-and-drop progression
- **Workflow Builder:** Visual designer for creating/modifying production workflows with component consumption rules
- **Component Management:** Inventory overview with real-time counts, thresholds, and compatibility matrices
- **PCB Tracking Dashboard:** PCB lifecycle view showing serial numbers, test status, and assignment history
- **Order Management Portal:** Order entry, allocation, and fulfillment tracking interface
- **Search & Filter View:** Advanced component-based search with inline editing capabilities
- **Quick Actions Panel:** Floating panel for common operations (scrap strap, salvage PCB, adjust inventory)

### Accessibility: WCAG AA
The system will meet WCAG AA standards ensuring usability for users with disabilities, including keyboard navigation support, screen reader compatibility, and appropriate color contrast ratios.

### Branding
Clean, professional aesthetic aligned with technical/industrial environments. Minimal branding with focus on functionality. Color palette should use muted tones with strategic use of color for status indicators (green for available, yellow for warning, red for blocked/failed).

### Target Device and Platforms: Web Responsive
Primary target is desktop browsers (1280px+ width) for production floor workstations. Responsive design to support tablets for mobile inventory checks. Mobile phone support is not required for MVP.

## Technical Assumptions

### Repository Structure: Monorepo
Single repository containing frontend, backend, and infrastructure code. This simplifies initial development and deployment while maintaining the option to split services later if needed.

### Service Architecture
**Monolithic application with modular design** - Single deployable unit with clear module boundaries for workflows, inventory, PCB tracking, and orders. This approach balances simplicity for MVP with future microservice migration paths. The API-first design with mobile-optimized endpoints ensures clean separation and future mobile app compatibility.

### Testing Requirements
**Unit + Integration testing focus** - Comprehensive unit tests for business logic (workflow rules, inventory calculations, PCB state management) plus integration tests for critical paths (order-to-fulfillment, PCB lifecycle). E2E testing for major user workflows. Manual testing convenience methods for workflow validation. All tests run within Docker containers.

### Additional Technical Assumptions and Requests

**Development Environment:**
- **Docker-first development** - All dependencies contained in Docker, zero local installations required
- Docker Compose for lightweight orchestration (API and Web containers only)
- SQLite database file mounted as Docker volume for persistence
- Hot-reload support within containers for development efficiency
- **Full environment parity** - Local development mirrors AWS architecture exactly (CQRS pattern, WebSocket adapters)

**Frontend Stack:**
- React with TypeScript for type safety and developer experience
- @dnd-kit for drag-and-drop functionality (kanban board, workflow builder)
- Material-UI (MUI) component library for consistent industrial UI
- TanStack Query for API state management with optimistic updates
- WebSocket connection for real-time kanban updates (native WebSocket locally, API Gateway WebSocket in AWS)
- Vite for fast HMR and ESM-native bundling

**Backend Stack:**
- Node.js with Express and TypeScript for consistency with frontend
- **CQRS pattern** - Separate read/write paths with FIFO queue for write serialization
- **Mobile-optimized RESTful API** with pagination, field filtering, and response compression
- OpenAPI/Swagger documentation for API contracts (supports mobile team collaboration)
- SQLite on S3 for portable serverless database (single-file, zero-config)
- SQS FIFO queue for write serialization with single-writer constraint
- API Gateway WebSocket with DynamoDB for connection management
- Prisma ORM with SQLite provider for type-safe queries

**API Design for Mobile Readiness:**
- Stateless authentication (JWT) compatible with mobile apps
- Granular endpoints avoiding over-fetching (important for mobile data usage)
- Consistent error responses and status codes
- **202 Accepted pattern** for write operations (CQRS eventual consistency)
- Push notification webhook structure (for future mobile alerts)
- Response caching headers for mobile performance
- File upload endpoints supporting chunked uploads (mobile-friendly)

**Infrastructure & Deployment:**
- AWS-native deployment using **SST Ion** (Pulumi-based) for infrastructure as code
- **AWS Lambda** for serverless compute (Reader and Writer functions)
- **API Gateway HTTP v2** for REST endpoints with Lambda integration
- **API Gateway WebSocket** for real-time connections
- **S3** for SQLite database storage with versioning for point-in-time recovery
- **DynamoDB** for WebSocket connection management with TTL
- **SQS FIFO** for write queue with dead-letter queue
- GitHub Actions for CI/CD pipeline
- CloudFront + S3 for frontend static hosting
- CloudWatch for logging, metrics, and alarms

**Development & Security:**
- Environment-based configuration via Docker environment variables
- **MockAuthProvider** for local and AWS dev environments (any credentials accepted)
- **CognitoAuthProvider** for AWS prod environment (real authentication)
- CORS configuration supporting future mobile domains
- Role-based access control (RBAC) middleware
- Prisma migrations for SQLite schema management
- API rate limiting with device-aware limits (mobile vs web)
- HTTPS enforced in production with certificate management

**Docker Configuration:**
- Lightweight Docker Compose (web + api containers only, no database containers)
- SQLite data volume for database persistence across restarts
- Development containers with mounted volumes for code changes
- Database seed scripts for consistent test data
- Docker health checks for all services

## Epic List

**Epic 1: Foundation & Core Infrastructure**
Establish Docker-based development environment, database schema, authentication system, and API framework while delivering a basic health check page to validate the deployment pipeline.

**Epic 2: Component & PCB Management System**
Create the foundation for tracking all physical components including PCB serial number assignment during flashing, inventory management with manual adjustments, and the component compatibility matrix.

**Epic 3: Workflow Engine & Builder**
Implement the drag-and-drop workflow designer allowing engineers to create production workflows with automatic resource consumption rules and step-by-step execution tracking.

**Epic 4: Production Kanban & Execution**
Build the visual production board where straps progress through workflow steps via drag-and-drop, with real-time updates, PCB assignment at appropriate stages, and inline conflict resolution.

**Epic 5: Order Management & Search**
Implement order entry, allocation, fulfillment tracking, and the advanced search/filter system for finding straps by component combinations with inline editing capabilities.

**Epic 6: Serverless Deployment & Operations**
Deploy the application as a serverless CQRS architecture using AWS Lambda, API Gateway, SQLite on S3, and SST Ion, with full environment parity between local development and AWS. The architecture uses a FIFO queue pattern for write serialization, WebSocket via API Gateway for real-time updates, and DynamoDB for connection management.

## Epic 1: Foundation & Core Infrastructure

**Goal:** Establish the complete Docker-based development environment, core database schema, authentication system with role-based access control, and RESTful API framework. This epic delivers a deployable application with user authentication, basic navigation, and a health status dashboard proving the system is operational and ready for feature development.

### Story 1.1: Docker Development Environment Setup

As a developer,
I want a fully containerized development environment,
so that I can develop without local installations and ensure consistency across the team.

**Acceptance Criteria:**
1. Docker Compose configuration successfully orchestrates all services (SQLite, Node backend, React frontend)
2. All services start with a single `docker-compose up` command
3. Hot-reload works for both frontend and backend code changes without container restart
4. Database migrations run automatically on container startup
5. Environment variables properly configured for local development
6. README includes clear setup instructions requiring only Docker Desktop
7. Health check endpoints confirm all services are running

### Story 1.2: Database Schema and Migration System

As a developer,
I want the core database schema with migration management,
so that I can maintain database version control and support all entity relationships.

**Acceptance Criteria:**
1. Schema includes tables for users, roles, components, PCBs, straps, workflows, orders with proper relationships
2. PCB table includes 6-digit serial number field with unique constraint
3. Audit fields (created_at, updated_at, created_by) present on all tables
4. Migration system (TypeORM/Prisma) configured and working within Docker
5. Seed data script creates sample components and workflows for testing
6. Database backup and restore scripts functional within containers

### Story 1.3: Modular Authentication System with RBAC

As a system administrator,
I want a pluggable authentication system with role-based access control,
so that we can use local auth for MVP and easily swap to company SSO later.

**Acceptance Criteria:**
1. Authentication abstracted behind provider interface (AuthProvider) supporting multiple strategies
2. Local JWT provider implemented as default/development authentication method
3. Clear integration points documented for future SSO/external auth (SAML, OAuth2, company system)
4. User roles and permissions stored locally regardless of auth provider
5. Session management decoupled from authentication mechanism
6. Mock company auth provider created with same interface for testing migration
7. Environment variable toggles between auth providers without code changes
8. API middleware uses generic user context, not provider-specific details

### Story 1.4: Core API Framework and Documentation

As a developer,
I want a well-structured REST API with OpenAPI documentation,
so that frontend and future mobile developers can easily integrate.

**Acceptance Criteria:**
1. Express server with TypeScript configured and running in Docker
2. OpenAPI/Swagger documentation auto-generated and accessible at /api-docs
3. Consistent error handling and response format across all endpoints
4. Request validation middleware using JSON schemas
5. CORS configured to support local development
6. API versioning structure in place (v1 prefix)
7. Rate limiting middleware configured but generous for development

### Story 1.5: Basic Frontend Shell and Navigation

As a user,
I want to access the application and navigate between main sections,
so that I can see the system is working and ready for features.

**Acceptance Criteria:**
1. React application with TypeScript loads successfully
2. Login page allows authentication with test credentials
3. Main navigation includes placeholders for all major sections (Kanban, Components, Workflows, Orders)
4. Role-based navigation - menu items show/hide based on user role
5. Health status dashboard displays system status and versions
6. Logout functionality clears session and returns to login
7. Basic responsive layout works on desktop browsers (1280px+)

## Epic 2: Component & PCB Management System

**Goal:** Create the comprehensive component tracking system including PCB serial number management during flashing, real-time inventory with manual adjustments, component compatibility matrix, and the foundation for tracking all physical materials used in production.

### Story 2.1: Component Type Management

As an engineer,
I want to create and manage different component types,
so that I can track all materials used in strap production.

**Acceptance Criteria:**
1. CRUD API endpoints for component types (enclosures, fibers, PCBs, materials)
2. Component creation form captures: name, SKU, description, unit of measure, reorder threshold
3. Component list view with search, filter, and sort capabilities
4. Bulk import functionality for initial component data via CSV
5. Component categories support hierarchical organization (e.g., Enclosures > Version D > D.2)
6. Soft delete preserves historical data while hiding inactive components
7. API validates component data and prevents duplicate SKUs

### Story 2.2: PCB Serial Number Assignment System

As an engineer,
I want to assign serial numbers to PCBs during DFU flashing,
so that each PCB has unique tracking throughout its lifecycle.

**Acceptance Criteria:**
1. PCB flashing interface displays next sequential 6-digit serial number
2. User can accept suggested serial or manually enter different number
3. System validates serial number uniqueness before assignment
4. Serial number format enforced (exactly 6 digits, zero-padded)
5. Bulk serial assignment supported for batch flashing operations
6. PCB creation includes fields for: serial, firmware version, flash date, flashed by
7. API endpoint returns next available serial number instantly

### Story 2.3: Inventory Tracking and Adjustments

As an engineer,
I want to track real-time inventory levels with manual adjustment capability,
so that I can maintain accurate counts even with untracked usage.

**Acceptance Criteria:**
1. Current inventory levels displayed for all component types
2. Manual adjustment interface allows increment/decrement with reason
3. Adjustment history tracked with timestamp, user, amount, and reason
4. Kanban threshold indicators show when reorder needed (visual warnings)
5. Bulk inventory update supported for periodic physical counts
6. Inventory snapshot/checkpoint functionality for month-end reconciliation
7. API provides real-time inventory queries with filtering options

### Story 2.4: Component Compatibility Matrix

As an engineer,
I want to define component compatibility rules,
so that incompatible combinations are prevented during production.

**Acceptance Criteria:**
1. Compatibility matrix UI for defining allowed component combinations
2. Default state is "incompatible" for all new combinations (fail-safe)
3. Bulk compatibility rules for component categories (e.g., all D-series enclosures with certain PCBs)
4. Compatibility check API endpoint validates component sets
5. Visual matrix view shows compatibility at a glance (grid with color coding)
6. Compatibility rules include effective dates for phased changes
7. Export/import compatibility rules for backup and sharing

### Story 2.5: PCB Lifecycle State Management

As an engineer,
I want to track PCB states throughout their lifecycle,
so that I can manage testing, assignment, and salvage operations.

**Acceptance Criteria:**
1. PCB states implemented: unflashed, flashed, tested-pass, tested-fail, assigned, in-use, salvaged, quarantined
2. State transition rules enforced (e.g., can't assign failed PCB)
3. PCB history shows all state changes with timestamps and actors
4. Bulk state updates for batch operations (e.g., marking test results)
5. Warning system for reused PCBs shows previous strap assignment
6. Quarantine reasons tracked and searchable
7. API provides PCB state queries and transition validations

## Epic 3: Workflow Engine & Builder

**Goal:** Implement the drag-and-drop workflow designer that allows engineers to create and modify production workflows with automatic resource consumption rules, step sequencing, and validation logic. This epic delivers the core engine that drives how straps are manufactured.

### Story 3.1: Workflow Data Model and Engine

As a developer,
I want the core workflow execution engine,
so that workflows can process steps and manage state transitions.

**Acceptance Criteria:**
1. Workflow schema supports steps, transitions, resource consumption, and validation rules
2. Step types implemented: manual action, resource consumption, quality gate, PCB assignment
3. Workflow versioning tracks changes without affecting in-progress straps
4. State machine enforces valid step transitions and prevents skipping
5. Resource consumption calculations accurate for partial/complete steps
6. Workflow templates support parameterization (e.g., quantity variables)
7. API provides workflow execution with transaction support for inventory updates

### Story 3.2: Drag-and-Drop Workflow Builder UI

As an engineer,
I want to visually design workflows using drag-and-drop,
so that I can create production processes without coding.

**Acceptance Criteria:**
1. Drag-and-drop interface for adding steps from component palette
2. Visual connections between steps show workflow flow
3. Step configuration panels for resource consumption and parameters
4. Live validation shows errors/warnings during design
5. Workflow testing mode simulates execution without inventory impact
6. Copy/duplicate functionality for similar workflows
7. Auto-save prevents work loss during design

### Story 3.3: Resource Consumption Configuration

As an engineer,
I want to configure automatic resource consumption per workflow step,
so that inventory updates happen automatically during production.

**Acceptance Criteria:**
1. Each step can specify consumed components and quantities
2. Conditional consumption based on workflow parameters or previous steps
3. Consumption preview shows total resources needed before execution
4. Bulk resource allocation check before workflow start
5. Consumption rules support formulas (e.g., length-based material usage)
6. Override capability for actual vs planned consumption
7. Consumption reports show planned vs actual for analysis

### Story 3.4: Workflow Validation and Testing

As an engineer,
I want to validate and test workflows before production use,
so that I can ensure they work correctly without risk.

**Acceptance Criteria:**
1. Validation checks for circular dependencies, missing resources, incompatible components
2. Dry-run mode executes workflow without database commits
3. Test data generation for workflow simulation
4. Step-by-step debugging shows state at each point
5. Performance analysis identifies potential bottlenecks
6. Compatibility validation against component matrix
7. Test results saved for workflow approval audit trail

### Story 3.5: Workflow Library Management

As an engineer,
I want to manage a library of workflows,
so that I can organize and reuse production processes.

**Acceptance Criteria:**
1. Workflow categorization by product line (Respiration, Blast, Internal)
2. Version control with change history and rollback capability
3. Workflow sharing with access controls (draft, published, archived)
4. Search workflows by name, components used, or product type
5. Workflow analytics show usage frequency and success rates
6. Import/export workflows for backup and sharing between environments
7. Workflow documentation with notes and instructions

## Epic 4: Production Kanban & Execution

**Goal:** Build the visual production kanban board where straps progress through workflow steps via drag-and-drop interactions, with real-time updates, PCB assignment at the appropriate stage, inline conflict resolution, and complete production tracking from start to finish.

### Story 4.1: Kanban Board Interface

As a technician,
I want a visual kanban board showing all straps in production,
so that I can see status and progress work via drag-and-drop.

**Acceptance Criteria:**
1. Kanban board displays columns for each workflow step
2. Strap cards show: UID, product type, assigned components, current duration
3. Drag-and-drop moves straps between workflow steps
4. Real-time updates via WebSocket when others make changes
5. Color coding indicates status (normal, blocked, urgent)
6. Filtering by product type, date range, or assigned user
7. Board layout customization saved per user

### Story 4.2: Strap Creation and Initialization

As an engineer,
I want to create new straps with defined workflows,
so that production can begin with proper tracking.

**Acceptance Criteria:**
1. Strap creation form selects workflow and initial parameters
2. Unique strap UID generated automatically
3. Component pre-allocation (except PCBs) based on workflow
4. Batch strap creation for multiple units
5. Creation validates inventory availability
6. Initial status set to first workflow step
7. Creation history tracked with timestamp and creator

### Story 4.3: PCB Assignment at Production Stage

As a technician,
I want to assign PCBs at the correct workflow step,
so that PCBs aren't allocated until needed.

**Acceptance Criteria:**
1. PCB assignment triggered only at designated workflow steps
2. Available PCB list filtered by compatibility with strap components
3. PCB serial number entry with auto-complete
4. Conflict detection if PCB previously used
5. Inline prompt to mark old strap as scrapped without page change
6. Assignment history shows PCB-strap relationships
7. Bulk PCB assignment for batch operations

### Story 4.4: Production Step Execution

As a technician,
I want to execute workflow steps with automatic updates,
so that progress tracking and inventory happen seamlessly.

**Acceptance Criteria:**
1. Step completion triggers automatic resource consumption
2. Step timer tracks duration for analytics
3. Step notes capture issues or observations
4. Blocked status with reason when step can't proceed
5. Skip capability (with authorization) for exceptional cases
6. Step undo/rollback within time window
7. Step completion notifications to relevant users

### Story 4.5: Strap Completion and Inventory Entry

As a technician,
I want to complete strap production and add to finished inventory,
so that straps become available for order fulfillment.

**Acceptance Criteria:**
1. Final workflow step marks strap as complete
2. Quality check confirmation before inventory entry
3. Automatic addition to finished goods inventory
4. Serial number and component list recorded
5. Completion triggers availability for order allocation
6. Completion metrics updated for reporting
7. Option to quarantine if quality issues found

### Story 4.6: Scrap and Salvage Operations

As an engineer,
I want to scrap defective straps and salvage PCBs,
so that PCBs can be reused and inventory stays accurate.

**Acceptance Criteria:**
1. Scrap operation with reason selection
2. Prompt for PCB salvage during scrap operation
3. Salvaged PCB returns to available pool with history
4. Component recovery options for other reusable parts
5. Scrap metrics tracked for quality analysis
6. Bulk scrap operation for multiple units
7. Scrap reversal within time window for errors

## Epic 5: Order Management, Search & Production Enhancements

**Goal:** Implement order entry, allocation, advanced search/filter system for finding straps by component combinations, product line management, workflow versioning, kanban enhancements, and engineer sign-out system for finished inventory. This epic completes the end-to-end production tracking system and enables ongoing operational improvements.

### Story 5.1: Order Entry and Management

As order management staff,
I want to enter and track customer orders,
so that I can manage demand and delivery commitments.

**Acceptance Criteria:**
1. Order entry form captures customer, products, quantities, delivery date
2. Order status workflow: draft, confirmed, allocated, fulfilled, shipped
3. Inventory availability check during order entry
4. Lead time calculation based on current inventory and production
5. Order modification with change history
6. Order cancellation with inventory release
7. Order list with filtering and search capabilities

### Story 5.2: Inventory Allocation to Orders

As order management staff,
I want to allocate finished straps to orders,
so that inventory is reserved for customer delivery.

**Acceptance Criteria:**
1. Allocation interface shows available straps matching order requirements
2. Manual or automatic allocation based on FIFO or priorities
3. Partial allocation for incremental fulfillment
4. Allocation lock prevents double-booking
5. De-allocation capability for order changes
6. Allocation history and audit trail
7. Visual indicators for allocation status

### Story 5.3: Advanced Component Search

As an engineer,
I want to search straps by component combinations,
so that I can find specific builds for analysis or investigation.

**Acceptance Criteria:**
1. Multi-component filter interface (e.g., enclosure type + cladding material)
2. Search covers both completed and in-production straps
3. Results show strap details with component names (not SKUs)
4. Export search results to CSV for analysis
5. Saved search queries for repeated use
6. Search performance under 1 second for 10,000 records
7. Search API endpoint for integration

### Story 5.4: Product Line Management

As an engineer,
I want to create and manage product lines with assigned workflows,
so that I can organize production by product categories with their specific processes.

**Acceptance Criteria:**
1. CRUD operations for product lines (create, read, update, archive)
2. Product line includes: name, code (for UID generation), size option (standard sizes or one-size), description
3. Assign one or more workflows to a product line
4. Product line code used for strap UID generation (e.g., RESP-2024-0001)
5. Standing inventory targets linked to product lines
6. Validation prevents deleting product lines with active workflows or straps
7. Product line list with filtering and search

### Story 5.5: Workflow Versioning and Copying

As an engineer,
I want to update workflows (creating new versions) and copy existing workflows as templates,
so that I can iterate on production processes while preserving historical data.

**Acceptance Criteria:**
1. Updating a published workflow creates a new version (original version preserved)
2. In-progress straps remain on their original workflow version
3. New straps use the latest published workflow version by default
4. Copy workflow functionality creates a new draft from any existing workflow
5. Workflow copy includes all steps, resource consumption rules, and configuration
6. Version history shows all versions of a workflow with change dates
7. Ability to view and compare workflow versions side-by-side

### Story 5.6: Kanban Enhancements

As a technician,
I want improved visual indicators and strap details on the production kanban,
so that I can quickly understand production status and component usage.

**Acceptance Criteria:**
1. Revised color scheme for strap status (normal, blocked, urgent, testing)
2. Color coding configurable or follows consistent design system
3. Click on strap card opens popup/modal showing consumed components
4. Component popup shows component name, quantity consumed, and consumption timestamp
5. Popup distinguishes between consumed vs. pre-allocated components
6. Visual indicator on card when PCB is assigned
7. Keyboard accessibility for popup (Escape to close)

### Story 5.7: Engineer Sign-Out System

As an engineer,
I want to sign out finished straps for testing and sign them back in,
so that I can borrow products temporarily while maintaining accurate inventory availability.

**Acceptance Criteria:**
1. Sign-out action available on completed straps from dashboard/inventory view
2. Sign-out captures: engineer name, reason, expected return date (optional)
3. Signed-out straps are excluded from order allocation
4. Sign-in action returns strap to available inventory
5. Sign-out/sign-in history recorded in strap history log
6. Dashboard shows list of currently signed-out straps with borrower info
7. Filter/search to find signed-out straps by engineer or date range

## Epic 6: Serverless Deployment & Operations

**Goal:** Deploy the Strap Production Tracker as a serverless CQRS architecture with full environment parity across Local Docker, AWS Dev, and AWS Prod. The architecture uses SQLite on S3, SQS FIFO for write serialization, API Gateway WebSocket with DynamoDB for real-time updates, and SST Ion for infrastructure management. Local development mirrors AWS architecture for consistent development experience.

### Story 6.3: CI/CD Pipeline (Implemented)

As a developer,
I want automated deployments on git push,
so that we can deploy confidently without manual steps.

**Acceptance Criteria:**
1. GitHub Actions workflow triggers on push to main/develop
2. Pipeline runs lint, type check, and tests before deploy
3. Dev stage deploys on push to develop branch
4. Prod stage deploys on push to main branch with approval
5. SST deploy command handles all infrastructure
6. Deployment outputs posted to PR comments
7. Rollback capability via git revert and SST redeploy

### Story 6.4: Cognito Authentication Integration (Implemented)

As a developer,
I want AWS Cognito authentication for production,
so that we have secure, managed authentication.

**Acceptance Criteria:**
1. CognitoAuthProvider implemented with JWKS validation
2. MockAuthProvider used for local and AWS dev environments
3. AUTH_PROVIDER environment variable toggles between providers
4. WebSocket connections validate JWT on $connect
5. User provisioning syncs Cognito users to local database
6. Role mapping from Cognito custom:role attribute

### Story 6.5: Serverless Infrastructure Migration (Implemented)

As a developer,
I want the serverless infrastructure ported from the integration branch,
so that we have a production-ready AWS deployment.

**Acceptance Criteria:**
1. SST Ion v3 project configured with Pulumi-based infrastructure
2. S3 bucket for SQLite database with versioning and encryption
3. SQS FIFO queue for write serialization with DLQ
4. Writer Lambda with reserved concurrency = 1 for single-writer constraint
5. Reader Lambda for GET requests with SQLite caching
6. API Gateway HTTP v2 for REST endpoints
7. API Gateway WebSocket for real-time connections
8. DynamoDB table for WebSocket connection management
9. CloudFront + S3 for frontend static hosting
10. CloudWatch dashboard, alarms, and SNS notifications
11. AWS Budgets for cost monitoring ($5 warning, $20 limit)

### Story 6.6: SQLite CQRS Full Environment Parity

As a developer,
I want local development to mirror AWS architecture exactly,
so that I can catch CQRS-related issues before deployment.

**Acceptance Criteria:**
1. Prisma schema migrated from PostgreSQL to SQLite
2. PostgreSQL functions/triggers moved to application layer
3. Materialized views replaced with cached service queries
4. Local in-memory FIFO queue mirrors SQS behavior
5. Local Reader/Writer handlers mirror Lambda behavior
6. CQRS middleware returns 202 Accepted for writes
7. Local WebSocket adapter mirrors API Gateway WebSocket
8. Local connection store mirrors DynamoDB structure
9. Docker Compose updated (removed PostgreSQL, Redis)
10. All tests updated for SQLite and CQRS patterns
11. Frontend WebSocket provider abstraction implemented

See `docs/stories/6.6.sqlite-cqrs-full-parity/story.md` for detailed micro-stories (16 micro-stories, 21 story points).

### Story 6.7: Monitoring and Alerting

As an operations team member,
I want visibility into application health and performance,
so that I can respond to issues before users are impacted.

**Acceptance Criteria:**
1. CloudWatch dashboard shows Lambda invocations, errors, duration
2. CloudWatch alarms configured for error rate > 1%
3. CloudWatch alarms configured for latency P95 > 3 seconds
4. SNS notifications send alerts to ops email
5. Cost alerts configured at $20 and $50 thresholds
6. X-Ray tracing enabled for request debugging (optional)
7. Log retention configured (30 days)

### Story 6.8: Performance Optimization

As a user,
I want the application to respond quickly,
so that my workflow is not interrupted by slow responses.

**Acceptance Criteria:**
1. Cold start time under 2 seconds (target: 1 second)
2. Warm response time under 500ms for 95th percentile
3. Lambda warming schedule prevents cold starts during business hours
4. Bundle size optimized via tree-shaking and external dependencies
5. Prisma client lazy-loaded to improve cold starts
6. CloudFront caching configured for static assets (1 year)
7. API responses include appropriate cache headers

## Checklist Results Report

### Executive Summary
- **Overall PRD Completeness:** 92%
- **MVP Scope Appropriateness:** Just Right
- **Readiness for Architecture Phase:** Ready
- **Critical Gaps:** Limited user research documentation, no explicit data entity relationships diagram, testing strategy could be more detailed

### Category Analysis
All categories passed validation with the following notes:
- **Technical Guidance (PARTIAL):** Missing detailed architectural risk areas
- **Cross-Functional Requirements (PARTIAL):** Data relationships need explicit documentation

### Top Recommendations
1. Create explicit data model diagram showing entity relationships
2. Document PCB test script interface specifications
3. Flag technical complexity areas for architect deep-dive (workflow engine, real-time sync)
4. Add monitoring requirements with key metrics and alerting thresholds

### Final Decision
**READY FOR ARCHITECT**: The PRD is comprehensive, properly structured, and ready for architectural design.

## Next Steps

### UX Expert Prompt
Please review this PRD for the Strap Production Tracker and create comprehensive UX/UI designs with the following focus areas:
1. Drag-and-drop workflow builder with visual step connections and resource consumption configuration
2. Production kanban board with real-time updates and inline PCB assignment
3. Component search interface with multi-filter capabilities and inline editing
4. Single-page workflows that minimize navigation through inline prompts and actions
5. Mobile-responsive design for tablet use on production floor

### Architect Prompt
Please review this PRD for the Strap Production Tracker and create the technical architecture document addressing:
1. Docker-first development environment with hot-reload and zero local installations
2. Monolithic application with modular boundaries for future microservice migration
3. Mobile-ready RESTful API with granular endpoints and response optimization
4. Pluggable authentication system supporting local JWT and future SSO integration
5. SQLite schema design for serverless compatibility with JSON fields for flexible workflow definitions
6. WebSocket implementation for real-time kanban updates (native WebSocket locally, API Gateway WebSocket in AWS)
7. Investigate technical complexity areas: workflow state machine, CQRS pattern for write serialization, and transaction handling for inventory updates