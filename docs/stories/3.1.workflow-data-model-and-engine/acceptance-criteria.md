# Acceptance Criteria

1. Workflow schema supports steps, transitions, resource consumption, and validation rules
2. Step types implemented: manual action, resource consumption, quality gate, PCB assignment
3. Workflow versioning tracks changes without affecting in-progress straps
4. State machine enforces valid step transitions and prevents skipping
5. Resource consumption calculations accurate for partial/complete steps
6. Workflow templates support parameterization (e.g., quantity variables)
7. API provides workflow execution with transaction support for inventory updates
