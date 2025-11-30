# Manual Testing Clickpath - Story 5.5: Workflow Versioning and Copying

## Prerequisites
- Application running locally (web: http://localhost:5173, api: http://localhost:3001)
- Logged in as Engineer or Admin user
- At least one existing workflow in the system

---

## Test Case 1: Copy Workflow (AC #4, #5)

### 1.1 Copy from Workflow List
1. Navigate to **Workflows** page
2. Locate an existing workflow in the list
3. Click the **Copy** icon/button on the workflow row
4. **Expected**: Copy Workflow dialog opens

### 1.2 Copy Dialog Validation
1. In the Copy Workflow dialog:
   - Leave the "New Workflow Name" field empty
   - Click **Copy**
2. **Expected**: Validation error appears - name is required

### 1.3 Duplicate Name Prevention
1. Enter a name that matches an existing workflow
2. Click **Copy**
3. **Expected**: Error message "Workflow with name 'X' already exists"

### 1.4 Successful Copy
1. Enter a unique name (e.g., "Test Copy - [timestamp]")
2. Optionally select a different Product Line
3. Click **Copy**
4. **Expected**:
   - Success notification appears
   - New workflow appears in the list
   - New workflow has:
     - Version: 1
     - Status: Draft
     - Description: "Copied from [original name] v[version]"

### 1.5 Verify Deep Copy
1. Open the copied workflow
2. Navigate through Steps, Configuration, Tags
3. **Expected**: All data from original workflow is present
4. Modify a step in the copy
5. Open the original workflow
6. **Expected**: Original workflow is unchanged (independent copy)

---

## Test Case 2: Version on Update - Draft Workflow (AC #1)

### 2.1 Update Draft In-Place
1. Create a new workflow or find a Draft workflow
2. Click **Edit** to modify the workflow
3. Change the description or add a step
4. Click **Save**
5. **Expected**:
   - Same workflow ID is maintained
   - Version number remains the same
   - Changes are saved in place

---

## Test Case 3: Version on Update - Published Workflow (AC #1)

### 3.1 Publish a Workflow
1. Create or find a Draft workflow
2. Click **Publish**
3. **Expected**: Workflow status changes to "Published"

### 3.2 Update Published Creates New Version
1. With a Published workflow selected, click **Edit**
2. Make any change (e.g., update description)
3. Click **Save**
4. **Expected**:
   - New workflow record is created with:
     - New ID
     - Version incremented (e.g., v1 → v2)
     - Status: Draft
   - Original workflow is now:
     - Status: Archived
     - Not shown in default list view

### 3.3 Verify Original Archived
1. Enable "Show Archived" filter (if available)
2. Find the original workflow
3. **Expected**: Status shows "Archived"
4. Attempt to edit the archived workflow
5. **Expected**: Edit is blocked or shows error "Workflow is archived"

---

## Test Case 4: Version History Panel (AC #6)

### 4.1 View Version History
1. Open a workflow that has multiple versions
2. Locate the Version History section/panel
3. **Expected**: Panel shows:
   - List of all versions
   - Version number for each
   - Status indicator (Draft/Published/Archived)
   - Created date
   - Updated date
   - Updated by (user name)
   - Change summary

### 4.2 Version Status Icons
1. In Version History panel, observe status indicators
2. **Expected**:
   - Draft: Appropriate icon/color
   - Published: Appropriate icon/color
   - Archived: Appropriate icon/color (grayed out)

### 4.3 Change Summary Display
1. Observe change summary for each version
2. **Expected**:
   - Copy: "Copied from [name] v[version]"
   - Draft: "Draft - pending publication"
   - Published: "Published on [date]"
   - Archived: "Archived (superseded by v[X])"

---

## Test Case 5: Version Comparison (AC #7)

### 5.1 Access Comparison View
1. In Version History panel, click **Compare** button
2. **Expected**: Comparison view opens with version selectors

### 5.2 Select Versions to Compare
1. Select two different versions from dropdowns
2. Click **Compare** (if not auto-loading)
3. **Expected**: Side-by-side comparison appears

### 5.3 View Step Differences
1. Scroll to Steps section in comparison
2. **Expected**:
   - Added steps: Highlighted in green
   - Removed steps: Highlighted in red
   - Modified steps: Highlighted in yellow/amber
   - Each change shows old value → new value

### 5.4 View Tag Differences
1. Locate Tags section in comparison
2. **Expected**:
   - Added tags highlighted
   - Removed tags highlighted

### 5.5 View Configuration Differences
1. Locate Configuration section
2. **Expected**: Changes in size configuration or other settings shown

### 5.6 Summary Statistics
1. Observe the comparison summary
2. **Expected**: Shows counts for:
   - Total changes
   - Added items
   - Removed items
   - Modified items

---

## Test Case 6: In-Progress Strap Isolation (AC #2, #3)

### 6.1 Verify Snapshot Protection
1. Create a strap using a Published workflow
2. Start the strap (move past first step)
3. Update the Published workflow (creating new version)
4. Return to the in-progress strap
5. **Expected**:
   - Strap continues with original workflow steps
   - Strap's workflowSnapshot field contains original workflow data
   - Changes to new workflow version do not affect strap

---

## Test Results Checklist

| Test Case | Pass | Fail | Notes |
|-----------|------|------|-------|
| 1.1 Copy from Workflow List | ☐ | ☐ | |
| 1.2 Copy Dialog Validation | ☐ | ☐ | |
| 1.3 Duplicate Name Prevention | ☐ | ☐ | |
| 1.4 Successful Copy | ☐ | ☐ | |
| 1.5 Verify Deep Copy | ☐ | ☐ | |
| 2.1 Update Draft In-Place | ☐ | ☐ | |
| 3.1 Publish a Workflow | ☐ | ☐ | |
| 3.2 Update Published Creates New Version | ☐ | ☐ | |
| 3.3 Verify Original Archived | ☐ | ☐ | |
| 4.1 View Version History | ☐ | ☐ | |
| 4.2 Version Status Icons | ☐ | ☐ | |
| 4.3 Change Summary Display | ☐ | ☐ | |
| 5.1 Access Comparison View | ☐ | ☐ | |
| 5.2 Select Versions to Compare | ☐ | ☐ | |
| 5.3 View Step Differences | ☐ | ☐ | |
| 5.4 View Tag Differences | ☐ | ☐ | |
| 5.5 View Configuration Differences | ☐ | ☐ | |
| 5.6 Summary Statistics | ☐ | ☐ | |
| 6.1 Verify Snapshot Protection | ☐ | ☐ | |

---

## Tester Sign-off

- **Tester Name**: _______________
- **Date**: _______________
- **Environment**: _______________
- **Overall Result**: ☐ PASS | ☐ FAIL
- **Notes**:


