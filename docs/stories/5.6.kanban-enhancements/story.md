# Story 5.6: Kanban Enhancements

## Status
Draft

## Story

**As a** technician,
**I want** improved visual indicators and strap details on the production kanban,
**so that** I can quickly understand production status and component usage.

## Background

The current kanban board provides basic functionality for tracking strap production. This story enhances the visual experience with:
1. Revised color schemes for better status differentiation
2. Click-to-view popup showing component consumption details for each strap

These enhancements improve at-a-glance understanding of production status and enable quick access to component information without navigating away from the kanban view.

## Acceptance Criteria

1. **Revised Color Scheme**: Each strap status has distinct, visually consistent colors
2. **Color Consistency**: Status colors used consistently across application
3. **Component Popup**: Clicking strap card opens popup showing component details
4. **Component Details Display**: Popup shows strap info, PCB, consumed/pre-allocated components
5. **Consumed vs Pre-Allocated Distinction**: Visual distinction between component states
6. **PCB Assignment Indicator**: Visual indicator when PCB assigned to strap
7. **Keyboard Accessibility**: Popup closes on Escape, proper focus management
8. **Workflow Display on Cards**: Each kanban card displays the workflow name it belongs to
9. **Add All to Meet Orders Button**:
   - Button labeled "Add All to Meet Orders" on Kanban page
   - When clicked, queues new strap cards to fulfill unallocated confirmed order demand
   - Calculation: For each (size, workflow) combination with confirmed orders, queue cards equal to (confirmed order quantity - currently allocated completed straps)
   - Ignores completed straps that are not allocated to orders
   - Example: 7 completed M respiration straps in inventory, 10 M respiration straps ordered (confirmed), 5 allocated → queue 5 new M respiration strap cards
   - Groups by product line/workflow and size for accurate demand calculation

## Dependencies

- Story 4.1: Kanban Board Interface (existing kanban implementation)
- Story 4.4: Production Step Execution (component consumption tracking)
- Story 5.1: Order Entry and Management (order data model for AC 9)
- Story 5.2: Inventory Allocation to Orders (allocation tracking for AC 9)
- Story 5.4: Product Line Management (product line entity for AC 9)

## Out of Scope

- Custom color scheme configuration per user
- Drag-and-drop improvements
- Real-time updates for component consumption (existing WebSocket handles this)
- Manual bulk selection of individual cards for actions

## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-11-29 | 0.1 | Initial story draft | Bob (SM Agent) |
| 2025-11-30 | 0.2 | PO validation corrections - fixed API endpoint hallucination, added backend implementation specs, reordered tasks, enhanced dev notes | Sarah (PO Agent) |
| 2025-11-30 | 0.3 | Added AC 8 (workflow display on cards) and AC 9 (Add All to Meet Orders button) per PO request | Bob (SM Agent) |
| 2025-11-30 | 0.4 | Added Tasks 10-14 for AC 8-9, API specifications, business logic, updated dependencies | Bob (SM Agent) |
