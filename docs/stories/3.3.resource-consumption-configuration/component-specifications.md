# Component Specifications

## Backend Service Architecture
[Source: architecture/backend-architecture.md]

**File Locations:**
- Controllers: `apps/api/src/controllers/workflow.controller.ts`
- Services: `apps/api/src/services/workflow.service.ts`, create new `apps/api/src/services/workflow-validation.service.ts`
- Routes: `apps/api/src/routes/v1/workflow.routes.ts`
- Schemas: `apps/api/src/schemas/workflow.schema.ts` (for Zod validation)

**Service Layer Pattern:**
- Controllers handle HTTP request/response
- Services contain business logic
- Use dependency injection for service composition
- Return typed responses, throw `AppError` for error conditions

**Transaction Support:**
Consumption operations must use Prisma transactions for atomicity:
```typescript
await prisma.$transaction(async (tx) => {
  // Consumption logic here
});
```

## Frontend Component Architecture
[Source: architecture/frontend-architecture.md, architecture/components.md]

**File Locations:**
- Components: `apps/web/src/components/workflow/`
- Pages: `apps/web/src/pages/Workflows/`
- Services: `apps/web/src/services/api/workflowService.ts`
- Stores: `apps/web/src/stores/workflowStore.ts`

**Component Organization:**
- Use functional components with TypeScript
- Use Material-UI (MUI) for UI components
- Use React Hook Form for form handling with validation
- Use Zustand for state management

**State Management Pattern:**
[Source: architecture/frontend-architecture.md#state-management-architecture]
- Use Zustand with immer middleware for state updates
- Use subscribeWithSelector for reactive updates
- Optimistic updates for better UX, with server reconciliation

## Workflow Builder Integration
[Source: architecture/components.md#frontend-components]

The Workflow Builder Canvas component should integrate resource consumption configuration:
- Add resource consumption tab/section to step configuration panel
- Display consumption preview in real-time as steps are configured
- Validate resources before workflow save/publish
