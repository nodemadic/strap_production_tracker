# Dev Notes

## Previous Story Insights
- This is the second story in Epic 1, building on the Docker environment from Story 1.1
- Migrations and seed scripts must work within the Docker containerized environment

## Architecture Overview
This story implements the complete PostgreSQL database schema using Prisma ORM as defined in the architecture. The schema supports the full production tracking system with inventory management, workflow engine, PCB lifecycle tracking, and order fulfillment.

[Source: architecture/database-schema.md, architecture/data-models.md]

## Data Models & Schema Details

**Users Table:**
- UUID primary key with user_role enum (Engineer, OrderManagement, Technician, Admin)
- Stores password_hash, email (unique), name, role, is_active flag
- Audit fields: created_at, updated_at, last_login_at
- Indexed on: email, role (where is_active = true)
[Source: architecture/database-schema.md#L32-42, architecture/data-models.md#User]

**Components Table:**
- UUID primary key with unique SKU
- category (component_category enum: Enclosure, PCB, Fiber, Material, Other)
- current_stock and reorder_threshold for inventory tracking
- compatibility_rules as JSONB for component compatibility matrix
- Indexed on: sku, category (where is_active), current_stock/reorder_threshold for low stock alerts
[Source: architecture/database-schema.md#L48-68, architecture/data-models.md#Component]

**PCBs Table (Critical):**
- UUID primary key
- **serial_number**: CHAR(6) UNIQUE with CHECK constraint (regex: `^[0-9]{6}$`)
- Foreign key to components table (component_id)
- status (pcb_status enum: Unflashed, Flashed, Available, Assigned, InUse, Failed, Salvaged, Quarantined)
- test_status (test_status enum: Pending, Pass, Fail)
- history as JSONB array for PCB lifecycle events
- Indexed on: serial_number, status, current_strap_id
- Helper function: `get_next_pcb_serial()` returns next sequential 6-digit number
[Source: architecture/database-schema.md#L71-95, architecture/data-models.md#PCB]

**Workflows Table:**
- UUID primary key with version number
- UNIQUE constraint on (name, version) for versioning
- steps stored as JSONB containing WorkflowStep array
- is_active and is_default flags for workflow selection
- Indexed on: product_line (where is_active), product_line (where is_default)
[Source: architecture/database-schema.md#L98-114, architecture/data-models.md#Workflow]

**Straps Table:**
- VARCHAR(50) primary key (uid format: "STR-2024-001")
- workflow_snapshot as JSONB (denormalized workflow at creation time)
- components as JSONB array for strap component assignments
- step_history as JSONB array for tracking step completion
- status (strap_status enum), priority (strap_priority enum)
- Indexed on: status, workflow_id, order_id, pcb_id, priority+started_at
[Source: architecture/database-schema.md#L117-144, architecture/data-models.md#Strap]

**Orders Table:**
- UUID primary key with unique order_number
- customer and items stored as JSONB
- allocated_straps as TEXT[] array
- status (order_status enum)
- Indexed on: order_number, status, requested_delivery
[Source: architecture/database-schema.md#L147-165, architecture/data-models.md#Order]

**InventoryAdjustments Table:**
- UUID primary key for audit trail
- Tracks all inventory changes with adjustment_type enum
- Links to component_id and optional related_strap_id
- Records performed_by user and performed_at timestamp
- Indexed on: component_id, performed_at, related_strap_id
[Source: architecture/database-schema.md#L168-184, architecture/data-models.md#InventoryAdjustment]

**ComponentCompatibility Table:**
- Normalized table for component compatibility queries
- UNIQUE constraint on (component_a_id, component_b_id)
[Source: architecture/database-schema.md#L187-198]

**AuditLogs Table:**
- Generic audit log for critical operations
- Stores entity_type, entity_id, action, changes (JSONB), user context
- Indexed on: entity_type+entity_id, user_id, created_at
[Source: architecture/database-schema.md#L201-215]

## Database Views
Three materialized views for performance (refreshed manually as needed):
- `low_stock_components`: Components where current_stock <= reorder_threshold
- `available_pcbs`: PCBs with status 'Available' or 'Salvaged' and test_status 'Pass'
- `active_production`: Straps in active states joined with workflow, user, order data

**Materialized View Implementation:**
Use PostgreSQL materialized views for query performance. Refresh strategy: manual refresh via migration script or admin function (automatic refresh mechanisms to be implemented in future stories if needed).
[Source: architecture/database-schema.md#L267-299]

## Prisma Configuration
- ORM: Prisma 5.7+ (TypeScript-first, excellent DX, type-safe queries)
- Migration strategy: Prisma Migrate for version-controlled schema changes
- Location: `apps/api/src/prisma/schema.prisma`
- Client generation: Auto-generated @prisma/client with full TypeScript types
[Source: architecture/tech-stack.md#L35, architecture/backend-architecture.md#database-architecture]

## File Locations
Based on unified project structure:
- Schema: `apps/api/src/prisma/schema.prisma`
- Migrations: `apps/api/src/prisma/migrations/`
- Seed script: `apps/api/src/prisma/seed.ts`
- Backup scripts: `scripts/backup-db.sh`, `scripts/restore-db.sh`
- Repository pattern base: `apps/api/src/repositories/base.repository.ts`
[Source: architecture/unified-project-structure.md, architecture/backend-architecture.md#data-access-layer]

## Migration Workflow in Docker
- Migrations run automatically on container startup via Dockerfile CMD
- Development: `docker-compose exec api npm run migrate:dev`
- Production: `docker-compose exec api npm run migrate:deploy`
- Reset: `docker-compose exec api npm run migrate:reset` (dev only)
[Source: architecture/development-workflow.md#development-commands]

## Seed Data Requirements
Seed script must create:
- 4 users (one per role: Engineer, OrderManagement, Technician, Admin) with hashed passwords
- 10-15 sample components across all categories
- 3 workflows (one per product line: Respiration, Blast, Internal)
- Sample PCBs with sequential serial numbers (000001, 000002, etc.)
[Source: Epic 1.2 AC #5]

**Password Hashing for Seed Data:**
Use bcrypt (already included in dependencies) with 10 salt rounds for seed user passwords. Example seed password (plain: "Password123!") should be hashed before insertion.

**Audit Trail Implementation Note:**
The `created_by` and `updated_by` fields should be defined in the schema as UUID foreign keys to the users table (nullable). The actual population mechanism will be implemented in Story 1.3 (Authentication) via middleware that injects user context. For this story, only set up the foreign key relationships and leave fields nullable.

## Database Triggers & Functions
**Auto-update trigger:**
```sql
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```
Apply to: users, components, pcbs, workflows, straps, orders tables

**PCB Serial Function:**
```sql
CREATE OR REPLACE FUNCTION get_next_pcb_serial()
RETURNS CHAR(6) AS $$
-- Returns next 6-digit sequential serial (000001, 000002, ...)
```
[Source: architecture/database-schema.md#L218-264]

## Environment Variables
Required in `.env`:
- `DATABASE_URL`: PostgreSQL connection string for Prisma
- Format: `postgresql://user:password@postgres:5432/strap_tracker?schema=public`
[Source: architecture/development-workflow.md#environment-configuration]

## Critical Coding Standards
- **Type Sharing**: Define Prisma types in packages/shared for frontend/backend sharing
- **Database Transactions**: Complex operations MUST use Prisma transactions
- **Validation**: Use Zod schemas for all database input validation
- **Error Handling**: All database operations must use standard error handler
[Source: architecture/coding-standards.md#critical-fullstack-rules]

## Testing

**Test Organization:**
```
apps/api/tests/
├── unit/
│   └── database/
│       ├── models.test.ts
│       └── migrations.test.ts
├── integration/
│   └── database/
│       ├── seed.test.ts
│       └── queries.test.ts
└── fixtures/
    └── sample-data.ts
```
[Source: architecture/testing-strategy.md#test-organization]

**Test Requirements:**
- Backend Unit Tests (30% of pyramid): Test individual model validations, constraints
- Integration Tests (30% of pyramid): Test migrations, seed data, complex queries
- Use Jest 29.7+ as test runner
- Test database operations against test Docker container
- Verify all indexes are created correctly
- Test JSONB field operations (workflow steps, strap components)
[Source: architecture/testing-strategy.md#testing-pyramid, architecture/tech-stack.md#L19]
