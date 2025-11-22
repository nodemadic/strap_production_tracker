# Validation Results Storage (AC 7)

**Store in database for audit trail:**
- Workflow ID and version
- Validation timestamp
- Performed by user
- Validation result (passed/failed)
- Errors and warnings
- Dry-run execution logs (optional, can be large)
- Performance metrics

**Implementation Options:**
1. Add `workflow_validations` table to Prisma schema
2. Use JSONB field in workflows table for validation history
3. Store in separate audit log table

**Recommended Approach:** Add dedicated table for query performance and separation of concerns.

```prisma
model WorkflowValidation {
  id              String   @id @default(uuid())
  workflowId      String
  workflowVersion Int
  validationType  String   // "full", "dry-run", "compatibility"
  result          String   // "passed", "failed", "warning"
  errors          Json?    // Array of error messages
  warnings        Json?    // Array of warning messages
  executionLog    Json?    // Dry-run execution trace (optional)
  performanceMetrics Json? // Performance analysis results
  performedAt     DateTime @default(now())
  performedBy     String

  workflow        Workflow @relation(fields: [workflowId], references: [id])
  user            User     @relation(fields: [performedBy], references: [id])

  @@index([workflowId, validationType])
  @@index([performedAt])
}
```
