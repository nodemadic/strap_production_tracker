# Story 5.7: Engineer Sign-Out System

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

1. **Sign-Out Action**: Available on completed straps from dashboard/inventory view
2. **Sign-Out Data**: Captures engineer name, reason, expected return date (optional)
3. **Order Exclusion**: Signed-out straps are excluded from order allocation queries
4. **Sign-In Action**: Returns strap to available inventory
5. **History Tracking**: Sign-out/sign-in events recorded in strap history log
6. **Dashboard View**: Shows list of currently signed-out straps with borrower info
7. **Search/Filter**: Find signed-out straps by engineer or date range

## Technical Notes

### Data Model Changes

Add to FinishedStrap model:
```prisma
model FinishedStrap {
  // ... existing fields ...

  // Sign-out tracking
  isSignedOut        Boolean   @default(false) @map("is_signed_out")
  signedOutBy        String?   @map("signed_out_by")
  signedOutAt        DateTime? @map("signed_out_at")
  signOutReason      String?   @map("sign_out_reason")
  expectedReturnDate DateTime? @map("expected_return_date")

  // Relations
  signedOutByUser    User?     @relation("SignedOutBy", fields: [signedOutBy], references: [id])
}

// Sign-out history (append-only log)
model StrapSignOutLog {
  id              String    @id @default(uuid())
  strapUid        String    @map("strap_uid")
  action          String    // "SIGN_OUT" or "SIGN_IN"
  performedBy     String    @map("performed_by")
  performedAt     DateTime  @default(now()) @map("performed_at")
  reason          String?
  expectedReturn  DateTime? @map("expected_return")
  notes           String?

  // Relations
  strap           Strap     @relation(fields: [strapUid], references: [uid])
  user            User      @relation(fields: [performedBy], references: [id])

  @@index([strapUid])
  @@index([performedBy])
  @@index([performedAt])
  @@map("strap_sign_out_logs")
}
```

### API Endpoints

```
POST /api/v1/straps/:uid/sign-out
Body: {
  reason: string,
  expectedReturnDate?: string (ISO date)
}

POST /api/v1/straps/:uid/sign-in
Body: {
  notes?: string
}

GET /api/v1/straps/signed-out
Query params:
  - engineerId?: string
  - fromDate?: string
  - toDate?: string
  - page?: number
  - limit?: number

GET /api/v1/straps/:uid/sign-out-history
```

### Order Allocation Query Update

```typescript
// Update allocation query to exclude signed-out straps
async function getAvailableStrapsForAllocation(criteria: AllocationCriteria) {
  return prisma.finishedStrap.findMany({
    where: {
      isAvailableForOrders: true,
      isSignedOut: false, // NEW: Exclude signed-out straps
      quarantineReason: null,
      strap: {
        status: StrapStatus.Complete,
        orderId: null, // Not already allocated
        // ... other criteria
      }
    }
  });
}
```

### UI Components

1. **Sign-Out Button**: On completed strap cards/rows in inventory views
2. **Sign-Out Dialog**:
   - Reason field (required)
   - Expected return date (optional date picker)
   - Confirm/Cancel buttons
3. **Sign-In Button**: On signed-out strap cards/rows
4. **Sign-In Dialog**:
   - Optional notes field
   - Confirm/Cancel buttons
5. **Signed-Out Dashboard Panel**:
   - Table showing: Strap UID, Borrower, Date Out, Expected Return, Reason
   - Filter by engineer, date range
   - Quick sign-in action per row

### Permissions

| Action | Engineer | Technician | OrderManagement | Admin |
|--------|----------|------------|-----------------|-------|
| Sign Out | Yes | No | No | Yes |
| Sign In (own) | Yes | No | No | Yes |
| Sign In (others) | No | No | No | Yes |
| View Signed Out | Yes | Yes | Yes | Yes |

## Dependencies

- Story 4.5: Strap Completion and Inventory Entry (FinishedStrap model)
- Story 5.2: Inventory Allocation to Orders (allocation query updates)

## Out of Scope

- Automatic reminders for overdue returns
- Maximum sign-out duration enforcement
- Approval workflow for sign-outs
- Bulk sign-out/sign-in operations
- Sign-out for non-completed straps
