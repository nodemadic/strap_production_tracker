# Story 5.6: Kanban Enhancements

## Quick Links
- [Story](./story.md)
- [Status](./status.md)
- [Acceptance Criteria](./acceptance-criteria.md)
- [Tasks/Subtasks](./tasks-subtasks.md)
- [Dev Notes](./dev-notes.md)
- [Dev Agent Record](./dev-agent-record.md)
- [QA Results](./qa-results.md)

## Summary
Enhance the production kanban board with improved color schemes for status indicators, a component details popup when clicking on strap cards, workflow display on cards, and demand-based strap queuing.

## Key Features
- Revised color scheme for strap statuses
- Click-to-view component consumption popup
- Visual PCB assignment indicator
- Keyboard accessible interactions
- Workflow name display on kanban cards
- "Add All to Meet Orders" button to queue straps based on confirmed order demand

## Acceptance Criteria Count
9 acceptance criteria covering:
1. Revised Color Scheme
2. Color Consistency
3. Component Popup
4. Component Details Display
5. Consumed vs Pre-Allocated Distinction
6. PCB Assignment Indicator
7. Keyboard Accessibility
8. Workflow Display on Cards
9. Add All to Meet Orders Button

## Dependencies
- Story 4.1: Kanban Board Interface
- Story 4.4: Production Step Execution
- Story 5.1: Order Entry and Management (for AC 9)
- Story 5.2: Inventory Allocation to Orders (for AC 9)
- Story 5.4: Product Line Management (for AC 9)

## Technical Stack
- **Backend:** Express, strap services, order services (new endpoints for AC 9)
- **Frontend:** React, MUI Dialog, TanStack Query, @dnd-kit
- **Shared:** TypeScript types in packages/shared

## New APIs (AC 9)
- `GET /api/v1/orders/unmet-demand` - Calculate straps needed to fulfill confirmed orders
- `POST /api/v1/straps/batch-queue` - Create multiple straps in Queued status
