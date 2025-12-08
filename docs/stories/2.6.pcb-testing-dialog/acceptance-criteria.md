# Acceptance Criteria

1. Clicking on a PCB row in PCB Inventory opens a PCB Testing Dialog
2. PCB Testing Dialog displays PCB details (serial number, component, firmware version, current status)
3. Dialog shows "Test Passed" and "Test Failed" buttons for PCBs in Flashed status with Pending test status
4. "Test Passed" transitions PCB status to Available and testStatus to Pass
5. "Test Failed" transitions PCB status to Failed and testStatus to Fail
6. When a PCB is flashed, it defaults to Flashed status with Pending test status
7. Each PCB row has an action menu (icon button) that opens a status management dialog
8. Status management dialog allows changing PCB status (with valid transitions only)
9. Status management dialog allows changing test status independently
10. All status changes are recorded in PCB history with timestamp and user
11. UI refreshes to show updated status after any change
12. Appropriate error messages shown for invalid state transitions
