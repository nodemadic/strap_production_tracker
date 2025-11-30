# Story 5.4: Product Line Management

## Quick Links
- [Story](./story.md)
- [Status](./status.md)
- [Acceptance Criteria](./acceptance-criteria.md)
- [Tasks/Subtasks](./tasks-subtasks.md)
- [Dev Notes](./dev-notes.md)
- [Dev Agent Record](./dev-agent-record.md)
- [QA Results](./qa-results.md)

## Summary
Create and manage product lines as first-class entities with assigned workflows, enabling organized production tracking and automated strap UID generation.

## Key Features
- CRUD operations for product lines
- Workflow assignment to product lines
- Size configuration (STANDARD vs ONE_SIZE)
- Product line code for UID generation (e.g., RESP-2024-0001)
- Standing inventory integration
- Delete protection for product lines with active dependencies

## Acceptance Criteria Count
7 acceptance criteria covering:
1. CRUD Operations
2. Product Line Fields
3. Workflow Assignment
4. UID Generation
5. Standing Inventory Link
6. Delete Protection
7. List and Search

## Dependencies
- Story 3.5: Workflow Library Management
- Story 4.5.4: Standing Inventory

## Technical Stack
- **Backend:** Prisma, Express, Zod validation
- **Frontend:** React, MUI DataGrid, React Hook Form, TanStack Query
- **Shared:** TypeScript types in packages/shared
