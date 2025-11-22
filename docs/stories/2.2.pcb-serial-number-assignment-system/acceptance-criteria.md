# Acceptance Criteria

1. PCB flashing interface displays next sequential 6-digit serial number
2. User can accept suggested serial or manually enter different number
3. System validates serial number uniqueness before assignment
4. Serial number format enforced (exactly 6 digits, zero-padded)
5. Bulk serial assignment supported for batch flashing operations
6. PCB creation includes fields for: serial, firmware version, flash date, flashed by
7. API endpoint returns next available serial number instantly
