# Backend Service Architecture

[Source: architecture/backend-architecture.md]

## File Locations

**Services:**
- `apps/api/src/services/workflow-validation.service.ts` (EXISTS from Story 3.3, EXTEND with new validation types)
- `apps/api/src/services/workflow-test-data.service.ts` (CREATE)

**Controllers:**
- `apps/api/src/controllers/workflow.controller.ts` (UPDATE)

**Routes:**
- `apps/api/src/routes/v1/workflow.routes.ts` (UPDATE)

**Schemas:**
- `apps/api/src/schemas/workflow.schema.ts` (UPDATE)

**Database:**
- Prisma schema update for validation results storage

## Service Layer Pattern
[Source: architecture/backend-architecture.md#service-architecture]

- Controllers handle HTTP request/response
- Services contain business logic
- Use dependency injection for service composition
- Return typed responses, throw `AppError` for error conditions
- Use Prisma transactions for atomic operations

**Transaction Support Example:**
```typescript
await prisma.$transaction(async (tx) => {
  // Dry-run logic without commits
  // Read-only operations for simulation
});
```

## Validation Service Enhancement

The workflow-validation.service.ts already exists from Story 3.3 with:
- Consumption preview calculation
- Formula evaluation
- Conditional consumption validation

**Add to existing service:**
- Circular dependency detection
- Missing resource validation
- Component compatibility validation
- Dry-run execution engine
- Performance analysis
