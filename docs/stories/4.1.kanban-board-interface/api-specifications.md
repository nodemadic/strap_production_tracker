# API Specifications

[Source: architecture/api-specification.md]

## New Endpoints for Story 4.1

1. **GET /straps/kanban/:workflowId**
   - Query params: `productLine`, `dateRange`, `assignedTo`, `status`
   - Response: `{ columns: Map<number, Strap[]>, workflow: Workflow }`
   - Purpose: AC 1, 2, 6 - Retrieve kanban board data with filtering
   - Authorization: All authenticated users

2. **POST /straps/:uid/move**
   - Request: `{ toStep: number, notes?: string }`
   - Response: `{ strap: Strap, requiresPCB?: boolean, availablePCBs?: PCB[] }`
   - Purpose: AC 3 - Move strap to different workflow step
   - Authorization: Technicians, Engineers, Admins

3. **GET /users/:id/preferences**
   - Response: `{ preferences: UserPreferences }`
   - Purpose: AC 7 - Load user board customization preferences
   - Authorization: User can only access own preferences

4. **PUT /users/:id/preferences**
   - Request: `{ preferences: UserPreferences }`
   - Response: `{ preferences: UserPreferences }`
   - Purpose: AC 7 - Save user board customization preferences
   - Authorization: User can only update own preferences

## Existing Endpoints (from Previous Stories)

- GET /straps - List straps with filtering (Story 3.1)
- POST /straps - Create new strap (Story 3.1)
- POST /straps/:uid/advance - Advance strap to next step (Story 3.1)
- GET /workflows/:id - Get workflow details (Story 3.1)

All endpoints require JWT authentication via Bearer token.
