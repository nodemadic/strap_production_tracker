# Data Models

[Source: architecture/data-models.md#workflow]

## Workflow Model
```typescript
interface Workflow {
  id: string;
  name: string;
  version: number;
  productLine: 'Respiration' | 'Blast' | 'Internal';
  description: string;
  steps: WorkflowStep[];
  isActive: boolean;
  isDefault: boolean;
  createdAt: Date;
  createdBy: string;
  updatedAt: Date;
}

interface WorkflowStep {
  id: string;
  order: number;
  name: string;
  type: 'Manual' | 'ResourceConsumption' | 'QualityGate' | 'PCBAssignment';
  requiredComponents: {
    componentId: string;
    quantity: number | string;  // Can be formula from Story 3.3
    consumeOnComplete: boolean;
  }[];
  estimatedDuration: number;
  instructions?: string;
  validationRules?: Record<string, any>;
}
```

## Component Model
[Source: architecture/data-models.md#component]

```typescript
interface Component {
  id: string;
  sku: string;
  name: string;
  category: {
    type: 'Enclosure' | 'PCB' | 'Fiber' | 'Material' | 'Other';
    subCategory?: string;
  };
  unitOfMeasure: string;
  currentStock: number;
  reorderThreshold: number;
  compatibilityRules: Record<string, boolean>;
  isActive: boolean;
}
```

## Component Compatibility Matrix (from Story 2.4)
[Source: architecture/database-schema.md#component-compatibility]

Component compatibility is stored in the `component_compatibility` table:
```sql
CREATE TABLE component_compatibility (
    id UUID PRIMARY KEY,
    component_a_id UUID REFERENCES components(id),
    component_b_id UUID REFERENCES components(id),
    is_compatible BOOLEAN NOT NULL DEFAULT false,
    notes TEXT,
    created_at TIMESTAMPTZ,
    created_by UUID REFERENCES users(id),
    UNIQUE(component_a_id, component_b_id)
);
```
