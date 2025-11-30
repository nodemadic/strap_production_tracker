# Dev Notes - Story 5.7: Engineer Sign-Out System

## Overview
This story implements a sign-out/sign-in system for engineers to borrow finished straps temporarily while maintaining accurate inventory tracking and excluding signed-out items from order allocation.

## Technical Architecture

### Database Schema

#### FinishedStrap Model Extensions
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
```

#### New StrapSignOutLog Model
```prisma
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
  user            User      @relation("StrapSignOutLogs", fields: [performedBy], references: [id])

  @@index([strapUid])
  @@index([performedBy])
  @@index([performedAt])
  @@map("strap_sign_out_logs")
}
```

#### Required Reverse Relations (Add to existing models)
```prisma
// Add to User model
model User {
  // ... existing fields and relations ...
  signedOutStraps    FinishedStrap[]    @relation("SignedOutBy")
  strapSignOutLogs   StrapSignOutLog[]  @relation("StrapSignOutLogs")
}

// Add to Strap model
model Strap {
  // ... existing fields and relations ...
  signOutLogs        StrapSignOutLog[]
}
```

### Backend Implementation

#### New Service: StrapSignOutService
**Location:** `apps/api/src/services/strap-sign-out.service.ts`

**Key Methods:**
- `signOutStrap(uid: string, userId: string, data: SignOutStrapRequest): Promise<FinishedStrap>`
  - Validates strap is complete and not already signed out
  - Updates FinishedStrap with sign-out metadata
  - Creates StrapSignOutLog entry with action='SIGN_OUT'

- `signInStrap(uid: string, userId: string, data: SignInStrapRequest): Promise<FinishedStrap>`
  - Validates strap is currently signed out
  - Checks permission: user must be borrower OR admin
  - Clears sign-out fields on FinishedStrap
  - Creates StrapSignOutLog entry with action='SIGN_IN'

- `getSignedOutStraps(filters: SignedOutStrapsFilter): Promise<PaginatedResult<SignedOutStrapListItem>>`
  - Queries for straps where isSignedOut=true
  - Filters by engineerId, date range
  - Includes strap details, borrower info

- `getSignOutHistory(strapUid: string): Promise<StrapSignOutLog[]>`
  - Returns chronological log of all sign-out/sign-in events for a strap

#### API Endpoints
**Location:** `apps/api/src/routes/v1/strap-sign-out.routes.ts`

**Route Registration (in `apps/api/src/routes/v1/index.ts`):**
```typescript
import strapSignOutRoutes from './strap-sign-out.routes';

// Add with other route registrations:
router.use('/straps', strapSignOutRoutes);
```

**Endpoints:**
```typescript
POST /api/v1/straps/:uid/sign-out
Body: {
  reason: string,
  expectedReturnDate?: string (ISO date)
}
Response: FinishedStrap

POST /api/v1/straps/:uid/sign-in
Body: {
  notes?: string
}
Response: FinishedStrap

GET /api/v1/straps/signed-out
Query params:
  - engineerId?: string
  - fromDate?: string
  - toDate?: string
  - page?: number
  - limit?: number
Response: PaginatedResult<SignedOutStrapListItem>

GET /api/v1/straps/:uid/sign-out-history
Response: StrapSignOutLog[]
```

#### Controller
**Location:** `apps/api/src/controllers/strap-sign-out.controller.ts`

Handles permission enforcement:
- Sign-out: Engineer or Admin roles only
- Sign-in: Borrower (self) OR Admin
- View signed-out list: All authenticated users
- View history: All authenticated users

#### Validation Schemas
**Location:** `apps/api/src/schemas/strap-sign-out.schema.ts`

```typescript
export const signOutStrapSchema = z.object({
  reason: z.string().min(1).max(500),
  expectedReturnDate: z.string().datetime().optional(),
});

export const signInStrapSchema = z.object({
  notes: z.string().max(500).optional(),
});

export const signedOutStrapsQuerySchema = z.object({
  engineerId: z.string().uuid().optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
  page: z.number().int().positive().optional(),
  limit: z.number().int().positive().max(100).optional(),
});
```

### Order Allocation Integration

**Location:** `apps/api/src/services/order-allocation.service.ts`

Update `OrderAllocationService.getAvailableStraps()` method to exclude signed-out straps:

```typescript
// In OrderAllocationService class, update the whereClause in getAvailableStraps():
const whereClause: Prisma.StrapWhereInput = {
  status: 'Complete',
  // ... existing criteria ...
  finishedStrap: {
    isAvailableForOrders: true,
    isSignedOut: false, // NEW: Exclude signed-out straps
    quarantineReason: null,
  }
};
```

**Note:** The `OrderAllocationService` is in `order-allocation.service.ts` (not `allocation.service.ts`). The method `getAvailableStraps()` builds a Prisma where clause that must include the new `isSignedOut: false` condition to prevent signed-out straps from being allocated to orders.

### Types to Create

**Location:** `packages/shared/src/types/strap.ts`

```typescript
export interface SignOutStrapRequest {
  reason: string;
  expectedReturnDate?: string;
}

export interface SignInStrapRequest {
  notes?: string;
}

export interface StrapSignOutLog {
  id: string;
  strapUid: string;
  action: 'SIGN_OUT' | 'SIGN_IN';
  performedBy: string;
  performedAt: string;
  reason?: string;
  expectedReturn?: string;
  notes?: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

export interface SignedOutStrapListItem {
  strapUid: string;
  signedOutBy: string;
  signedOutAt: string;
  signOutReason: string;
  expectedReturnDate?: string;
  borrower: {
    id: string;
    name: string;
    email: string;
  };
  strap: {
    uid: string;
    serialNumber: string;
    productLine?: {
      id: string;
      name: string;
    };
  };
}

export interface SignedOutStrapsFilter {
  engineerId?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}
```

### Frontend Implementation

#### Service Methods
**Location:** `apps/web/src/services/api/strapService.ts`

Add new methods:
```typescript
async function signOutStrap(uid: string, data: SignOutStrapRequest): Promise<FinishedStrap>
async function signInStrap(uid: string, data: SignInStrapRequest): Promise<FinishedStrap>
async function getSignedOutStraps(filters: SignedOutStrapsFilter): Promise<PaginatedResult<SignedOutStrapListItem>>
async function getSignOutHistory(uid: string): Promise<StrapSignOutLog[]>
```

#### New Components

1. **SignOutDialog**
   - **Location:** `apps/web/src/components/strap/SignOutDialog.tsx`
   - Reason text field (required, max 500 chars)
   - Expected return date picker (optional)
   - Confirm/Cancel buttons
   - Form validation with React Hook Form

2. **SignInDialog**
   - **Location:** `apps/web/src/components/strap/SignInDialog.tsx`
   - Optional notes field (max 500 chars)
   - Confirm/Cancel buttons

3. **SignedOutStrapsPage**
   - **Location:** `apps/web/src/pages/SignedOutStraps/index.tsx`
   - Data table with columns: Strap UID, Borrower, Date Out, Expected Return, Reason, Actions
   - Filter controls: Engineer dropdown, Date range picker
   - Pagination
   - Quick "Sign In" button per row (permission-based)

4. **StrapSignOutHistory**
   - **Location:** `apps/web/src/components/strap/StrapSignOutHistory.tsx`
   - Timeline/list view of sign-out/sign-in events
   - Shows action type icon, timestamp, user name, reason/notes
   - Integrated into strap detail page

#### UI Modifications

**Strap Cards/Rows:**
- Add conditional "Sign Out" button for complete straps (not already signed out)
- Add conditional "Sign In" button for signed-out straps (if user is borrower or admin)
- Add visual indicator (badge/chip) when strap is signed out

**Navigation:**
- Add "Signed Out" menu item or tab in inventory section
- Route: `/inventory/signed-out`

### Permissions Matrix

| Action | Engineer | Technician | OrderManagement | Admin |
|--------|----------|------------|-----------------|-------|
| Sign Out Strap | ✅ | ❌ | ❌ | ✅ |
| Sign In Own Strap | ✅ | ❌ | ❌ | ✅ |
| Sign In Others' Straps | ❌ | ❌ | ❌ | ✅ |
| View Signed Out List | ✅ | ✅ | ✅ | ✅ |
| View Sign-Out History | ✅ | ✅ | ✅ | ✅ |

### Testing Standards (from Architecture)

**Backend Testing Framework:** Jest 29.7+
- Unit tests: `apps/api/tests/unit/services/`
- Integration tests: `apps/api/tests/integration/api/`
- Test fixtures: `apps/api/tests/fixtures/`
- Use Supertest 6.3+ for HTTP assertion testing

**Test File Naming:**
- Unit: `{service-name}.test.ts` (e.g., `strap-sign-out.service.test.ts`)
- Integration: `{feature}.test.ts` (e.g., `strap-sign-out.test.ts`)

**Test Database:**
- Integration tests use real PostgreSQL database via Docker containers
- Tests run in isolation with transaction rollback or cleanup

**Test Patterns:**
```typescript
// Unit test pattern
describe('StrapSignOutService', () => {
  let service: StrapSignOutService;
  let mockPrisma: DeepMockProxy<PrismaClient>;

  beforeEach(() => {
    mockPrisma = mockDeep<PrismaClient>();
    service = new StrapSignOutService(mockPrisma);
  });

  describe('signOutStrap', () => {
    it('should sign out a complete strap successfully', async () => {
      // Arrange, Act, Assert
    });
  });
});

// Integration test pattern
describe('POST /api/v1/straps/:uid/sign-out', () => {
  it('should sign out strap with valid Engineer token', async () => {
    const response = await request(app)
      .post(`/api/v1/straps/${testStrap.uid}/sign-out`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({ reason: 'Testing firmware' });

    expect(response.status).toBe(200);
  });
});
```

### Testing Strategy

#### Unit Tests
**Location:** `apps/api/tests/unit/services/strap-sign-out.service.test.ts`

Test cases:
- Sign-out succeeds for complete, available strap
- Sign-out fails if strap already signed out
- Sign-out fails if strap not complete
- Sign-in succeeds for signed-out strap by borrower
- Sign-in succeeds for signed-out strap by admin
- Sign-in fails if user is not borrower and not admin
- Sign-in fails if strap not signed out
- getSignedOutStraps filters correctly by engineer
- getSignedOutStraps filters correctly by date range
- getSignOutHistory returns events in chronological order

#### Integration Tests
**Location:** `apps/api/tests/integration/api/strap-sign-out.test.ts`

Test flows:
- Full sign-out flow: POST sign-out → verify FinishedStrap updated → verify log created
- Full sign-in flow: POST sign-in → verify fields cleared → verify log created
- Permission enforcement: non-engineer cannot sign out
- Permission enforcement: non-borrower cannot sign in (unless admin)
- GET signed-out straps returns correct filtered results
- Signed-out straps excluded from order allocation query

#### Manual Frontend Tests
- Sign-out dialog form validation
- Sign-in dialog functionality
- Signed-out dashboard filtering and pagination
- Sign-out history display
- Permission-based button visibility
- Edge cases: double sign-out attempt, unauthorized sign-in

## Implementation Notes

### Key Considerations

1. **Atomicity**: Sign-out and sign-in operations should be atomic (update FinishedStrap + create log in transaction)

2. **Audit Trail**: StrapSignOutLog is append-only; never delete or modify entries

3. **Permission Checks**: Enforce both in backend (controller) and frontend (UI rendering)

4. **Date Handling**: expectedReturnDate is informational only; no automatic enforcement or reminders in this story

5. **Order Allocation**: Ensure `isSignedOut: false` check is added to ALL allocation queries, not just main allocation method

6. **UI Feedback**: Provide clear success/error messages for sign-out/sign-in actions

7. **Real-time Updates**: Consider refreshing inventory views after sign-out/sign-in to reflect changes immediately

### Existing Code to Modify

**Files to Update:**
- `apps/api/prisma/schema.prisma` - Add fields and new model
- `apps/api/src/services/order-allocation.service.ts` - Add isSignedOut check to whereClause
- `apps/api/src/routes/v1/index.ts` - Register new routes
- `packages/shared/src/types/strap.ts` - Add new types
- `packages/shared/src/types/index.ts` - Export new types

**Files to Create:**
- `apps/api/src/services/strap-sign-out.service.ts`
- `apps/api/src/controllers/strap-sign-out.controller.ts`
- `apps/api/src/routes/v1/strap-sign-out.routes.ts`
- `apps/api/src/schemas/strap-sign-out.schema.ts`
- `apps/api/tests/unit/services/strap-sign-out.service.test.ts`
- `apps/api/tests/integration/api/strap-sign-out.test.ts`
- `apps/web/src/components/strap/SignOutDialog.tsx`
- `apps/web/src/components/strap/SignInDialog.tsx`
- `apps/web/src/components/strap/StrapSignOutHistory.tsx`
- `apps/web/src/pages/SignedOutStraps/index.tsx`

### Migration Strategy

1. Create Prisma migration for schema changes
2. Run migration on development database
3. Verify no existing straps have conflicting data
4. Deploy backend changes first (API endpoints)
5. Deploy frontend changes after backend is live
6. Monitor for any allocation query issues

## Questions for Clarification

None at this time. Story is clear and well-defined.
