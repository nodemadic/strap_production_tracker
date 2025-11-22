# Authorization and Access Control

**Role-Based Access for Resource Consumption Configuration:**

Since this is an internal application with trusted users, authorization is simple:

**Who Can Configure Consumption Rules:**
- **Engineers** - Can create and modify workflow consumption configuration
- **Admin** - Can create and modify workflow consumption configuration
- **Technicians** - Read-only access to view consumption configuration
- **OrderManagement** - Read-only access to view consumption configuration

**Who Can Override Consumption:**
- **Technicians** - Can override actual consumption during production (with reason required)
- **Engineers** - Can override actual consumption during production (with reason required)
- **Admin** - Can override actual consumption during production (with reason required)
- **OrderManagement** - Cannot override consumption

**Implementation:**
- Use existing `authorize` middleware from `apps/api/src/middleware/auth.middleware.ts`
- Apply to workflow configuration endpoints: `authorize(['Engineer', 'Admin'])`
- Apply to consumption override: `authorize(['Technician', 'Engineer', 'Admin'])`

**Example Route Protection:**
```typescript
router.post(
  '/workflows/:id/preview-consumption',
  authenticate,
  authorize(['Engineer', 'Technician', 'Admin', 'OrderManagement']), // All can preview
  workflowController.previewConsumption
);

router.post(
  '/workflows',
  authenticate,
  authorize(['Engineer', 'Admin']), // Only Engineers/Admins can create workflows
  workflowController.create
);
```

**Audit Trail:**
- All consumption overrides logged with userId in inventory adjustments
- Change log tracks who modified workflow consumption configuration
