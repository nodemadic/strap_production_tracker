# Manual Testing Clickpaths - Story 5.2: Inventory Allocation to Orders

## Prerequisites

Before testing, ensure:
1. You are logged in with an **OrderManagement** or **Admin** role
2. There are orders with items in the system (from Story 5.1)
3. There are **Complete** straps in inventory that match order requirements (productLine, size)

---

## Test Setup (If Needed)

If you need test data, use these API calls or database seeds:

### Create Test Order
```bash
POST /api/v1/orders
{
  "customer": {
    "name": "Test Customer",
    "email": "test@example.com"
  },
  "items": [
    {
      "productType": "Respiration",
      "quantity": 5,
      "specifications": { "size": "M" }
    }
  ],
  "requestedDelivery": "2025-12-15"
}
```

### Ensure Complete Straps Exist
Straps must have:
- `status = 'Complete'`
- `orderId = null`
- Matching `productLine` and `size`

---

## Clickpath 1: View Available Straps

**Purpose:** Verify allocation interface displays eligible straps correctly

### Steps:
1. Navigate to **Orders** in the left sidebar
2. Click on any order row to open **Order Detail** page
3. Scroll down to the **"Inventory Allocation"** panel
4. Observe the **Order Item** dropdown (shows items with allocated/total counts)
5. Select an order item from the dropdown
6. Click the **"Available"** tab (should show count in parentheses)

### Expected Results:
- [ ] Panel displays "Inventory Allocation" header
- [ ] Order Item dropdown shows all items with format: `{productType} - {size} ({allocated}/{total})`
- [ ] Allocation progress bar shows current allocation percentage
- [ ] Available tab shows count of eligible straps
- [ ] Table displays columns: Checkbox, UID, Size, Priority, Completed, PCB
- [ ] Only straps matching the order item's requirements are shown
- [ ] Straps are sorted by completion date (oldest first - FIFO)

### Edge Cases to Verify:
- [ ] If no available straps match, shows: "No available straps matching this order item's requirements."
- [ ] Priority chips show correct colors (Low=gray, Normal=blue, High=yellow, Urgent=red)

---

## Clickpath 2: Manual Allocation

**Purpose:** Verify manual strap selection and allocation works

### Steps:
1. From Order Detail page, locate the **Inventory Allocation** panel
2. Ensure you're on the **"Available"** tab
3. Click the checkbox next to one or more straps to select them
4. (Alternative) Click the header checkbox to select ALL available straps
5. Observe the **"Allocate Selected (N)"** button becomes enabled
6. Click **"Allocate Selected"** button
7. Wait for the operation to complete

### Expected Results:
- [ ] Checkboxes are clickable for available straps
- [ ] Clicking a row also toggles selection
- [ ] Selected rows are highlighted
- [ ] "Allocate Selected (N)" button shows correct count
- [ ] After allocation:
  - [ ] Selected straps disappear from Available tab
  - [ ] Allocated tab count increases
  - [ ] Progress bar updates
  - [ ] Order Item dropdown updates (e.g., "3/5" becomes "4/5")

### Validation Points:
- [ ] Straps appear in the "Allocated" tab after allocation
- [ ] Allocation History shows new "allocate" entries with your username
- [ ] If you try to allocate more than needed, system should still work

---

## Clickpath 3: Auto-Allocation (FIFO Strategy)

**Purpose:** Verify automatic allocation using First-In-First-Out strategy

### Steps:
1. From Order Detail page, locate the **Inventory Allocation** panel
2. Click the **auto-allocate icon** (circular arrows icon) in the panel header
3. In the dialog that opens:
   - Select **"FIFO (First In, First Out)"** from Strategy dropdown
4. Click **"Auto-allocate"** button
5. Wait for the operation to complete

### Expected Results:
- [ ] Dialog opens with strategy selection
- [ ] FIFO option is available
- [ ] After auto-allocation:
  - [ ] System allocates oldest completed straps first
  - [ ] Allocated tab shows newly allocated straps
  - [ ] Progress bar updates appropriately
  - [ ] If not enough straps available, shows partial allocation message
- [ ] Allocation History shows entries for each auto-allocated strap

### Validation Points:
- [ ] Check Allocation History - straps should be allocated in order of completion date (oldest first)

---

## Clickpath 4: Auto-Allocation (Priority Strategy)

**Purpose:** Verify automatic allocation prioritizes urgent straps

### Steps:
1. De-allocate some straps first (see Clickpath 5) OR create a new order
2. Click the **auto-allocate icon** in the panel header
3. Select **"Priority (Urgent first)"** from Strategy dropdown
4. Click **"Auto-allocate"** button

### Expected Results:
- [ ] Priority option is available in dropdown
- [ ] System allocates straps in priority order: Urgent > High > Normal > Low
- [ ] Allocation History reflects priority-based allocation order

---

## Clickpath 5: De-allocation with Reason

**Purpose:** Verify straps can be removed from an order with audit trail

### Steps:
1. From Order Detail page, click the **"Allocated"** tab
2. Select one or more allocated straps using checkboxes
3. Click **"De-allocate Selected (N)"** button (red outline)
4. In the dialog that opens:
   - Enter a reason in the text field (e.g., "Customer changed specifications")
5. Click **"De-allocate"** button

### Expected Results:
- [ ] Allocated tab shows currently allocated straps
- [ ] Checkboxes work for selection
- [ ] De-allocate button is disabled until straps are selected
- [ ] Dialog requires a reason (button disabled if empty)
- [ ] After de-allocation:
  - [ ] Straps disappear from Allocated tab
  - [ ] Available tab count increases
  - [ ] Progress bar decreases
  - [ ] De-allocated straps reappear in Available tab

### Validation Points:
- [ ] Expand **Allocation History** section
- [ ] De-allocation entries show:
  - [ ] Action = "deallocate" (yellow chip)
  - [ ] Strap UID
  - [ ] Your username
  - [ ] Timestamp
  - [ ] The reason you entered

---

## Clickpath 6: View Allocation History

**Purpose:** Verify complete audit trail is maintained and viewable

### Steps:
1. From Order Detail page, scroll to bottom of **Inventory Allocation** panel
2. Click on **"Allocation History"** header (with history icon) to expand
3. Review the history entries

### Expected Results:
- [ ] History section expands/collapses on click
- [ ] Table shows columns: Action, Strap, By, Time, Reason
- [ ] Allocate actions show green "allocate" chip
- [ ] De-allocate actions show yellow "deallocate" chip
- [ ] Each entry shows:
  - [ ] Strap UID
  - [ ] Username who performed action
  - [ ] Timestamp
  - [ ] Reason (for de-allocations)
- [ ] Entries are sorted by timestamp (most recent first or last)

---

## Clickpath 7: Order Item Switching

**Purpose:** Verify allocation works correctly for different order items

### Steps:
1. Create or find an order with **multiple items** (e.g., 5x Medium + 3x Large)
2. Navigate to Order Detail page
3. In the **Order Item** dropdown, select the first item
4. Note the available straps shown
5. Switch to the second item using the dropdown
6. Observe the changes

### Expected Results:
- [ ] Available straps list refreshes when switching items
- [ ] Only straps matching the new item's requirements are shown
- [ ] Allocation progress bar updates for the selected item
- [ ] Previously selected checkboxes are cleared when switching

---

## Clickpath 8: Allocation Status Indicators

**Purpose:** Verify visual indicators correctly show allocation progress

### Steps:
1. Navigate to Order Detail page
2. Look at the Order Items table (above Inventory Allocation panel)
3. Note the "Allocated" column values
4. Perform some allocations
5. Observe the changes

### Expected Results:
- [ ] Order Items table shows Allocated column with current counts
- [ ] Inventory Allocation panel shows progress bar:
  - [ ] Green when 100% allocated
  - [ ] Blue when partially allocated
- [ ] Progress percentage is displayed
- [ ] Text shows "Allocated: X / Y"

---

## Clickpath 9: Authorization Check

**Purpose:** Verify only authorized roles can perform allocation

### Steps:
1. Log out and log in as a user with **Engineer** or **Production** role
2. Navigate to an Order Detail page
3. Observe the Inventory Allocation panel

### Expected Results:
- [ ] Available straps are displayed (read-only)
- [ ] Checkboxes are **disabled** (cannot select straps)
- [ ] "Allocate Selected" button is disabled
- [ ] Auto-allocate icon is disabled
- [ ] De-allocate button is disabled
- [ ] Cannot modify allocations without proper role

---

## Clickpath 10: Shipped/Cancelled Order Protection

**Purpose:** Verify orders in terminal states cannot be modified

### Steps:
1. Find or create an order with status **Shipped**, **Delivered**, or **Cancelled**
2. Navigate to its Order Detail page
3. Observe the Inventory Allocation panel

### Expected Results:
- [ ] All checkboxes are disabled
- [ ] Allocate buttons are disabled
- [ ] Auto-allocate icon is disabled
- [ ] De-allocate is not possible
- [ ] User cannot modify allocations for finalized orders

---

## Clickpath 11: Partial Allocation

**Purpose:** Verify system handles cases where not enough straps are available

### Steps:
1. Find an order item requesting more straps than are available in inventory
2. Use Auto-allocate feature

### Expected Results:
- [ ] System allocates as many straps as available
- [ ] Progress bar shows partial completion
- [ ] No error is thrown (partial allocation is valid)
- [ ] User can see how many were allocated vs. requested

---

## Clickpath 12: Refresh Available Straps

**Purpose:** Verify manual refresh updates the available straps list

### Steps:
1. Open Order Detail with Inventory Allocation panel
2. Note the current available straps
3. In another browser tab/window, complete a strap that matches this order's requirements
4. Return to the first tab
5. Click the **Refresh icon** in the panel header

### Expected Results:
- [ ] Refresh icon is clickable
- [ ] Loading indicator appears briefly
- [ ] Available straps list updates with new strap
- [ ] Count in tab header updates

---

## Summary Checklist

| Feature | Test Clickpath | Status |
|---------|---------------|--------|
| View available straps | Clickpath 1 | [ ] |
| Manual allocation | Clickpath 2 | [ ] |
| Auto-allocate FIFO | Clickpath 3 | [ ] |
| Auto-allocate Priority | Clickpath 4 | [ ] |
| De-allocation with reason | Clickpath 5 | [ ] |
| Allocation history audit | Clickpath 6 | [ ] |
| Multi-item support | Clickpath 7 | [ ] |
| Visual indicators | Clickpath 8 | [ ] |
| Authorization/RBAC | Clickpath 9 | [ ] |
| Terminal state protection | Clickpath 10 | [ ] |
| Partial allocation | Clickpath 11 | [ ] |
| Manual refresh | Clickpath 12 | [ ] |

---

## Notes

- All allocation operations should be **instant** (no page reload required)
- Error messages should be displayed in red Alert boxes
- Successful operations update the UI immediately (optimistic updates)
- WebSocket real-time updates are NOT implemented (future enhancement)
