# Manual Testing Clickpath - Story 5.4: Product Line Management

## Prerequisites

1. Application is running (API and Web containers are up)
2. Database is seeded with test data
3. Test users available:
   - Admin: `admin@straptracker.local` / `Admin123!`
   - Engineer: `engineer@straptracker.local` / `Engineer123!`
   - Technician: `technician@straptracker.local` / `Technician123!`
   - OrderManagement: `ordermgmt@straptracker.local` / `Order123!`

---

## Test Suite 1: Navigation & Access Control

### TC-1.1: Product Lines Menu Visibility (All Roles)

**Steps:**
1. Log in as **Technician**
2. Look at the left sidebar navigation

**Expected:**
- "Product Lines" menu item is visible with factory icon
- Clicking it navigates to `/product-lines`

**Repeat for:** Engineer, OrderManagement, Admin (all should see the menu)

---

### TC-1.2: Read Access for All Authenticated Users

**Steps:**
1. Log in as **Technician**
2. Click "Product Lines" in sidebar
3. Click on any product line row to view details

**Expected:**
- List page loads successfully with product lines displayed
- Detail page shows product line information
- No errors displayed

**Repeat for:** All roles should have read access

---

### TC-1.3: Write Access Restricted to Engineer/Admin

**Steps:**
1. Log in as **Technician**
2. Navigate to Product Lines list
3. Look for "New Product Line" button

**Expected:**
- "New Product Line" button is NOT visible for Technician
- No edit/archive buttons visible on detail page

**Steps (continued):**
4. Log out and log in as **Engineer**
5. Navigate to Product Lines list

**Expected:**
- "New Product Line" button IS visible
- Edit and Archive buttons visible on detail page

---

## Test Suite 2: Product Line List Page

### TC-2.1: Default List View

**Steps:**
1. Log in as **Engineer**
2. Navigate to `/product-lines`

**Expected:**
- DataGrid displays with columns: Name, Code, Size Option, Available Sizes, Status, Description, Actions
- Actions column contains only a View button (eye icon)
- Only **active** product lines shown by default
- Seeded data visible: Respiration (RESP), Blast (BLST), Internal (INTL)
- Sorted alphabetically by name (ascending)

---

### TC-2.2: Filter by Active Status

**Steps:**
1. On Product Lines list page
2. Find the status filter dropdown (should show "Active" by default)
3. Change filter to "Inactive"

**Expected:**
- List updates to show only inactive product lines
- If none exist, empty state displayed

**Steps (continued):**
4. Change filter to "All"

**Expected:**
- Both active and inactive product lines displayed

---

### TC-2.3: Search by Name

**Steps:**
1. On Product Lines list page
2. Type "Resp" in the search input

**Expected:**
- List filters to show only "Respiration" product line
- Search is case-insensitive

**Steps (continued):**
3. Clear search input

**Expected:**
- Full list restored

---

### TC-2.4: Sorting

**Steps:**
1. On Product Lines list page
2. Click the "Name" column header

**Expected:**
- List sorts by name (toggle between asc/desc on each click)
- Sort indicator arrow shown in column header

---

## Test Suite 3: Create Product Line

### TC-3.1: Create with STANDARD Size Option

**Steps:**
1. Log in as **Engineer**
2. Navigate to Product Lines list
3. Click "New Product Line" button
4. Fill in form:
   - Name: `Test Standard Line`
   - Code: `TSTD`
   - Size Option: `Standard Sizes`
   - Available Sizes: Add `S`, `M`, `L` (type and press Enter for each)
   - Description: `Test product line with standard sizes`
5. Click "Create Product Line"

**Expected:**
- Success message displayed
- Redirected to detail page for new product line
- All entered data displayed correctly
- Code automatically uppercased to `TSTD`

---

### TC-3.2: Create with ONE_SIZE Option

**Steps:**
1. Click "New Product Line" button
2. Fill in form:
   - Name: `Test One Size Line`
   - Code: `TONE`
   - Size Option: `One Size`
3. Verify "Available Sizes" field is hidden/disabled
4. Click "Create Product Line"

**Expected:**
- Success message displayed
- Available Sizes field not shown when ONE_SIZE selected
- Product line created without sizes

---

### TC-3.3: Validation - Required Fields

**Steps:**
1. Click "New Product Line" button
2. Leave Name empty
3. Click "Create Product Line"

**Expected:**
- Validation error shown: "Name is required"
- Form not submitted

---

### TC-3.4: Validation - Sizes Required for STANDARD

**Steps:**
1. Click "New Product Line" button
2. Fill in:
   - Name: `Validation Test`
   - Code: `VALT`
   - Size Option: `Standard Sizes`
3. Do NOT add any available sizes
4. Click "Create Product Line"

**Expected:**
- Validation error: "Available sizes are required when size option is STANDARD"

---

### TC-3.5: Validation - Duplicate Name

**Steps:**
1. Click "New Product Line" button
2. Fill in:
   - Name: `Respiration` (existing name)
   - Code: `DUPL`
   - Size Option: `One Size`
3. Click "Create Product Line"

**Expected:**
- Error message: "A product line with this name already exists"

---

### TC-3.6: Validation - Duplicate Code

**Steps:**
1. Click "New Product Line" button
2. Fill in:
   - Name: `Duplicate Code Test`
   - Code: `RESP` (existing code)
   - Size Option: `One Size`
3. Click "Create Product Line"

**Expected:**
- Error message: "A product line with this code already exists"

---

## Test Suite 4: View Product Line Details

### TC-4.1: View Details Page

**Steps:**
1. Navigate to Product Lines list
2. Click on "Respiration" row

**Expected:**
- Detail page loads at `/product-lines/{id}`
- Shows:
  - Name: Respiration
  - Code: RESP
  - Size Option: Standard Sizes
  - Available Sizes: S, M, L (as chips)
  - Description (if any)
  - Status: Active
  - Created/Updated timestamps

---

### TC-4.2: View Assigned Workflows Tab

**Steps:**
1. On Respiration detail page
2. Click "Workflows" tab

**Expected:**
- List of workflows assigned to this product line
- Shows workflow name, version, status
- If seeded data includes workflows, they should appear here

---

## Test Suite 5: Edit Product Line

### TC-5.1: Edit Name and Description

**Steps:**
1. Log in as **Engineer**
2. Navigate to Product Line detail (e.g., Test Standard Line created earlier)
3. Click "Edit" button
4. Change:
   - Name: `Updated Standard Line`
   - Description: `Updated description text`
5. Click "Save Changes"

**Expected:**
- Success message displayed
- Detail page shows updated values
- Updated timestamp changed

---

### TC-5.2: Edit Available Sizes

**Steps:**
1. On edit mode for a STANDARD product line
2. Remove one size chip (click X on chip)
3. Add new size: `XL`
4. Click "Save Changes"

**Expected:**
- Sizes updated correctly
- Changes reflected on detail page

---

### TC-5.3: Change Size Option (STANDARD to ONE_SIZE)

**Steps:**
1. Edit a STANDARD product line
2. Change Size Option to "One Size"
3. Click "Save Changes"

**Expected:**
- Available Sizes field hidden/cleared
- Product line saved with ONE_SIZE option
- Available sizes set to null

---

### TC-5.4: Deactivate Product Line

**Steps:**
1. Edit a product line
2. Find "Active" toggle
3. Turn toggle OFF
4. Click "Save Changes"

**Expected:**
- Status changes to Inactive
- Product line no longer appears in default (active only) list
- Product line appears when filter set to "Inactive" or "All"

---

## Test Suite 6: Archive (Soft Delete) Product Line

> **Note:** Archive functionality is only available from the Product Line detail page, not from the list view.

### TC-6.1: Archive Product Line Without Dependencies

**Steps:**
1. Log in as **Engineer** or **Admin**
2. Navigate to a product line that has NO active workflows (create a new one if needed)
3. Click the View button to open the detail page
4. Click "Archive" button on the detail page
5. Confirm in dialog

**Expected:**
- Success message displayed
- Product line is archived (isActive = false)
- Redirected to list page
- Archived product line no longer in default list

---

### TC-6.2: Archive Protection - Active Workflows

**Steps:**
1. Navigate to a product line that HAS active workflows (e.g., Respiration)
2. Click the View button to open the detail page
3. Click "Archive" button
4. Observe the confirmation dialog or error message

**Expected:**
- Warning message displayed: "Cannot archive product line with X active workflow(s)"
- Archive action blocked
- Specific count of blocking workflows shown

---

### TC-6.3: Check Delete Protection Endpoint

**Steps:**
1. On detail page of product line with workflows
2. Observe the "Can Archive" indicator (if UI shows it)
3. Or check via API: GET `/api/v1/product-lines/{id}/can-delete`

**Expected:**
- Returns `{ canDelete: false, activeWorkflowCount: X, activeStrapCount: Y, message: "..." }`

---

## Test Suite 7: Authorization Verification

### TC-7.1: Technician Cannot Create

**Steps:**
1. Log in as **Technician**
2. Try to navigate directly to `/product-lines/new`

**Expected:**
- Redirected to list page OR
- Access denied message shown

---

### TC-7.2: Technician Cannot Edit

**Steps:**
1. Log in as **Technician**
2. Navigate to a product line detail page
3. Look for Edit button

**Expected:**
- Edit button NOT visible
- If direct API call attempted, returns 403 Forbidden

---

### TC-7.3: OrderManagement Cannot Create/Edit

**Steps:**
1. Log in as **OrderManagement**
2. Attempt to access create/edit functionality

**Expected:**
- Same restrictions as Technician
- Read access allowed, write access denied

---

### TC-7.4: Engineer Can Create/Edit

**Steps:**
1. Log in as **Engineer**
2. Verify can create new product lines
3. Verify can edit existing product lines
4. Verify can archive product lines (when allowed)

**Expected:**
- All write operations succeed

---

### TC-7.5: Admin Has Full Access

**Steps:**
1. Log in as **Admin**
2. Verify full access to all CRUD operations

**Expected:**
- Same access as Engineer
- All operations succeed

---

## Test Suite 8: Edge Cases & Error Handling

### TC-8.1: Non-Existent Product Line

**Steps:**
1. Navigate directly to `/product-lines/non-existent-uuid`

**Expected:**
- 404 Not Found message displayed
- Graceful error handling (no crash)

---

### TC-8.2: Code Auto-Uppercase

**Steps:**
1. Create new product line
2. Enter code in lowercase: `test`
3. Submit form

**Expected:**
- Code automatically converted to `TEST`
- Stored and displayed in uppercase

---

### TC-8.3: Special Characters in Name

**Steps:**
1. Create product line with name: `Test & Special "Characters"`
2. Submit form

**Expected:**
- Name accepted and stored correctly
- Displayed properly with special characters

---

### TC-8.4: Long Description

**Steps:**
1. Edit a product line
2. Enter a very long description (500+ characters)
3. Save changes

**Expected:**
- Description saved correctly
- Displayed properly (potentially truncated in list, full in detail)

---

## Test Suite 9: Data Integrity

### TC-9.1: Verify Seeded Data

**Steps:**
1. Log in and navigate to Product Lines
2. Verify seeded product lines exist:
   - Respiration (RESP) - STANDARD with sizes [S, M, L]
   - Blast (BLST) - ONE_SIZE
   - Internal (INTL) - STANDARD with sizes [M, L]

**Expected:**
- All seeded product lines present with correct data

---

### TC-9.2: Workflow Association

**Steps:**
1. Navigate to Respiration product line
2. Check Workflows tab
3. Navigate to Production/Workflow area
4. Create a new strap using Respiration workflow

**Expected:**
- Workflow correctly associated with product line
- Straps created use the product line's code in UID (e.g., RESP-2025-0001)

---

## Cleanup

After testing, optionally clean up test data:
1. Archive or delete test product lines created during testing
2. Reset to known state if needed

---

## Sign-Off

| Tester | Date | Environment | Result |
|--------|------|-------------|--------|
| | | | |

### Notes:
_Record any bugs found, deviations from expected behavior, or observations here._
