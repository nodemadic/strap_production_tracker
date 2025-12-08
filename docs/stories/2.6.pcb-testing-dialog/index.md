# Story 2.6: PCB Testing Dialog

**Status:** Approved
**Epic:** 2 - Component & PCB Management System

## Quick Links
- [Story](./story.md)
- [Status](./status.md)
- [Acceptance Criteria](./acceptance-criteria.md)
- [Tasks/Subtasks](./tasks-subtasks.md)
- [Dev Notes](./dev-notes.md)
- [Testing](./testing.md)
- [Change Log](./change-log.md)
- [Dev Agent Record](./dev-agent-record.md)
- [QA Results](./qa-results.md)

## Summary
This story implements the UI for recording PCB test results after flashing. It adds dialog components to the PCB Inventory page that allow engineers to mark PCBs as tested (pass/fail) and manage PCB status through an action menu on each row.

## Dependencies
- Story 2.5: PCB Lifecycle State Management (provides backend API and state transition logic)
- Story 2.2: PCB Serial Number Assignment System (provides PCB creation/flashing)

## Key Features
1. **PCB Testing Dialog** - Click on PCB row to record test result (Pass/Fail)
2. **PCB Status Dialog** - Action menu to change status or test status
3. **Action Menu** - Per-row menu with status management options
4. **Auto-refresh** - UI updates after status changes
