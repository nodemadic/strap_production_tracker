# Data Models

## Workflow Step Resource Consumption Structure
[Source: architecture/data-models.md#workflow]

The existing `WorkflowStep` interface includes:
```typescript
interface WorkflowStep {
  id: string;
  order: number;
  name: string;
  type: 'Manual' | 'ResourceConsumption' | 'QualityGate' | 'PCBAssignment';
  requiredComponents: {
    componentId: string;
    quantity: number;
    consumeOnComplete: boolean;
  }[];
  estimatedDuration: number;
  instructions?: string;
  validationRules?: Record<string, any>;
}
```

**Extension needed for this story:**
- Add conditional consumption support (parameter-based, step-based)
- Add formula support for dynamic quantity calculations
- Add metadata for consumption tracking and reporting

## Component Model
[Source: architecture/data-models.md#component]

Components track inventory with:
- `currentStock: number` - Real-time inventory level
- `unitOfMeasure: string` - Unit for quantities (ea, meters, etc.)

## Inventory Adjustment Model
[Source: architecture/data-models.md#inventoryadjustment]

Inventory adjustments provide audit trail:
```typescript
interface InventoryAdjustment {
  id: string;
  componentId: string;
  adjustmentType: 'Increment' | 'Decrement' | 'Recount' | 'Consumption';
  previousQuantity: number;
  newQuantity: number;
  quantity: number;
  reason: string;
  relatedStrapId?: string;
  performedAt: Date;
  performedBy: string;
}
```

Use `adjustmentType: 'Consumption'` and include `relatedStrapId` for automatic consumption tracking.
