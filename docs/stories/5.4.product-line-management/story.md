# Story 5.4: Product Line Management

## Status
Draft

## Story

**As an** engineer,
**I want to** create and manage product lines with assigned workflows,
**so that** I can organize production by product categories with their specific processes.

## Background

Currently, product lines are represented as string fields in workflows (e.g., "Respiration", "Blast", "Internal"). This story formalizes product lines as first-class entities, enabling:
- Centralized management of product line configuration
- Proper workflow assignment and validation
- Automated strap UID generation using product line codes
- Standing inventory target management per product line

## Acceptance Criteria

### AC-1: CRUD Operations
**Given** an engineer is logged in
**When** they access the Product Line management page
**Then** they can:
- View a list of all product lines
- Create new product lines
- Edit existing product lines
- Archive (soft delete) inactive product lines

### AC-2: Product Line Fields
**Given** an engineer is creating or editing a product line
**When** they fill out the form
**Then** the following fields are available:
- Name (required, unique)
- Code (required, unique, max 10 chars, uppercase)
- Size Option (STANDARD or ONE_SIZE)
- Available Sizes (required if STANDARD, e.g., S, M, L)
- Description (optional)
- Active status (default: true)

### AC-3: Workflow Assignment
**Given** a product line exists
**When** an engineer edits the product line
**Then** they can:
- Assign one or more workflows to the product line
- Remove workflow assignments
- View currently assigned workflows

### AC-4: UID Generation
**Given** a product line with code "RESP" exists
**When** a new strap is created for that product line in 2024
**Then** the strap UID follows the pattern: RESP-2024-0001 (incrementing)

### AC-5: Standing Inventory Link
**Given** a product line exists
**When** viewing standing inventory configuration
**Then** targets are associated with the product line entity (not hardcoded strings)

### AC-6: Delete Protection
**Given** a product line has active workflows or straps
**When** an engineer attempts to delete it
**Then** the system prevents deletion with an error message explaining why

### AC-7: List and Search
**Given** multiple product lines exist
**When** an engineer views the product line list
**Then** they can:
- Filter by active/inactive status
- Search by name
- Sort by name or creation date

## Dependencies

- Story 3.5: Workflow Library Management (existing workflow structure)
- Story 4.5.4: Standing Inventory (will need migration to reference ProductLine)

## Out of Scope

- Automatic migration of existing straps to use ProductLine FK (straps keep workflowSnapshot)
- Product line hierarchies (parent/child relationships)
- Multi-tenant product line isolation

## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-11-29 | 0.1 | Initial story draft | SM Agent |
