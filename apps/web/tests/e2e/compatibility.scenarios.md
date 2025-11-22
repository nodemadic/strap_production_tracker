# E2E Test Scenarios for Compatibility Matrix
## Story 2.4: Component Compatibility Matrix

This document outlines E2E test scenarios to be implemented when Playwright is configured.

## Test Scenarios

### Scenario 1: Create Single Compatibility Rule via UI (AC #1)
**User Story:** As an engineer, I can create a single compatibility rule through the matrix UI.

**Steps:**
1. Navigate to `/inventory/compatibility`
2. Click "Create Rule" button
3. Select "Component A" from dropdown (e.g., ENC-D100)
4. Select "Component B" from dropdown (e.g., PCB-M200)
5. Toggle compatibility to "Compatible"
6. Add notes: "Tested and verified compatible"
7. Click "Create Rule" button
8. Verify success message appears
9. Verify matrix cell shows green (compatible) color
10. Hover over cell and verify tooltip shows rule details

**Expected Result:** Rule is created and matrix updates with green cell indicating compatibility.

---

### Scenario 2: Fail-Safe Default Incompatible (AC #2)
**User Story:** As a system, I ensure all undefined component pairs are treated as incompatible by default.

**Steps:**
1. Navigate to `/inventory/compatibility`
2. Click "Create Rule" button
3. Select "Component A" from dropdown
4. Select "Component B" from dropdown
5. Verify compatibility toggle shows "Incompatible" by default
6. Do NOT toggle compatibility (leave as incompatible)
7. Click "Create Rule" button
8. Verify matrix cell shows red (incompatible) color

**Expected Result:** New rule defaults to incompatible, ensuring fail-safe behavior.

---

### Scenario 3: Bulk Rule Creation for Category (AC #3)
**User Story:** As an engineer, I can bulk create compatibility rules for all components in a category.

**Steps:**
1. Navigate to `/inventory/compatibility`
2. Click "Bulk Create Rules" button
3. Select category: "Enclosure"
4. Optionally select sub-category: "D-Series"
5. Verify component count displays (e.g., "Found 5 components")
6. Search and select target component: "PCB-M200"
7. Toggle compatibility to "Compatible"
8. Click "Preview" button
9. Verify preview shows all component pairs (e.g., "5 rules will be created")
10. Click "Create 5 Rules" button
11. Verify success message: "Successfully created 5 compatibility rules!"
12. Close dialog and verify matrix updated with new rules

**Expected Result:** Bulk rules created efficiently for entire category.

---

### Scenario 4: Compatibility Validation During Workflow (AC #4)
**User Story:** As a system, I validate component compatibility before allowing production workflows.

**Steps:**
1. Create incompatible rule: ENC-D100 ↔ PCB-M200 = Incompatible
2. Navigate to production workflow page
3. Attempt to create workflow with ENC-D100 and PCB-M200
4. Verify validation error appears
5. Verify error message lists incompatible pairs
6. Update compatibility rule to Compatible
7. Retry workflow creation
8. Verify workflow creation succeeds

**Expected Result:** Incompatible components are prevented from being used together in workflows.

---

### Scenario 5: Matrix Visualization Updates (AC #5)
**User Story:** As an engineer, I can visualize all component compatibility rules in a matrix grid.

**Steps:**
1. Navigate to `/inventory/compatibility`
2. Verify matrix grid displays with:
   - Component SKUs on X and Y axes
   - Color-coded cells (green/red/gray)
3. Verify diagonal cells are gray (self-compatibility)
4. Click filter dropdown and select "Enclosure" category
5. Verify matrix filters to show only Enclosure components
6. Enter "D100" in search field
7. Verify matrix filters to show only matching components
8. Click a gray (undefined) cell
9. Verify cell becomes green (or opens create dialog)
10. Hover over colored cell
11. Verify tooltip displays:
    - Compatibility status
    - Effective date (if set)
    - Expiry date (if set)
    - Notes

**Expected Result:** Matrix provides clear, interactive visualization of all compatibility rules.

---

### Scenario 6: Effective Date Management (AC #6)
**User Story:** As an engineer, I can set effective dates for phased compatibility changes.

**Steps:**
1. Navigate to `/inventory/compatibility`
2. Click "Create Rule" button
3. Select components: ENC-D100 ↔ PCB-M300
4. Set compatibility: Compatible
5. Set effective date: Tomorrow's date
6. Click "Create Rule"
7. Verify matrix cell shows blue (future rule)
8. Hover over cell and verify tooltip shows "Future: Effective [date]"
9. Edit rule and change effective date to yesterday
10. Set expiry date to today
11. Save rule
12. Verify matrix cell shows orange (expired)

**Expected Result:** Time-based compatibility rules are properly displayed and enforced.

---

### Scenario 7: Import/Export Workflow (AC #7)
**User Story:** As an engineer, I can export and import compatibility rules for backup and bulk updates.

**Steps:**
1. Navigate to `/inventory/compatibility`
2. Create 3 test compatibility rules
3. Click "Import / Export" tab
4. Select export format: JSON
5. Click "Export" button
6. Verify file downloads: `compatibility-rules-YYYY-MM-DD.json`
7. Open file and verify contains 3 rules with correct data
8. Delete 1 rule from matrix
9. Click "Select File to Import"
10. Choose the exported JSON file
11. Verify import preview dialog shows 3 rules
12. Verify preview highlights 1 duplicate (will be skipped)
13. Uncheck "Overwrite existing rules"
14. Click "Import 3 Rules"
15. Verify import result: "Imported: 1, Skipped: 2"
16. Verify deleted rule is restored

**Expected Result:** Rules can be exported and imported seamlessly with duplicate detection.

**CSV Export Test:**
1. Select export format: CSV
2. Export rules
3. Open CSV in spreadsheet
4. Verify columns: componentASku, componentBSku, isCompatible, notes, effectiveDate, expiryDate
5. Edit CSV to add new rule
6. Import modified CSV
7. Verify new rule appears in matrix

---

### Scenario 8: Role-Based Access Control
**User Story:** As a system, I enforce role-based permissions for compatibility rule management.

**Steps:**
1. Log in as Technician
2. Navigate to `/inventory/compatibility`
3. Verify matrix is visible (read access)
4. Verify "Create Rule" button is disabled or hidden
5. Verify "Bulk Create" button is disabled or hidden
6. Attempt to click matrix cell
7. Verify action is blocked or shows permission error
8. Log out and log in as Engineer
9. Verify "Create Rule" and "Bulk Create" buttons are enabled
10. Create a test rule successfully
11. Log out and log in as Admin
12. Verify full access to all features

**Expected Result:** Only Engineers and Admins can create/modify rules; Technicians have read-only access.

---

### Scenario 9: Matrix Cell Interaction and Optimistic Updates
**User Story:** As an engineer, I experience responsive UI with optimistic updates.

**Steps:**
1. Navigate to `/inventory/compatibility`
2. Click an undefined (gray) matrix cell
3. Verify cell immediately turns green (optimistic update)
4. Simulate network delay (via dev tools)
5. If API fails, verify cell reverts to gray
6. If API succeeds, verify cell remains green
7. Click a green (compatible) cell
8. Verify cell immediately turns red (optimistic toggle)
9. Verify API call updates the rule's isCompatible field

**Expected Result:** UI feels responsive with immediate feedback, reverting only on error.

---

### Scenario 10: Validation and Error Handling
**User Story:** As an engineer, I receive clear error messages for invalid operations.

**Steps:**
1. Navigate to `/inventory/compatibility`
2. Click "Create Rule"
3. Select Component A: ENC-D100
4. Select Component B: ENC-D100 (same component)
5. Attempt to save
6. Verify error: "Components must be different"
7. Change Component B to PCB-M200
8. Set effective date: Tomorrow
9. Set expiry date: Today (before effective date)
10. Attempt to save
11. Verify error: "Expiry date must be after effective date"
12. Fix dates
13. Save successfully

**Expected Result:** Validation prevents invalid data entry with clear error messages.

---

## Test Data Requirements

Create test components in these categories:
- **Enclosures:** ENC-D100, ENC-D101, ENC-D102 (D-Series), ENC-E200 (E-Series)
- **PCBs:** PCB-M200, PCB-M201, PCB-M202 (M-Series), PCB-V300 (V-Series)
- **Power Supplies:** PSU-12V, PSU-24V, PSU-48V
- **Cables:** CBL-001, CBL-002, CBL-003
- **Connectors:** CON-USB, CON-HDMI, CON-RJ45

## Performance Test Scenarios

### Large Matrix Performance
**Steps:**
1. Create 100 components (10 per category)
2. Navigate to compatibility matrix
3. Verify matrix renders within 2 seconds
4. Verify scrolling is smooth
5. Verify filtering is responsive
6. Create 500 compatibility rules via import
7. Verify matrix updates within 3 seconds

**Expected Result:** Matrix remains performant with large datasets.

---

## Accessibility Test Scenarios

### Keyboard Navigation
**Steps:**
1. Navigate to compatibility matrix using only keyboard
2. Tab through filter controls
3. Use arrow keys in matrix grid
4. Press Enter to select cell
5. Tab through rule creation dialog
6. Complete rule creation using only keyboard

**Expected Result:** All features are fully accessible via keyboard.

### Screen Reader Compatibility
**Steps:**
1. Enable screen reader
2. Navigate to compatibility matrix
3. Verify component labels are read correctly
4. Verify cell status (compatible/incompatible) is announced
5. Verify form labels are associated correctly

**Expected Result:** All content is accessible to screen readers.

---

## Cross-Browser Test Matrix

Test all scenarios in:
- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

---

## Mobile Responsiveness

Test matrix display on:
- Desktop (1920x1080)
- Tablet (768x1024)
- Mobile (375x667)

Verify:
- Matrix scrolls horizontally on small screens
- Touch interactions work correctly
- Dialogs display properly on mobile

---

## Notes for Playwright Implementation

When implementing these tests:

1. **Setup:**
   - Use `test.beforeEach()` to seed database with test components
   - Use `test.afterEach()` to clean up created rules
   - Create reusable page objects for matrix and dialogs

2. **Locators:**
   - Use `data-testid` attributes for critical elements
   - Use `getByRole()` for semantic elements
   - Use `getByLabelText()` for form fields

3. **Assertions:**
   - Use visual regression testing for matrix rendering
   - Assert on API responses for data verification
   - Use `expect(locator).toBeVisible()` for UI state

4. **Best Practices:**
   - Run tests in parallel where possible
   - Use fixtures for common test data
   - Implement retry logic for flaky network calls
   - Capture screenshots on failure

---

## Estimated Test Execution Time

- Scenario 1-10: ~20 minutes (sequential)
- Performance tests: ~5 minutes
- Accessibility tests: ~10 minutes
- Cross-browser: ~40 minutes (parallel)
- **Total:** ~75 minutes for full E2E suite

---

## Priority Order for Implementation

1. **P0 (Critical):** Scenarios 1, 2, 3, 5 (Core functionality)
2. **P1 (High):** Scenarios 4, 6, 7 (Key features)
3. **P2 (Medium):** Scenarios 8, 9 (Security and UX)
4. **P3 (Low):** Scenario 10, Performance, Accessibility (Polish)
