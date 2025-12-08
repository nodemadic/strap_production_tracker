# Testing

## Unit Tests

### Frontend Components
| Test File | Coverage Target |
|-----------|-----------------|
| `apps/web/tests/unit/components/pcb/PCBTestingDialog.test.tsx` | Dialog rendering, button actions, API calls |
| `apps/web/tests/unit/components/pcb/PCBStatusDialog.test.tsx` | Status dropdown, form submission |

### Test Cases - PCBTestingDialog
1. Renders PCB details (serial number, component, firmware, status)
2. Shows "Test Passed" and "Test Failed" buttons
3. Buttons enabled only when PCB is Flashed + Pending
4. Clicking "Test Passed" calls API with correct parameters
5. Clicking "Test Failed" calls API with correct parameters
6. Shows loading spinner during API call
7. Shows error message on API failure
8. Closes dialog and triggers refresh on success

### Test Cases - PCBStatusDialog
1. Renders current PCB status and test status
2. Status dropdown shows only valid transition options
3. Test status dropdown shows Pending, Pass, Fail options
4. Submit button calls API with selected values
5. Shows success message on API success
6. Shows error message on invalid transition

## Integration Tests

### API Endpoints
| Test File | Coverage Target |
|-----------|-----------------|
| `apps/api/tests/integration/api/pcb-lifecycle.test.ts` | Test result recording endpoint |

### Test Cases - Test Result API
1. Pass result: Flashed → Available, testStatus → Pass
2. Fail result: Flashed → Failed, testStatus → Fail
3. Sets testedAt timestamp
4. Sets testedBy to current user
5. Creates history entry with test result
6. Returns 400 if PCB not in Flashed state
7. Returns 400 if testStatus not Pending
8. Returns 401 if not authenticated
9. Returns 403 if not authorized (role check)

## Manual Testing

### PCB Testing Dialog Flow
1. Navigate to Components > PCB Inventory
2. Click on a PCB row with status "Flashed" and test status "Pending"
3. Verify dialog opens showing PCB details
4. Click "Test Passed" button
5. Verify dialog closes and table refreshes
6. Verify PCB now shows status "Available" and test status "Pass"

### PCB Testing - Fail Flow
1. Navigate to PCB Inventory
2. Click on a Flashed + Pending PCB
3. Click "Test Failed" button
4. Verify PCB now shows status "Failed" and test status "Fail"

### Action Menu Flow
1. Navigate to PCB Inventory
2. Click the action menu icon on any PCB row
3. Select "Change Status"
4. Verify status dialog opens
5. Change status using dropdown (valid transition only)
6. Click Submit
7. Verify status updates in table

### Edge Cases
1. Try to test a PCB that's already Available - buttons should be disabled
2. Try to test a PCB that's Failed - buttons should be disabled
3. Try invalid status transition - should show error
4. Rapid clicking buttons - should handle gracefully (loading state)
