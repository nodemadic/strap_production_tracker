# Strap Production Tracker - Manual Test Suite

This directory contains comprehensive manual test checklists for QA testing of the Strap Production Tracker application.

## Quick Start

1. Ensure local Docker environment is running (see [00-prerequisites.md](./00-prerequisites.md))
2. **Run tests in order** (02 → 03 → 06 → 12 → others) to build up required test data naturally
3. Each test creates its own data - no seed data required
4. Work through checklists, marking items as you complete them

## Test Index

| # | File | Coverage | Priority | Est. Time |
|---|------|----------|----------|-----------|
| 00 | [Prerequisites & Setup](./00-prerequisites.md) | Environment, test data, accounts | Required | 15 min |
| 01 | [Authentication & Navigation](./01-auth-navigation.md) | Login, logout, RBAC, navigation | P0 | 20 min |
| 02 | [Component Management](./02-component-management.md) | CRUD components, categories, SKUs | P1 | 25 min |
| 03 | [PCB Management](./03-pcb-management.md) | Serial assignment, lifecycle, flashing | P0 | 30 min |
| 04 | [Inventory Tracking](./04-inventory-tracking.md) | Stock levels, adjustments, thresholds | P1 | 25 min |
| 05 | [Compatibility Matrix](./05-compatibility-matrix.md) | Component rules, validation, matrix UI | P1 | 20 min |
| 06 | [Workflow Builder](./06-workflow-builder.md) | Create, edit, drag-drop, resource config | P0 | 35 min |
| 07 | [Workflow Library](./07-workflow-library.md) | Versioning, copying, publishing | P1 | 20 min |
| 08 | [Production Kanban](./08-production-kanban.md) | Board, drag-drop, filters, real-time | P0 | 40 min |
| 09 | [Strap Lifecycle](./09-strap-lifecycle.md) | Creation, steps, completion, scrap | P0 | 35 min |
| 10 | [Orders & Allocation](./10-orders-allocation.md) | Order entry, allocation, fulfillment | P1 | 30 min |
| 11 | [Search & Filters](./11-search-filters.md) | Advanced search, saved searches | P2 | 20 min |
| 12 | [Product Lines](./12-product-lines.md) | CRUD product lines, workflow assignment | P1 | 20 min |
| 13 | [Engineer Sign-Out](./13-engineer-sign-out.md) | Borrow straps, return, tracking | P2 | 15 min |

**Total Estimated Time:** ~5.5 hours for full suite

## Priority Legend

- **P0 (Critical):** Core functionality that must work. Block release if failing.
- **P1 (High):** Important features. Should fix before release.
- **P2 (Medium):** Nice-to-have. Can release with known issues if documented.

## Authentication

> **Note:** The application uses mock authentication. Any valid email with any password will log in successfully. All users have full Admin access.

Example login: `user@example.com` with any password

## How to Use These Checklists

### Marking Progress

Each test item has a checkbox. Mark as you complete:

```markdown
- [x] Step completed successfully
- [ ] Step not yet tested
- [!] Step failed (add notes below)
```

### Recording Failures

When a test fails, document:
1. Mark the checkbox with `[!]`
2. Add a note below the step with:
   - What happened
   - Expected vs actual result
   - Screenshot/error message if applicable
   - Browser and timestamp

### Test Runs

Create a new branch or copy files for each test run to track results:
```bash
cp docs/manual-tests docs/test-runs/2025-01-15-qa-run -r
```

## Regression Testing

For regression testing before releases, prioritize:

1. **Smoke Test (30 min):** P0 items marked with `[SMOKE]`
2. **Core Regression (2 hours):** All P0 + P1 items
3. **Full Regression (5.5 hours):** Complete suite

## Related Resources

- [PRD Documentation](../prd/index.md)
- [Architecture Docs](../architecture/)
- [E2E Test Scenarios](../../apps/web/tests/e2e/)
- [QA Gates](../qa/gates/)
