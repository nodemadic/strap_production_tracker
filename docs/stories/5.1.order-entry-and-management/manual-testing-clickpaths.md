# Story 5.1 - Order Entry and Management
## Manual Testing Clickpaths

**Story:** As an order management staff, I want to enter and track customer orders, so that I can manage demand and delivery commitments.

**Prerequisites:**
- Application running locally (backend + frontend)
- User logged in with OrderManagement or Admin role
- Test data: Some finished inventory available for testing availability checks

---

## Feature 1: Order Entry Form (AC #1)

### Clickpath 1.1: Create New Order - Happy Path
1. Navigate to `/orders` in browser
2. Click **"Create Order"** button (top-right of page)
3. **OrderEntryDialog** opens
4. Fill in Customer Information:
   - Customer Name: `"Acme Corp"`
   - Email: `"orders@acme.com"`
   - Company (optional): `"Acme Corporation"`
5. Fill in Delivery Information:
   - Requested Delivery Date: Select date 2+ weeks in future
6. Add Order Items:
   - Click **"Add Item"** button
   - Select Product Type from dropdown (e.g., `"Standard Strap"`)
   - Enter Quantity: `10`
   - Enter Specifications (optional): `"Red color, 5mm width"`
7. Review Inventory Availability:
   - Verify availability status appears (green check or yellow warning)
   - Verify estimated lead time displays
8. Click **"Create Order"** button
9. **Expected Result:**
   - Dialog closes
   - Success notification appears
   - New order appears in orders list
   - Order has status "Draft"

### Clickpath 1.2: Form Validation Tests
1. Navigate to `/orders`
2. Click **"Create Order"** button
3. Test Required Fields:
   - Leave Customer Name empty → Click "Create Order"
   - **Expected:** Red error message "Customer name is required"
   - Leave Email empty → Click "Create Order"
   - **Expected:** Red error message "Email is required"
4. Test Email Format:
   - Enter invalid email: `"notanemail"`
   - **Expected:** Error message "Invalid email format"
5. Test Date Validation:
   - Select past date for delivery
   - **Expected:** Error message "Delivery date must be in the future"
6. Test Quantity Validation:
   - Enter negative quantity: `-5`
   - **Expected:** Error message "Quantity must be positive"
   - Enter zero quantity: `0`
   - **Expected:** Error message "Quantity must be at least 1"
7. Test Order Items Required:
   - Fill customer info but don't add any items
   - Click "Create Order"
   - **Expected:** Error message "At least one order item is required"

### Clickpath 1.3: Dynamic Order Items
1. Navigate to `/orders` → Click **"Create Order"**
2. Add Multiple Items:
   - Click **"Add Item"** → Fill first item details
   - Click **"Add Item"** again → Fill second item details
   - Click **"Add Item"** again → Fill third item details
   - **Expected:** Three order item rows visible
3. Remove Items:
   - Click **"Remove"** button on second item
   - **Expected:** Second item removed, two items remain
   - Click **"Remove"** on remaining items until one left
   - **Expected:** Can always keep at least one item row
4. Cancel Form:
   - Click **"Cancel"** or **X** button
   - **Expected:** Dialog closes without saving

---

## Feature 2: Inventory Availability Check (AC #3)

### Clickpath 2.1: Check Real-Time Availability
1. Navigate to `/orders` → Click **"Create Order"**
2. Fill customer information
3. Add Order Item with available inventory:
   - Product Type: Select type with known inventory
   - Quantity: `5` (less than available)
   - **Expected:** Green checkmark with "Available" message
4. Increase Quantity Beyond Availability:
   - Change quantity to large number (e.g., `1000`)
   - **Expected:** Yellow warning icon with "Insufficient inventory" message
   - **Expected:** Shows available quantity vs requested
5. Add Multiple Items:
   - Add second item
   - **Expected:** Availability checks for both items independently
6. Review Lead Time Calculation:
   - **Expected:** "Estimated delivery: [date]" displays below items
   - **Expected:** Lead time accounts for current inventory + production rate

---

## Feature 3: Order List with Filtering (AC #7)

### Clickpath 3.1: View Order List
1. Navigate to `/orders`
2. **Expected Results:**
   - DataGrid displays with columns: Order Number, Customer, Status, Requested Delivery, Items Count
   - Pagination controls at bottom
   - "Create Order" button at top-right
   - Filter controls at top of grid

### Clickpath 3.2: Filter by Status
1. On `/orders` page
2. Locate **Status Filter** dropdown
3. Select **"Draft"**
   - **Expected:** Grid shows only orders with Draft status
4. Select **"Confirmed"**
   - **Expected:** Grid updates to show only Confirmed orders
5. Select **"All"** or clear filter
   - **Expected:** Grid shows all orders

### Clickpath 3.3: Filter by Date Range
1. On `/orders` page
2. Click **Start Date** picker → Select date (e.g., 30 days ago)
3. Click **End Date** picker → Select today's date
4. **Expected:** Grid shows only orders within date range
5. Clear date filters
   - **Expected:** All orders display again

### Clickpath 3.4: Search by Customer
1. On `/orders` page
2. Locate **Customer Search** field
3. Type partial customer name: `"Acme"`
4. **Expected:** Grid filters to show only orders matching "Acme"
5. Test case-insensitive: `"acme"`
6. **Expected:** Same results as uppercase
7. Clear search field
8. **Expected:** All orders display

### Clickpath 3.5: Combined Filters
1. On `/orders` page
2. Set Status: `"Confirmed"`
3. Set Date Range: Last 60 days
4. Enter Customer Search: `"Corp"`
5. **Expected:** Grid shows only orders matching ALL filters
6. Click **"Clear Filters"** button (if available)
7. **Expected:** All filters reset, full order list displays

### Clickpath 3.6: Pagination
1. On `/orders` page (ensure 20+ orders exist)
2. Verify pagination controls at bottom
3. Click **"Next Page"** button
4. **Expected:** Grid shows next page of orders
5. Change **Rows Per Page**: Select `50`
6. **Expected:** More orders display per page
7. Click **"Previous Page"**
8. **Expected:** Returns to previous page

### Clickpath 3.7: Sorting
1. On `/orders` page
2. Click **Order Number** column header
3. **Expected:** Orders sort ascending by order number
4. Click again
5. **Expected:** Orders sort descending
6. Click **Customer** column header
7. **Expected:** Orders sort alphabetically by customer name
8. Click **Requested Delivery** column header
9. **Expected:** Orders sort by date

---

## Feature 4: Order Detail View (AC #2, #5)

### Clickpath 4.1: View Order Details
1. Navigate to `/orders`
2. Click on any order row in DataGrid
3. **Expected:** Navigate to `/orders/{orderId}`
4. **Verify Display Sections:**
   - Customer Information (name, email, company)
   - Order Items (table with product type, quantity, specifications)
   - Status Information (current status, dates)
   - Allocated Straps section (if any allocated)
   - Change History section (list of modifications)
5. **Verify Status Stepper:**
   - Shows workflow: Draft → Confirmed → Allocated → Fulfilled → Shipped
   - Current status highlighted
6. **Verify Action Buttons:**
   - "Edit" button visible (if user has permission)
   - "Cancel" button visible (if order not shipped/cancelled)

### Clickpath 4.2: View Change History
1. On Order Detail page for order with modifications
2. Scroll to **Change History** section
3. **Expected Display:**
   - Each change entry shows:
     - Timestamp
     - User who made change
     - Description of change (e.g., "Quantity changed from 10 to 15")
   - Entries sorted newest first
4. For new order (no changes):
   - **Expected:** "No changes recorded" or similar message

### Clickpath 4.3: View Allocated Straps
1. On Order Detail page for allocated order
2. Scroll to **Allocated Straps** section
3. **Expected Display:**
   - Table showing allocated strap IDs
   - Strap serial numbers
   - Product types
   - Allocation timestamps
4. For unallocated order:
   - **Expected:** "No straps allocated" message

---

## Feature 5: Order Modification (AC #5)

### Clickpath 5.1: Edit Order - Update Customer Info
1. Navigate to Order Detail page
2. Click **"Edit"** button
3. **OrderEditDialog** opens with pre-populated data
4. Verify all fields match current order:
   - Customer name, email, company
   - Delivery date
   - All order items with quantities/specs
5. Modify Customer Information:
   - Change Customer Name: `"Acme Corp Updated"`
   - Change Email: `"newemail@acme.com"`
6. Click **"Save Changes"**
7. **Expected Results:**
   - Dialog closes
   - Success notification appears
   - Order detail page refreshes with new data
   - Change History shows new entry: "Customer name updated"

### Clickpath 5.2: Edit Order - Modify Items
1. On Order Detail page → Click **"Edit"**
2. Modify Existing Item:
   - Change quantity from `10` to `15`
3. Add New Item:
   - Click **"Add Item"**
   - Fill in new product details
4. Remove Item:
   - Click **"Remove"** on one item (if multiple exist)
5. Click **"Save Changes"**
6. **Expected Results:**
   - Changes saved successfully
   - Change History shows entries:
     - "Quantity changed from 10 to 15"
     - "Item added: [product type]"
     - "Item removed: [product type]"

### Clickpath 5.3: Edit Order - Change Delivery Date
1. On Order Detail page → Click **"Edit"**
2. Change Requested Delivery Date to new future date
3. Click **"Save Changes"**
4. **Expected Results:**
   - New date saved
   - Lead time recalculated (if displayed)
   - Change History shows: "Delivery date changed from [old] to [new]"

### Clickpath 5.4: Edit Order - Validation Errors
1. On Order Detail page → Click **"Edit"**
2. Clear Customer Name field
3. Click **"Save Changes"**
4. **Expected:** Validation error prevents save
5. Enter invalid email format
6. **Expected:** Email validation error displays
7. Click **"Cancel"**
8. **Expected:** Dialog closes without saving, no changes applied

### Clickpath 5.5: Edit Order - Optimistic UI Update
1. On Order Detail page → Click **"Edit"**
2. Make a change (e.g., update customer name)
3. Click **"Save Changes"**
4. **Expected:**
   - Dialog closes immediately (optimistic update)
   - New data displays on page
   - If save succeeds: Data persists
   - If save fails: Data rolls back, error message shows

---

## Feature 6: Order Status Workflow (AC #2)

### Clickpath 6.1: View Status Progression
1. Navigate to Order Detail page
2. Locate **Status Stepper** component
3. **Expected Display:**
   - Workflow steps: Draft → Confirmed → InProduction → ReadyToShip → Shipped → Delivered
   - Current status highlighted/active
   - Completed steps marked with checkmark
   - Future steps grayed out
4. Navigate to orders with different statuses:
   - Draft order: Only Draft highlighted
   - Confirmed order: Draft + Confirmed highlighted
   - Shipped order: All steps up to Shipped highlighted

### Clickpath 6.2: Status Change Actions (if implemented)
**Note:** Manual status changes may be deferred based on tasks
1. On Order Detail page with Draft status
2. Look for **"Confirm Order"** button or status dropdown
3. If available:
   - Click to change status to Confirmed
   - **Expected:** Status updates, stepper advances
4. Test invalid transitions (if validation implemented):
   - Attempt to jump from Draft to Shipped
   - **Expected:** Validation error or disabled action

---

## Feature 7: Order Cancellation (AC #6)

### Clickpath 7.1: Cancel Order - With Allocated Inventory
1. Navigate to Order Detail page for order with allocated straps
2. Verify order has allocated inventory (check Allocated Straps section)
3. Click **"Cancel Order"** button
4. **Expected:** Cancellation confirmation dialog opens
5. **Verify Dialog Content:**
   - Warning message about cancellation
   - Reason text field
   - "Confirm" and "Cancel" buttons
6. Enter Cancellation Reason: `"Customer requested cancellation"`
7. Click **"Confirm"** button
8. **Expected Results:**
   - Dialog closes
   - Order status changes to "Cancelled"
   - Allocated straps released (orderId set to null)
   - Change History shows: "Order cancelled: Customer requested cancellation"
   - Success notification appears

### Clickpath 7.2: Cancel Order - Without Allocated Inventory
1. Navigate to Order Detail page for unallocated order (Draft/Confirmed)
2. Click **"Cancel Order"** button
3. Enter reason in dialog
4. Click **"Confirm"**
5. **Expected Results:**
   - Order cancelled successfully
   - Status changes to "Cancelled"
   - Change History updated
   - No inventory release needed (none allocated)

### Clickpath 7.3: Cancel Order - Verification
1. After cancelling order, navigate back to `/orders`
2. **Expected:** Cancelled order shows "Cancelled" status in list
3. Filter by Status: **"Cancelled"**
4. **Expected:** Cancelled order appears in filtered results
5. Check inventory availability:
   - If inventory was allocated, verify it's now available
   - Create new order for same products
   - **Expected:** Previously allocated inventory now shows as available

### Clickpath 7.4: Cancel Order - Error Handling
1. On Order Detail page
2. Disconnect network (browser dev tools → Network → Offline)
3. Click **"Cancel Order"** → Enter reason → Confirm
4. **Expected:** Error notification shows "Network error" or similar
5. Reconnect network
6. Verify order is NOT cancelled (request failed)

---

## Feature 8: Real-Time Updates (WebSocket)

### Clickpath 8.1: Order Creation Broadcast
1. Open application in **two browser windows** (different tabs or devices)
2. Log in to both as different users
3. Window 1: Navigate to `/orders`
4. Window 2: Navigate to `/orders`
5. Window 1: Create new order (use Clickpath 1.1)
6. **Expected in Window 2:**
   - New order appears in list automatically (no refresh needed)
   - Notification or indicator shows new order

### Clickpath 8.2: Order Update Broadcast
1. Window 1: On `/orders` list
2. Window 2: Navigate to specific order detail, click Edit
3. Window 2: Modify order (change customer name), save
4. **Expected in Window 1:**
   - Order list updates with new customer name
   - No page refresh required

### Clickpath 8.3: Order Cancellation Broadcast
1. Window 1: Viewing order detail page
2. Window 2: Cancel the same order
3. **Expected in Window 1:**
   - Status updates to "Cancelled" automatically
   - Page reflects cancellation without refresh

### Clickpath 8.4: Inventory Availability Update
1. Window 1: Creating new order with inventory check
2. Window 2: Cancel order that releases inventory
3. **Expected in Window 1:**
   - Availability indicator updates immediately
   - Available quantity increases

---

## Feature 9: Authorization & Access Control

### Clickpath 9.1: Authorized Access (OrderManagement Role)
1. Log in as user with **OrderManagement** role
2. Navigate to `/orders`
3. **Expected:** Page loads successfully
4. Click **"Create Order"**
5. **Expected:** Dialog opens
6. Create, edit, and cancel orders
7. **Expected:** All actions succeed

### Clickpath 9.2: Authorized Access (Admin Role)
1. Log in as user with **Admin** role
2. Navigate to `/orders`
3. **Expected:** Page loads successfully
4. Perform all order operations
5. **Expected:** All actions succeed (same as OrderManagement)

### Clickpath 9.3: Unauthorized Access (Other Roles)
1. Log in as user with **Production** or **Engineer** role (not OrderManagement/Admin)
2. Attempt to navigate to `/orders`
3. **Expected:** Redirected to home page or 403 error page
4. If you manually hit API endpoint (e.g., Postman):
   - POST `/api/v1/orders`
   - **Expected:** 403 Forbidden response

### Clickpath 9.4: Token Expiration During Operation
1. Log in as OrderManagement user
2. Navigate to `/orders` → Start creating order
3. Wait for token to expire (or manually clear token in localStorage)
4. Click **"Create Order"** to submit
5. **Expected:**
   - 401 Unauthorized error
   - Redirect to login page
   - Error message: "Session expired, please log in again"

---

## Feature 10: Cross-Browser & Responsive Testing

### Clickpath 10.1: Chrome Testing
1. Open application in **Google Chrome (latest version)**
2. Execute all primary workflows:
   - Create order (Clickpath 1.1)
   - View order list with filters (Clickpath 3.1-3.5)
   - Edit order (Clickpath 5.1)
   - Cancel order (Clickpath 7.1)
3. **Expected:** All features work correctly

### Clickpath 10.2: Firefox Testing
1. Open application in **Mozilla Firefox (latest version)**
2. Execute same workflows as Chrome
3. **Expected:** All features work correctly
4. Pay attention to:
   - Date picker behavior
   - Dialog rendering
   - DataGrid performance

### Clickpath 10.3: Safari Testing
1. Open application in **Safari (latest version)**
2. Execute same workflows
3. **Expected:** All features work correctly
4. Test date/time inputs (Safari handles differently)

### Clickpath 10.4: Mobile Viewport (iPhone)
1. Open Chrome DevTools → Toggle device toolbar
2. Select **iPhone 12/13** viewport
3. Navigate to `/orders`
4. **Expected:**
   - Page is responsive and readable
   - DataGrid scrolls horizontally if needed
   - "Create Order" button accessible
5. Click **"Create Order"**
6. **Expected:**
   - Dialog scales to viewport
   - Form fields are usable on touch
   - Can scroll through long forms
7. Test touch interactions:
   - Tap to select dropdowns
   - Tap date picker (mobile calendar opens)
   - Tap to add/remove items

### Clickpath 10.5: Tablet Viewport (iPad)
1. Open DevTools → Select **iPad** viewport
2. Test all order workflows
3. **Expected:**
   - Layout adjusts appropriately
   - DataGrid fully visible
   - Dialogs centered and properly sized

### Clickpath 10.6: Desktop Resolutions
1. Test at **1920x1080** (Full HD)
2. **Expected:** Optimal layout, all elements visible
3. Test at **1366x768** (common laptop)
4. **Expected:** Layout adjusts, no horizontal scrolling
5. Test at **2560x1440** (QHD)
6. **Expected:** Layout scales appropriately, not too stretched

### Clickpath 10.7: Keyboard Navigation
1. Navigate to `/orders`
2. Press **Tab** key repeatedly
3. **Expected:** Focus moves through interactive elements in logical order
4. Press **Enter** on "Create Order" button
5. **Expected:** Dialog opens
6. Use **Tab** to navigate form fields
7. Press **Escape**
8. **Expected:** Dialog closes
9. Test in DataGrid:
   - **Arrow keys** navigate cells
   - **Enter** opens order detail
   - **Tab** moves between grid controls

### Clickpath 10.8: Accessibility (Screen Reader Basics)
1. Enable screen reader (NVDA/JAWS on Windows, VoiceOver on Mac)
2. Navigate to `/orders`
3. **Expected:**
   - Page title announced
   - Buttons have clear labels
   - Form fields have associated labels
4. Open "Create Order" dialog
5. **Expected:**
   - Dialog role announced
   - Form fields readable with labels
   - Validation errors announced

---

## Feature 11: Error Handling & Edge Cases

### Clickpath 11.1: API Error Handling
1. Open browser DevTools → Network tab
2. Navigate to `/orders` → Click "Create Order"
3. Fill form completely
4. In DevTools: **Block POST request** to `/api/v1/orders`
5. Click "Create Order"
6. **Expected:**
   - User-friendly error message displays
   - Form remains open with data intact
   - Can retry after enabling network

### Clickpath 11.2: Empty States
1. Navigate to `/orders` with **no orders in database**
2. **Expected:**
   - Empty state message: "No orders found"
   - "Create Order" button still visible
3. Apply filters with no matching results
4. **Expected:** "No orders match your filters" message

### Clickpath 11.3: Large Dataset Performance
1. Ensure database has **100+ orders**
2. Navigate to `/orders`
3. **Expected:**
   - Page loads within 2-3 seconds
   - DataGrid renders smoothly
   - Pagination works efficiently
4. Apply filters to large dataset
5. **Expected:** Filtering completes within 1 second

### Clickpath 11.4: Concurrent Edit Detection
1. Window 1: Open order detail, click Edit
2. Window 2: Edit same order, save changes
3. Window 1: Attempt to save changes
4. **Expected:**
   - Conflict detection warning (if implemented)
   - Prompt to refresh and see latest changes
   - Prevent overwriting other user's changes

---

## Summary Checklist

After completing all clickpaths above, verify:

- [ ] All 7 Acceptance Criteria validated
- [ ] Order creation works with validation
- [ ] Inventory availability checks accurately
- [ ] Lead time calculations display correctly
- [ ] Order list filters and pagination work
- [ ] Order detail view shows all information
- [ ] Order editing tracks change history
- [ ] Order cancellation releases inventory
- [ ] Status workflow displays correctly
- [ ] Real-time updates work via WebSocket
- [ ] Authorization prevents unauthorized access
- [ ] Forms work on Chrome, Firefox, Safari
- [ ] Responsive design works on mobile/tablet/desktop
- [ ] Keyboard navigation functional
- [ ] Error handling graceful and user-friendly
- [ ] Performance acceptable with large datasets

---

## Test Data Recommendations

**Create these test scenarios:**
1. Order with available inventory (happy path)
2. Order with insufficient inventory (warning path)
3. Order with multiple items (different product types)
4. Order with zero inventory (out of stock)
5. Confirmed order with allocated straps
6. Cancelled order
7. Order with extensive change history (5+ modifications)
8. 100+ orders for pagination/filter testing

**Test Users:**
- Admin role user
- OrderManagement role user
- Production role user (unauthorized test)
- Engineer role user (unauthorized test)

---

**END OF MANUAL TESTING CLICKPATHS**
