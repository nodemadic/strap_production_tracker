# Story 5.5: Workflow Versioning and Copying

## Quick Links
- [Story](./story.md)
- [Status](./status.md)
- [Acceptance Criteria](./acceptance-criteria.md)
- [Tasks/Subtasks](./tasks-subtasks.md)
- [Dev Notes](./dev-notes.md)
- [Dev Agent Record](./dev-agent-record.md)
- [QA Results](./qa-results.md)

## Summary
Enhance workflow management with automatic versioning when updating published workflows and the ability to copy existing workflows as templates for new workflows.

## Key Features
- Automatic version creation when updating published workflows
- Copy workflow functionality for templating
- Version history view with comparison
- In-progress straps remain on original workflow version (via workflowSnapshot)

## Acceptance Criteria Count
7 acceptance criteria covering:
1. Version on Update (Published Workflows)
2. In-Progress Strap Isolation
3. New Straps Use Latest Version
4. Copy Workflow
5. Complete Copy
6. Version History
7. Version Comparison

## Dependencies
- Story 3.1: Workflow Data Model and Engine
- Story 3.2: Drag-and-Drop Workflow Builder UI
- Story 5.4: Product Line Management

## Technical Stack
- **Backend:** Prisma, Express, Zod validation, existing workflow services
- **Frontend:** React, MUI components, React Hook Form, TanStack Query
- **Shared:** TypeScript types in packages/shared
