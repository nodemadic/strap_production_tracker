# API Type Definitions

**New Endpoint Request/Response Types:**

Add to `packages/shared/src/types/workflow.ts`:

```typescript
// Preview Consumption Request/Response
export interface PreviewConsumptionRequest {
  parameters?: Record<string, any>;  // For parameterized workflows
}

export interface ComponentConsumption {
  componentId: string;
  componentName: string;
  componentSku: string;
  plannedQuantity: number;
  availableStock: number;
  sufficient: boolean;
  stepIndex: number;
  stepName: string;
}

export interface PreviewConsumptionResponse {
  totalComponents: ComponentConsumption[];
  hasSufficientInventory: boolean;
  insufficientComponents: string[];  // Component IDs
}

// Validate Resources Request/Response
export interface ValidateResourcesRequest {
  batchSize?: number;  // Optional: validate for multiple straps
}

export interface ValidateResourcesResponse {
  available: boolean;
  components: Array<{
    componentId: string;
    required: number;
    available: number;
    shortfall: number;
  }>;
  maxBatchSize: number;  // How many straps can be made with current inventory
}

// Consumption Report Response
export interface ConsumptionReportRequest {
  dateFrom?: string;  // ISO date
  dateTo?: string;    // ISO date
  componentId?: string;
  strapUid?: string;
}

export interface ConsumptionReportEntry {
  componentId: string;
  componentName: string;
  plannedQuantity: number;
  actualQuantity: number;
  variance: number;
  variancePercent: number;
  strapCount: number;
}

export interface ConsumptionReportResponse {
  summary: {
    totalPlanned: number;
    totalActual: number;
    overallVariancePercent: number;
  };
  byComponent: ConsumptionReportEntry[];
  timeline?: Array<{
    date: string;
    planned: number;
    actual: number;
  }>;
}

// Consumption Override
export interface ConsumptionOverride {
  componentId: string;
  actualQuantity: number;
  reason: string;
}

// Update existing AdvanceStrapRequest
export interface AdvanceStrapRequest {
  notes?: string;
  consumptionOverrides?: ConsumptionOverride[];
}
```

---
