# Test Data Examples

**Formula Evaluation Test Cases:**
```typescript
describe('Formula Evaluation', () => {
  it('should evaluate simple arithmetic', () => {
    expect(evaluateFormula('quantity * 2', { quantity: 5 })).toBe(10);
    expect(evaluateFormula('length * 0.5', { length: 10 })).toBe(5);
  });

  it('should evaluate with math functions', () => {
    expect(evaluateFormula('max(quantity, 10)', { quantity: 5 })).toBe(10);
    expect(evaluateFormula('round(length * 1.5)', { length: 3.3 })).toBe(5);
  });

  it('should handle step references', () => {
    const context = {
      step: [
        { output: { pieces: 10 } },
        { output: { length: 2.5 } }
      ]
    };
    expect(evaluateFormula('step[0].output.pieces + 5', context)).toBe(15);
  });

  it('should throw error for invalid syntax', () => {
    expect(() => evaluateFormula('quantity **', { quantity: 5 }))
      .toThrow('Invalid formula');
  });

  it('should handle division by zero gracefully', () => {
    expect(evaluateFormula('10 / 0', {})).toBe(Infinity);
  });

  it('should handle missing variables', () => {
    expect(() => evaluateFormula('unknownVar * 2', {}))
      .toThrow();
  });
});
```

**Conditional Logic Test Cases:**
```typescript
describe('Conditional Consumption', () => {
  it('should evaluate parameter-based conditions', () => {
    expect(shouldConsumeComponent(
      'productLine == "Respiration"',
      { productLine: 'Respiration' }
    )).toBe(true);

    expect(shouldConsumeComponent(
      'quantity > 10',
      { quantity: 15 }
    )).toBe(true);

    expect(shouldConsumeComponent(
      'quantity > 10',
      { quantity: 5 }
    )).toBe(false);
  });

  it('should evaluate step-based conditions', () => {
    const context = {
      step: [
        { status: 'Pass', pcbAssigned: true },
        { status: 'Fail', pcbAssigned: false }
      ]
    };

    expect(shouldConsumeComponent('step[0].status == "Pass"', context)).toBe(true);
    expect(shouldConsumeComponent('step[0].pcbAssigned', context)).toBe(true);
    expect(shouldConsumeComponent('step[1].pcbAssigned', context)).toBe(false);
  });

  it('should handle complex logical expressions', () => {
    expect(shouldConsumeComponent(
      'quantity > 10 and productLine == "Blast"',
      { quantity: 15, productLine: 'Blast' }
    )).toBe(true);

    expect(shouldConsumeComponent(
      'quantity < 5 or length >= 2.5',
      { quantity: 10, length: 3.0 }
    )).toBe(true);
  });

  it('should default to false for invalid conditions', () => {
    expect(shouldConsumeComponent('invalid ** syntax', {})).toBe(false);
  });
});
```

**Consumption Preview Test Data:**
```typescript
const testWorkflow = {
  id: 'workflow-1',
  steps: [
    {
      id: 'step-1',
      requiredComponents: [
        { componentId: 'comp-1', quantity: 2, consumeOnComplete: true },
        { componentId: 'comp-2', quantity: 5, consumeOnComplete: true }
      ]
    },
    {
      id: 'step-2',
      requiredComponents: [
        {
          componentId: 'comp-3',
          quantity: 'length * 0.5',  // Formula
          consumeOnComplete: true
        }
      ],
      conditionalComponents: [
        {
          condition: 'productLine == "Respiration"',
          componentId: 'comp-4',
          quantity: 1
        }
      ]
    }
  ]
};

const testParameters = {
  productLine: 'Respiration',
  length: 10
};

// Expected preview result:
// comp-1: 2 units
// comp-2: 5 units
// comp-3: 5 units (10 * 0.5)
// comp-4: 1 unit (condition matches)
```

**Consumption Override Test Data:**
```typescript
const overrideTestCase = {
  strapUid: 'STR-2024-001',
  plannedConsumption: [
    { componentId: 'comp-1', quantity: 5 }
  ],
  override: {
    componentId: 'comp-1',
    actualQuantity: 6,  // Used more than planned
    reason: 'Material waste during cutting'
  },
  expectedInventoryAdjustment: {
    adjustmentType: 'Consumption',
    previousQuantity: 100,
    newQuantity: 94,  // 100 - 6
    quantity: -6,
    reason: 'Consumption override: Material waste during cutting',
    relatedStrapId: 'STR-2024-001'
  }
};
```

---
