# API Specifications

[Source: architecture/api-specification.md]

## New Endpoints for Story 3.4

1. **POST /workflows/:id/validate**
   - Request: Empty or with validation options
   - Response: ValidationResult with errors, warnings, compatibility issues
   - Purpose: AC 1, 6 - Comprehensive workflow validation

2. **POST /workflows/:id/dry-run**
   - Request: `{ testData?: any, parameters?: Record<string, any> }`
   - Response: DryRunResult with execution trace, state snapshots, performance metrics
   - Purpose: AC 2, 4, 5 - Simulated workflow execution

3. **POST /workflows/:id/generate-test-data**
   - Request: `{ scenario: 'normal' | 'edge-case' | 'error', parameters?: any }`
   - Response: Generated test data for workflow simulation
   - Purpose: AC 3 - Test data generation

4. **GET /workflows/:id/validation-history**
   - Query params: `limit`, `offset`, `status` (optional filters)
   - Response: Array of historical validation results
   - Purpose: AC 7 - Validation audit trail

## Existing Workflow Endpoint (from Story 3.1)
[Source: architecture/api-specification.md]

- POST /workflows/:id/validate - Already exists, will be enhanced

All endpoints require JWT authentication via Bearer token.
Authorization: Engineers and Admins only for validation operations.
