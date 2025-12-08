# 13 - Engineer Sign-Out System

**Coverage:** Strap borrowing for testing, sign-out/sign-in tracking, inventory availability
**Priority:** P2
**Estimated Time:** 15 minutes
**Prerequisites:** Login as Engineer
**Related Stories:** 5.7

---

## Test Setup (Create Your Own Data)

Sign-out testing requires completed straps that are available (not allocated to orders).

### Ensure Completed Straps Available
- [ ] Navigate to Finished Inventory
- [ ] Verify at least 3-5 completed straps exist
- [ ] Verify they show as "Available" (not allocated)
- [ ] If none exist, complete straps through production workflow (see Test 09)

### Note Available Strap UIDs
- [ ] Record 2-3 strap UIDs for testing:
  - [ ] Strap 1: ________________
  - [ ] Strap 2: ________________
  - [ ] Strap 3: ________________

---

## Sign-Out Dashboard

### View Signed-Out Straps [SMOKE]

- [ ] Navigate to Signed-Out Straps page
- [ ] Verify dashboard displays
- [ ] Verify columns: Strap UID, Borrower, Reason, Date Out, Expected Return
- [ ] Verify shows currently signed-out straps

### Empty State

- [ ] When no straps signed out
- [ ] Verify friendly empty state message
- [ ] Verify link to finished inventory

---

## Sign-Out Strap

### Sign Out from Finished Inventory [SMOKE]

- [ ] Navigate to Finished Inventory
- [ ] Find available strap
- [ ] Click "Sign Out" button
- [ ] Verify sign-out form opens
- [ ] Enter reason: "Testing new firmware"
- [ ] Enter expected return date (optional)
- [ ] Confirm sign-out
- [ ] Verify success message
- [ ] Verify strap no longer shows as "Available"

### Sign Out from Strap Detail

- [ ] View completed strap detail
- [ ] Click "Sign Out" action
- [ ] Fill in sign-out details
- [ ] Confirm
- [ ] Verify strap signed out

### Borrower Auto-Populated

- [ ] Start sign-out
- [ ] Verify current user name auto-populated as borrower
- [ ] Verify can change borrower name if needed

### Reason Required

- [ ] Attempt sign-out without reason
- [ ] Verify validation error
- [ ] Enter reason
- [ ] Verify sign-out succeeds

---

## Order Allocation Exclusion

### Signed-Out Excludes from Allocation [SMOKE]

- [ ] Note strap A is available
- [ ] Sign out strap A
- [ ] Navigate to Orders
- [ ] Attempt to allocate straps
- [ ] Verify strap A NOT in available list
- [ ] Sign strap A back in
- [ ] Verify strap A now available for allocation

### Allocation Count

- [ ] Have 10 completed straps
- [ ] Sign out 2 straps
- [ ] View finished inventory count
- [ ] Verify shows 8 available (or 10 total, 2 signed out)
- [ ] Order allocation shows 8 available

---

## Sign-In Strap

### Return Strap [SMOKE]

- [ ] Navigate to Signed-Out dashboard
- [ ] Find signed-out strap
- [ ] Click "Sign In" or "Return"
- [ ] Confirm sign-in
- [ ] Verify strap removed from signed-out list
- [ ] Verify strap available in finished inventory

### Sign-In Notes

- [ ] During sign-in
- [ ] Add notes: "Testing complete, all good"
- [ ] Confirm
- [ ] Verify notes recorded in history

---

## Sign-Out/Sign-In History

### View History [SMOKE]

- [ ] Find strap that was signed out and returned
- [ ] View strap history
- [ ] Verify shows:
  - [ ] Sign-out event
  - [ ] Borrower name
  - [ ] Reason
  - [ ] Sign-out timestamp
  - [ ] Sign-in event
  - [ ] Sign-in timestamp
  - [ ] Duration borrowed

### Multiple Sign-Out Cycles

- [ ] Sign out strap, sign in
- [ ] Sign out same strap again, sign in
- [ ] View history
- [ ] Verify both cycles recorded

---

## Signed-Out Dashboard Features

### Filter by Borrower

- [ ] Filter by specific engineer name
- [ ] Verify only their straps shown

### Filter by Date

- [ ] Filter by sign-out date range
- [ ] Verify results match

### Overdue Indicator

- [ ] Sign out strap with expected return = yesterday
- [ ] View signed-out list
- [ ] Verify overdue indicator (red/warning)

### Sort by Date

- [ ] Sort by sign-out date
- [ ] Verify oldest first or newest first

---

## Sign-Out Validation

### Already Signed Out

- [ ] Attempt to sign out strap already signed out
- [ ] Verify error or warning
- [ ] Verify cannot double sign-out

### Allocated Strap

- [ ] Allocate strap to order
- [ ] Attempt to sign out allocated strap
- [ ] Verify error: "Strap is allocated to order"

### Non-Completed Strap

- [ ] Find strap still in production
- [ ] Verify "Sign Out" option not available
- [ ] Only completed straps can be signed out

---

## API Verification

### Sign Out API

```bash
curl -X POST http://localhost:3001/api/v1/straps/{id}/sign-out \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"reason": "Testing"}'
```

- [ ] Returns HTTP 200
- [ ] Strap marked as signed out

### Sign In API

```bash
curl -X POST http://localhost:3001/api/v1/straps/{id}/sign-in \
  -H "Authorization: Bearer TOKEN"
```

- [ ] Returns HTTP 200
- [ ] Strap returned to available

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [12 - Product Lines](./12-product-lines.md)
**Return to:** [README - Test Index](./README.md)
