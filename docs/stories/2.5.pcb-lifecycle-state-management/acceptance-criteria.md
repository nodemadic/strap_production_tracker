# Acceptance Criteria

1. PCB states implemented: unflashed, flashed, tested-pass, tested-fail, assigned, in-use, salvaged, quarantined
2. State transition rules enforced (e.g., can't assign failed PCB)
3. PCB history shows all state changes with timestamps and actors
4. Bulk state updates for batch operations (e.g., marking test results)
5. Warning system for reused PCBs shows previous strap assignment
6. Quarantine reasons tracked and searchable
7. API provides PCB state queries and transition validations
