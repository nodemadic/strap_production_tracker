# 10 - Orders & Allocation

**Coverage:** Order entry, order management, inventory allocation, fulfillment
**Priority:** P1
**Estimated Time:** 30 minutes
**Prerequisites:** Login as Order Management or Admin
**Related Stories:** 5.1, 5.2

---

## Test Setup (Create Your Own Data)

Order testing requires completed straps in finished inventory for allocation.

### Ensure Completed Straps Exist
- [ ] Navigate to Production page
- [ ] If no completed straps in Finished Inventory:
  - [ ] Create a strap (see Test 09)
  - [ ] Progress through all workflow steps
  - [ ] Complete the strap
  - [ ] Repeat for 5-10 straps
- [ ] Navigate to Finished Inventory
- [ ] Verify completed straps available

### Ensure Product Line Exists
- [ ] Navigate to Product Lines
- [ ] Verify at least one product line exists
- [ ] Note the product line name for order entry

### Alternative: Quick Completed Straps
If workflow is complex, create a simple 2-step "Test Quick Workflow":
- [ ] Step 1: Manual action "Start"
- [ ] Step 2: Manual action "Complete"
- [ ] Publish and use for quick test straps

---

## Order List View

### Display [SMOKE]

- [ ] Navigate to Orders page
- [ ] Verify order list displays
- [ ] Verify columns: Order #, Customer, Status, Items, Created, Due Date
- [ ] Verify sortable columns
- [ ] Verify pagination (if > 10 orders)

### Filter Orders

- [ ] Filter by status: "Draft"
- [ ] Verify only drafts shown
- [ ] Filter by status: "Confirmed"
- [ ] Filter by status: "Fulfilled"
- [ ] Filter by date range
- [ ] Search by customer name
- [ ] Search by order number

---

## Order Entry

### Create New Order [SMOKE]

- [ ] Click "Create Order" button
- [ ] Verify order form opens
- [ ] Enter customer name
- [ ] Enter/select delivery date
- [ ] Verify order number auto-generated (or enter)
- [ ] Click "Save as Draft" or "Create"
- [ ] Verify order created with status "Draft"

### Add Line Items [SMOKE]

- [ ] In order form, click "Add Item"
- [ ] Select product line
- [ ] Enter quantity: 5
- [ ] Verify inventory availability check
- [ ] Add another line item
- [ ] Verify multiple items shown
- [ ] Save order

### Inventory Availability Check

- [ ] Add product line with only 3 in finished inventory
- [ ] Enter quantity: 5
- [ ] Verify warning: "Only 3 available"
- [ ] Verify can still save (backorder) or blocked

### Lead Time Calculation

- [ ] Add items exceeding current inventory
- [ ] Verify lead time calculated
- [ ] Verify considers in-production straps
- [ ] Verify estimated completion date shown

### Order Validation

- [ ] Attempt to create order without customer
- [ ] Verify validation error
- [ ] Attempt to create with zero quantity
- [ ] Verify validation error
- [ ] Attempt past delivery date
- [ ] Verify warning or error

---

## Order Status Workflow

### Draft → Confirmed

- [ ] Find draft order
- [ ] Click "Confirm Order"
- [ ] Verify status changes to "Confirmed"
- [ ] Verify order editable with restrictions

### Confirm with Allocation

- [ ] Confirm order
- [ ] Verify automatic allocation prompt (if enabled)
- [ ] Allocate available straps
- [ ] Verify allocation recorded

### Order Modification

- [ ] Find confirmed order
- [ ] Edit order details
- [ ] Add/remove line items
- [ ] Verify change history recorded
- [ ] Verify inventory adjustments if quantities changed

### Order Cancellation

- [ ] Find order (not shipped)
- [ ] Click "Cancel"
- [ ] Enter cancellation reason
- [ ] Confirm cancellation
- [ ] Verify status: "Cancelled"
- [ ] Verify allocated inventory released

---

## Inventory Allocation (Story 5.2)

### Manual Allocation [SMOKE]

- [ ] Find confirmed order with unallocated items
- [ ] Click "Allocate" button
- [ ] Verify available straps list shown
- [ ] Select specific straps to allocate
- [ ] Confirm allocation
- [ ] Verify straps marked as allocated

### Automatic Allocation (FIFO)

- [ ] Configure auto-allocation (if available)
- [ ] Confirm order
- [ ] Verify oldest straps allocated first
- [ ] Verify allocation logged

### Partial Allocation

- [ ] Order requires 10 straps
- [ ] Only 6 available
- [ ] Allocate 6
- [ ] Verify partial allocation shown
- [ ] Verify order shows "Partially Allocated"
- [ ] Later: complete more straps
- [ ] Allocate remaining 4
- [ ] Verify fully allocated

### Allocation Lock

- [ ] Allocate straps to order
- [ ] Attempt to allocate same straps to different order
- [ ] Verify prevented - already allocated

### De-allocation

- [ ] Find order with allocated straps
- [ ] Click "De-allocate" or remove allocation
- [ ] Confirm
- [ ] Verify straps returned to available pool
- [ ] Verify de-allocation logged

### Allocation View

- [ ] View order details
- [ ] Verify shows allocated straps:
  - [ ] Strap UIDs
  - [ ] Product line
  - [ ] Allocation date
- [ ] Click strap UID
- [ ] Verify navigates to strap detail

---

## Order Fulfillment

### Mark as Fulfilled

- [ ] Find fully allocated order
- [ ] Click "Mark Fulfilled" or "Ship"
- [ ] Verify status: "Fulfilled"
- [ ] Verify allocated straps status updated

### Fulfillment Date

- [ ] During fulfillment
- [ ] Enter fulfillment date
- [ ] Enter shipping reference (if applicable)
- [ ] Verify recorded

### Partial Fulfillment

- [ ] Order with 10 items, 6 allocated
- [ ] Ship 6 items
- [ ] Verify partial fulfillment recorded
- [ ] Verify remaining 4 still pending

---

## Order Detail View

### View Order [SMOKE]

- [ ] Click order to view detail
- [ ] Verify shows:
  - [ ] Order number
  - [ ] Customer name
  - [ ] Status
  - [ ] Created/updated dates
  - [ ] Line items with quantities
  - [ ] Allocation status per item
  - [ ] Fulfillment status

### Order History

- [ ] View order with changes
- [ ] Verify change history shows:
  - [ ] Status changes
  - [ ] Quantity changes
  - [ ] Allocation events
  - [ ] User who made changes
  - [ ] Timestamps

---

## Dashboard Metrics

### Order Dashboard

- [ ] View orders dashboard
- [ ] Verify shows:
  - [ ] Open orders count
  - [ ] Orders due this week
  - [ ] Allocation status summary
  - [ ] Recent order activity

### Fulfillment Rate

- [ ] View metrics
- [ ] Verify fulfillment rate calculation
- [ ] Verify on-time delivery metrics

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [09 - Strap Lifecycle](./09-strap-lifecycle.md)
**Next:** [11 - Search & Filters](./11-search-filters.md)
