# Acceptance Criteria - Story 5.7: Engineer Sign-Out System

## AC-1: Sign-Out Action Available
**Given** a completed strap is displayed in the dashboard or inventory view
**When** an engineer views the strap
**Then** a "Sign Out" action/button is available

## AC-2: Sign-Out Data Capture
**Given** an engineer clicks "Sign Out" on a completed strap
**When** the sign-out dialog opens
**Then** the following fields are available:
- Reason (required text field)
- Expected return date (optional date picker)
- The engineer's identity is captured automatically (userId stored, name displayed via User relation)

## AC-3: Order Allocation Exclusion
**Given** a strap is signed out
**When** the order allocation system queries for available straps
**Then** the signed-out strap is NOT included in the results

## AC-4: Sign-In Action
**Given** a strap is currently signed out
**When** the borrowing engineer (or admin) views the strap
**Then** a "Sign In" action/button is available to return it

## AC-5: Sign-In Restores Availability
**Given** an engineer signs in a previously signed-out strap
**When** the sign-in is confirmed
**Then**
- The strap is marked as available for orders again
- The sign-out tracking fields are cleared

## AC-6: History Tracking
**Given** a strap has been signed out and signed in
**When** viewing the strap's history
**Then** the log shows:
- Sign-out event with: who, when, reason, expected return
- Sign-in event with: who, when, optional notes

## AC-7: Signed-Out Dashboard View
**Given** multiple straps are currently signed out
**When** viewing the dashboard or a dedicated "Signed Out" view
**Then** a list is displayed showing:
- Strap UID
- Borrower name
- Date signed out
- Expected return date (if set)
- Reason

## AC-8: Search and Filter
**Given** the signed-out straps list
**When** a user wants to find specific entries
**Then** they can filter by:
- Engineer/borrower name
- Date range (signed out between dates)

## AC-9: Permission Control
**Given** different user roles
**When** attempting sign-out/sign-in actions
**Then**
- Engineers can sign out straps
- Engineers can sign in straps they borrowed
- Admins can sign in any strap
- Technicians and OrderManagement cannot sign out/in
