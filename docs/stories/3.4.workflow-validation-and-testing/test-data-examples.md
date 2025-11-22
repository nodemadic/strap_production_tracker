# Test Data Examples

## Circular Dependency Test Cases

```typescript
describe('Circular Dependency Detection', () => {
  it('should detect direct circular dependency', () => {
    const workflow = {
      steps: [
        { id: 'step1', order: 0, validationRules: { requiresStep: 'step2' } },
        { id: 'step2', order: 1, validationRules: { requiresStep: 'step1' } }
      ]
    };

    const errors = detectCircularDependencies(workflow);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('Circular dependency');
  });

  it('should detect indirect circular dependency', () => {
    const workflow = {
      steps: [
        { id: 'step1', order: 0, validationRules: { requiresStep: 'step2' } },
        { id: 'step2', order: 1, validationRules: { requiresStep: 'step3' } },
        { id: 'step3', order: 2, validationRules: { requiresStep: 'step1' } }
      ]
    };

    const errors = detectCircularDependencies(workflow);
    expect(errors).toHaveLength(1);
  });

  it('should not detect circular dependency in valid workflow', () => {
    const workflow = {
      steps: [
        { id: 'step1', order: 0 },
        { id: 'step2', order: 1, validationRules: { requiresStep: 'step1' } },
        { id: 'step3', order: 2, validationRules: { requiresStep: 'step2' } }
      ]
    };

    const errors = detectCircularDependencies(workflow);
    expect(errors).toHaveLength(0);
  });
});
```

## Missing Resource Validation Test Cases

```typescript
describe('Missing Resource Validation', () => {
  it('should detect missing component', async () => {
    const workflow = {
      steps: [
        {
          requiredComponents: [
            { componentId: 'missing-component-id', quantity: 1 }
          ]
        }
      ]
    };

    const errors = await validateMissingResources(workflow, mockPrisma);
    expect(errors).toContain('Component missing-component-id not found');
  });

  it('should detect inactive component', async () => {
    const workflow = {
      steps: [
        {
          requiredComponents: [
            { componentId: 'inactive-component-id', quantity: 1 }
          ]
        }
      ]
    };

    mockPrisma.component.findUnique.mockResolvedValue({
      id: 'inactive-component-id',
      isActive: false
    });

    const errors = await validateMissingResources(workflow, mockPrisma);
    expect(errors).toContain('Component inactive-component-id is not active');
  });
});
```

## Dry-Run Execution Test Cases

```typescript
describe('Dry-Run Execution', () => {
  it('should execute workflow without database commits', async () => {
    const workflow = {
      steps: [
        {
          id: 'step1',
          type: 'ResourceConsumption',
          requiredComponents: [
            { componentId: 'comp1', quantity: 5, consumeOnComplete: true }
          ]
        }
      ]
    };

    const testData = {
      components: [
        { id: 'comp1', currentStock: 100 }
      ]
    };

    const result = await executeDryRun(workflow, testData);

    expect(result.success).toBe(true);
    expect(result.executionTrace).toHaveLength(1);
    expect(result.executionTrace[0].inventoryState['comp1']).toBe(95);

    // Verify no database changes
    expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('should capture state snapshots at each step', async () => {
    const workflow = {
      steps: [
        { id: 'step1', type: 'Manual' },
        { id: 'step2', type: 'PCBAssignment' },
        { id: 'step3', type: 'QualityGate' }
      ]
    };

    const result = await executeDryRun(workflow, {});

    expect(result.executionTrace).toHaveLength(3);
    expect(result.executionTrace[0].stepIndex).toBe(0);
    expect(result.executionTrace[1].stepIndex).toBe(1);
    expect(result.executionTrace[2].stepIndex).toBe(2);
  });
});
```

## Performance Analysis Test Cases

```typescript
describe('Performance Analysis', () => {
  it('should identify bottleneck steps', async () => {
    const workflow = {
      steps: [
        { id: 'step1', requiredComponents: [] },
        { id: 'step2', requiredComponents: Array(100).fill({ componentId: 'comp1', quantity: 1 }) }
      ]
    };

    const result = await executeDryRun(workflow, {});

    expect(result.performanceAnalysis.bottlenecks).toHaveLength(1);
    expect(result.performanceAnalysis.bottlenecks[0].stepIndex).toBe(1);
    expect(result.performanceAnalysis.bottlenecks[0].reason).toContain('Large inventory check');
  });

  it('should calculate total execution time', async () => {
    const workflow = {
      steps: [
        { id: 'step1', estimatedDuration: 100 },
        { id: 'step2', estimatedDuration: 200 }
      ]
    };

    const result = await executeDryRun(workflow, {});

    expect(result.totalExecutionTime).toBeGreaterThan(0);
    expect(result.performanceAnalysis.estimatedTotalTime).toBe(300);
  });
});
```

---
