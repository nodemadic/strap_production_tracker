# Story 5.7: Engineer Sign-Out System

## Status
Draft

## Story

**As an** engineer,
**I want to** sign out finished straps for testing and sign them back in,
**so that** I can borrow products temporarily while maintaining accurate inventory availability.

## Background

Engineers frequently need to borrow finished straps for testing purposes (e.g., testing new firmware, validating compatibility with external systems, field testing). Currently, there's no formal system to track when straps are borrowed, which creates issues:

1. Straps marked as "available" might actually be in use by engineers
2. Order allocation might include straps that aren't physically available
3. No audit trail of who borrowed what and when

This story implements a sign-out/sign-in system that:
- Tracks borrowed straps with borrower information
- Excludes signed-out straps from order allocation
- Maintains a complete history in the strap's audit log
- Allows straps to be returned to available inventory

## Acceptance Criteria

1. **Sign-Out Action Available**: Sign-out button available on completed straps from dashboard/inventory view
2. **Sign-Out Data Capture**: Captures engineer identity (userId with name displayed via User relation), reason (required), and expected return date (optional)
3. **Order Allocation Exclusion**: Signed-out straps excluded from order allocation queries
4. **Sign-In Action**: Sign-in button available to return strap to available inventory
5. **Sign-In Restores Availability**: Sign-in clears sign-out tracking and restores order availability
6. **History Tracking**: Sign-out/sign-in events recorded in strap history log with all relevant details
7. **Signed-Out Dashboard View**: Dashboard shows list of currently signed-out straps with borrower info
8. **Search and Filter**: Filter signed-out straps by engineer name or date range
9. **Permission Control**: Role-based permissions for sign-out/sign-in actions

## Dependencies

- Story 4.5: Strap Completion and Inventory Entry (FinishedStrap model)
- Story 5.2: Inventory Allocation to Orders (allocation query updates)

## Out of Scope

- Automatic reminders for overdue returns
- Maximum sign-out duration enforcement
- Approval workflow for sign-outs
- Bulk sign-out/sign-in operations
- Sign-out for non-completed straps

## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-11-29 | 0.1 | Initial story draft | SM Agent |
