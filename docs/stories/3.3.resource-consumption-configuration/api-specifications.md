# API Specifications

## New Endpoints Required
[Source: architecture/api-specification.md]

1. **POST /workflows/:id/preview-consumption**
   - Request: `{ parameters?: Record<string, any> }` (for parameterized workflows)
   - Response: Total resource requirements with component breakdown
   - Purpose: AC 3 - Consumption preview

2. **POST /workflows/:id/validate-resources**
   - Request: Empty or with batch size parameter
   - Response: Availability status, available vs required quantities
   - Purpose: AC 4 - Bulk resource allocation check

3. **GET /workflows/:id/consumption-report**
   - Query params: `dateFrom`, `dateTo`, `componentId` (optional filters)
   - Response: Planned vs actual consumption with variance analysis
   - Purpose: AC 7 - Consumption reports

4. **Enhancement to existing endpoint: POST /straps/:uid/advance**
   - Add `consumptionOverride` parameter for AC 6
   - Structure: `{ componentId: string, actualQuantity: number, reason: string }[]`

## Existing Workflow Endpoints
[Source: architecture/api-specification.md]

- GET /workflows - List workflows
- POST /workflows - Create workflow
- POST /workflows/:id/validate - Validate workflow configuration

All endpoints require JWT authentication via Bearer token.
