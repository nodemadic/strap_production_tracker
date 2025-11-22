# Authorization and Access Control

[Source: architecture/backend-architecture.md#authentication-and-authorization]

**Who Can Validate Workflows:**
- **Engineers** - Can validate and test workflows
- **Admin** - Can validate and test workflows
- **Technicians** - Read-only access to validation results
- **OrderManagement** - Read-only access to validation results

**Implementation:**
- Use existing `authorize` middleware from `apps/api/src/middleware/auth.middleware.ts`
- Apply to validation endpoints: `authorize(['Engineer', 'Admin'])`

**Example Route Protection:**
```typescript
router.post(
  '/workflows/:id/validate',
  authenticate,
  authorize(['Engineer', 'Admin']),
  workflowController.validate
);

router.post(
  '/workflows/:id/dry-run',
  authenticate,
  authorize(['Engineer', 'Admin']),
  workflowController.dryRun
);

router.get(
  '/workflows/:id/validation-history',
  authenticate,
  authorize(['Engineer', 'Admin', 'Technician', 'OrderManagement']), // All can view
  workflowController.getValidationHistory
);
```
