# Shared Type Definitions

[Source: packages/shared/src/types/workflow.ts]

**Add to shared types package:**

```typescript
// Validation Types
export interface ValidationError {
  type: 'error' | 'warning';
  code: string;
  message: string;
  stepIndex?: number;
  componentId?: string;
  details?: any;
}

export interface ValidationResult {
  success: boolean;
  errors: ValidationError[];
  warnings: ValidationError[];
  timestamp: Date;
  validationType: 'structure' | 'compatibility' | 'resources' | 'full';
}

// Dry-Run Types
export interface StepSnapshot {
  stepIndex: number;
  stepName: string;
  timestamp: Date;
  inventoryState: Record<string, number>;
  strapState: {
    currentStepIndex: number;
    status: string;
    components: any[];
    pcbAssigned: boolean;
  };
  performanceMetrics: {
    executionTime: number;
    complexityScore: number;
  };
}

export interface DryRunRequest {
  testData?: any;
  parameters?: Record<string, any>;
}

export interface DryRunResult {
  success: boolean;
  executionTrace: StepSnapshot[];
  totalExecutionTime: number;
  errors: string[];
  warnings: string[];
  performanceAnalysis: {
    bottlenecks: { stepIndex: number; reason: string; executionTime: number }[];
    estimatedTotalTime: number;
  };
}

// Test Data Generation Types
export interface TestDataRequest {
  scenario: 'normal' | 'edge-case' | 'error';
  parameters?: Record<string, any>;
}

export interface TestDataResult {
  components: Component[];
  strap: Partial<Strap>;
  parameters: Record<string, any>;
}

// Validation History Types
export interface ValidationHistoryEntry {
  id: string;
  workflowId: string;
  workflowVersion: number;
  validationType: string;
  result: 'passed' | 'failed' | 'warning';
  errorCount: number;
  warningCount: number;
  performedAt: Date;
  performedBy: string;
}
```

---
