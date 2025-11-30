# Tasks / Subtasks - Story 5.7: Engineer Sign-Out System

## Task 1: Database Schema Updates (AC: 1-9)

- [ ] 1.1 Add sign-out tracking fields to FinishedStrap model (isSignedOut, signedOutBy, signedOutAt, signOutReason, expectedReturnDate)
- [ ] 1.2 Create StrapSignOutLog model for append-only history
- [ ] 1.3 Add relation from FinishedStrap to User for signedOutByUser
- [ ] 1.4 Add indexes on StrapSignOutLog (strapUid, performedBy, performedAt)
- [ ] 1.5 Create and apply Prisma migration
- [ ] 1.6 Run migration on development database

## Task 2: Sign-Out Service Implementation (AC: 1, 2, 6)

- [ ] 2.1 Create `StrapSignOutService` in `apps/api/src/services/strap-sign-out.service.ts`
- [ ] 2.2 Implement `signOutStrap()` method with validation (strap must be complete and not already signed out)
- [ ] 2.3 Update FinishedStrap fields (isSignedOut=true, set signedOutBy, signedOutAt, signOutReason, expectedReturnDate)
- [ ] 2.4 Create StrapSignOutLog entry with action='SIGN_OUT'
- [ ] 2.5 Add Zod schemas for sign-out request (reason required, expectedReturnDate optional)

## Task 3: Sign-In Service Implementation (AC: 4, 5, 6)

- [ ] 3.1 Implement `signInStrap()` method in StrapSignOutService
- [ ] 3.2 Validate strap is currently signed out
- [ ] 3.3 Check permissions (user is borrower OR user is admin)
- [ ] 3.4 Clear FinishedStrap sign-out fields (isSignedOut=false, null out other fields)
- [ ] 3.5 Create StrapSignOutLog entry with action='SIGN_IN'
- [ ] 3.6 Add Zod schema for sign-in request (optional notes)

## Task 4: Sign-Out/Sign-In API Endpoints (AC: 1-6)

- [ ] 4.1 Create `POST /api/v1/straps/:uid/sign-out` endpoint
- [ ] 4.2 Create `POST /api/v1/straps/:uid/sign-in` endpoint
- [ ] 4.3 Add controller methods in new `strap-sign-out.controller.ts`
- [ ] 4.4 Add routes to `apps/api/src/routes/v1/index.ts`
- [ ] 4.5 Implement permission checks (Engineer and Admin only for sign-out)
- [ ] 4.6 Implement sign-in permission checks (own straps or Admin)

## Task 5: Signed-Out Straps Query (AC: 7, 8)

- [ ] 5.1 Implement `getSignedOutStraps()` method with pagination
- [ ] 5.2 Add filtering by engineerId, date range (fromDate, toDate)
- [ ] 5.3 Create `GET /api/v1/straps/signed-out` endpoint
- [ ] 5.4 Add Zod schema for query parameters validation
- [ ] 5.5 Include strap details, borrower info, sign-out metadata in response

## Task 6: Sign-Out History Endpoint (AC: 6)

- [ ] 6.1 Implement `getSignOutHistory()` method for specific strap
- [ ] 6.2 Create `GET /api/v1/straps/:uid/sign-out-history` endpoint
- [ ] 6.3 Return chronological list of sign-out/sign-in events with user details

## Task 7: Order Allocation Query Update (AC: 3)

- [ ] 7.1 Update `AllocationService.getAvailableStrapsForAllocation()` method
- [ ] 7.2 Add `isSignedOut: false` to Prisma query where clause
- [ ] 7.3 Verify existing tests still pass
- [ ] 7.4 Add test case for signed-out strap exclusion

## Task 8: Shared Types (AC: All)

- [ ] 8.1 Add `SignOutStrapRequest`, `SignInStrapRequest` types to `packages/shared/src/types/strap.ts`
- [ ] 8.2 Add `StrapSignOutLog` type matching Prisma model
- [ ] 8.3 Add `SignedOutStrapListItem` type for dashboard view
- [ ] 8.4 Export new types from `packages/shared/src/types/index.ts`

## Task 9: Frontend - Sign-Out Action UI (AC: 1, 2)

- [ ] 9.1 Add "Sign Out" button to strap cards/rows in inventory views
- [ ] 9.2 Create `SignOutDialog` component with reason field (required) and expected return date picker (optional)
- [ ] 9.3 Add `signOutStrap()` function to `apps/web/src/services/api/strapService.ts`
- [ ] 9.4 Wire up dialog submit to API call
- [ ] 9.5 Show success/error toast notifications
- [ ] 9.6 Refresh strap list after successful sign-out

## Task 10: Frontend - Sign-In Action UI (AC: 4, 5)

- [ ] 10.1 Add "Sign In" button to signed-out strap cards (conditional on permissions)
- [ ] 10.2 Create `SignInDialog` component with optional notes field
- [ ] 10.3 Add `signInStrap()` function to strapService
- [ ] 10.4 Wire up dialog submit to API call
- [ ] 10.5 Show success notification and refresh view

## Task 11: Frontend - Signed-Out Dashboard View (AC: 7, 8)

- [ ] 11.1 Create `SignedOutStrapsPage` component at `/inventory/signed-out`
- [ ] 11.2 Display table with columns: Strap UID, Borrower, Date Out, Expected Return, Reason
- [ ] 11.3 Add filter controls for engineer name and date range
- [ ] 11.4 Add pagination controls
- [ ] 11.5 Add quick "Sign In" action button per row
- [ ] 11.6 Add route to `apps/web/src/routes/index.tsx`

## Task 12: Frontend - Sign-Out History View (AC: 6)

- [ ] 12.1 Create `StrapSignOutHistory` component for strap detail page
- [ ] 12.2 Display chronological log of sign-out/sign-in events
- [ ] 12.3 Show event type, who, when, reason/notes
- [ ] 12.4 Add to strap detail page tabs or accordion

## Task 13: Permission Enforcement (AC: 9)

- [ ] 13.1 Add sign-out permission check: Engineer or Admin roles only
- [ ] 13.2 Add sign-in permission check: own strap borrower OR Admin
- [ ] 13.3 Conditionally render sign-out/sign-in buttons based on user role
- [ ] 13.4 Backend validation in controller methods

## Task 14: Unit Tests - Backend

- [ ] 14.1 Test `signOutStrap()` successfully updates FinishedStrap and creates log entry
- [ ] 14.2 Test sign-out validation (strap must be complete, not already signed out)
- [ ] 14.3 Test `signInStrap()` clears fields and creates log entry
- [ ] 14.4 Test sign-in permission checks (own strap vs admin)
- [ ] 14.5 Test `getSignedOutStraps()` filtering and pagination
- [ ] 14.6 Test allocation query excludes signed-out straps

## Task 15: Integration Tests - API

- [ ] 15.1 Test full sign-out flow: POST sign-out, verify strap updated, verify log created
- [ ] 15.2 Test sign-out requires authentication and proper role
- [ ] 15.3 Test full sign-in flow: POST sign-in, verify fields cleared, verify availability restored
- [ ] 15.4 Test sign-in permission enforcement (cannot sign in other's straps unless admin)
- [ ] 15.5 Test GET signed-out straps with various filters
- [ ] 15.6 Test sign-out history endpoint returns complete log
- [ ] 15.7 Test order allocation excludes signed-out straps

## Task 16: Manual Frontend Testing

- [ ] 16.1 Verify sign-out dialog opens, validates input, and submits successfully
- [ ] 16.2 Verify sign-in dialog works correctly
- [ ] 16.3 Verify signed-out dashboard view displays correct data and filters work
- [ ] 16.4 Verify sign-out history shows complete event log
- [ ] 16.5 Verify permission-based UI rendering (role-specific buttons)
- [ ] 16.6 Test edge cases: signing out already signed-out strap, signing in as non-borrower
