# Dry-Run Execution Requirements (AC 2, 4)

**Dry-run must:**
- Execute workflow steps WITHOUT database commits
- Simulate inventory consumption (track virtual inventory levels)
- Simulate PCB assignment (track virtual PCB states)
- Track state changes at each step with timestamps
- Evaluate formulas and conditional logic (from Story 3.3)
- Return execution trace with state snapshots

**Implementation Approach:**
- Use in-memory state management (no database writes)
- Or use Prisma transactions with explicit rollback
- Capture detailed execution log for debugging

**State Snapshot Structure:**
```typescript
interface StepSnapshot {
  stepIndex: number;
  stepName: string;
  timestamp: Date;
  inventoryState: Record<string, number>;  // componentId -> quantity
  strapState: {
    currentStepIndex: number;
    status: string;
    components: any[];
    pcbAssigned: boolean;
  };
  performanceMetrics: {
    executionTime: number;  // milliseconds
    complexityScore: number;
  };
}

interface DryRunResult {
  success: boolean;
  executionTrace: StepSnapshot[];
  totalExecutionTime: number;
  errors: string[];
  warnings: string[];
  performanceAnalysis: {
    bottlenecks: { stepIndex: number; reason: string }[];
    estimatedTotalTime: number;
  };
}
```
