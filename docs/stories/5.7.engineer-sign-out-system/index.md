# Story 5.7: Engineer Sign-Out System

## Quick Links
- [Story](./story.md)
- [Status](./status.md)
- [Acceptance Criteria](./acceptance-criteria.md)
- [Tasks/Subtasks](./tasks-subtasks.md)
- [Dev Notes](./dev-notes.md)
- [Change Log](./change-log.md)

## Summary
Enable engineers to temporarily sign out finished straps for testing purposes, tracking who borrowed them and when, while excluding them from order allocation until returned.

## Key Features
- Sign-out action with reason and expected return date
- Sign-in action to return straps to available inventory
- Signed-out straps excluded from order allocation
- Complete history log of sign-out/sign-in events
- Dashboard view of currently signed-out straps
- Role-based permission controls

## Acceptance Criteria Count
9 acceptance criteria covering:
1. Sign-Out Action Available
2. Sign-Out Data Capture
3. Order Allocation Exclusion
4. Sign-In Action
5. Sign-In Restores Availability
6. History Tracking
7. Signed-Out Dashboard View
8. Search and Filter
9. Permission Control

## Dependencies
- Story 4.5: Strap Completion and Inventory Entry
- Story 5.2: Inventory Allocation to Orders

## Technical Stack
- **Backend:** Prisma, Express, Zod validation, new StrapSignOutService
- **Frontend:** React, MUI components, React Hook Form, TanStack Query
- **Shared:** TypeScript types in packages/shared
