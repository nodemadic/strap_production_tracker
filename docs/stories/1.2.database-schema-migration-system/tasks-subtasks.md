# Tasks / Subtasks

- [x] Setup Prisma ORM in API application (AC: 4)
  - [x] Install Prisma dependencies (@prisma/client 5.7+, prisma dev dependency)
  - [x] Create `apps/api/src/prisma/schema.prisma` file
  - [x] Configure PostgreSQL datasource in schema.prisma
  - [x] Setup Prisma client initialization in apps/api/src/utils

- [x] Define core database schema with all entity models (AC: 1, 2, 3)
  - [x] Create User model with roles enum (Engineer, OrderManagement, Technician, Admin)
  - [x] Create Component model with category hierarchy and compatibility_rules JSONB
  - [x] Create PCB model with 6-digit serial_number (CHAR(6), unique constraint, regex validation)
  - [x] Create Workflow model with steps as JSONB and versioning
  - [x] Create Strap model with workflow_snapshot JSONB and step_history JSONB
  - [x] Create Order model with customer and items as JSONB
  - [x] Create InventoryAdjustment model for audit trail
  - [x] Create ComponentCompatibility table for normalized queries
  - [x] Create AuditLog table for critical operations
  - [x] Add audit fields (created_at, updated_at, created_by) to all applicable tables
  - [x] Define all foreign key relationships and indexes per architecture schema

- [x] Create database views for common queries (AC: 1)
  - [x] Create `low_stock_components` materialized view for inventory alerts
  - [x] Create `available_pcbs` materialized view for PCB assignment
  - [x] Create `active_production` materialized view for kanban queries
  - [x] Add refresh strategy for materialized views (manual refresh via script)

- [x] Implement helper functions and triggers (AC: 3)
  - [x] Create `update_updated_at()` trigger function in SQL
  - [x] Apply update triggers to all tables with updated_at field
  - [x] Create `get_next_pcb_serial()` function for auto-incrementing 6-digit serials

- [x] Configure Prisma migrations in Docker environment (AC: 4)
  - [x] Create initial migration from schema: `prisma migrate dev --name init`
  - [x] Update Dockerfile to run migrations on container start
  - [x] Verify migrations execute successfully in docker-compose up
  - [x] Add migration scripts to package.json (migrate:dev, migrate:deploy, migrate:reset)

- [x] Create seed data script (AC: 5)
  - [x] Create `apps/api/src/prisma/seed.ts` with sample data
  - [x] Add sample users (one for each role: Engineer, OrderManagement, Technician, Admin)
  - [x] Add sample components (enclosures, PCBs, fibers, materials)
  - [x] Add sample workflow for each product line (Respiration, Blast, Internal)
  - [x] Configure seed script in package.json and run on container initialization

- [x] Create backup and restore scripts (AC: 6)
  - [x] Create `scripts/backup-db.sh` using pg_dump within container
  - [x] Create `scripts/restore-db.sh` using psql within container
  - [x] Test backup/restore cycle in Docker environment
  - [x] Document backup/restore process in README

- [x] Write unit tests for database models
  - [x] Test PCB serial number validation (6-digit format, uniqueness)
  - [x] Test audit field auto-population (created_at, updated_at)
  - [x] Test foreign key constraints and cascading behavior
  - [x] Test JSONB field storage and retrieval (workflow steps, strap components)
