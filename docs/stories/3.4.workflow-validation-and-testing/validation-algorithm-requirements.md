# Validation Algorithm Requirements

## Circular Dependency Detection (AC 1)

**Algorithm:** Use Depth-First Search (DFS) or Tarjan's algorithm to detect cycles in workflow step graph.

**Implementation Approach:**
```typescript
function detectCircularDependencies(workflow: Workflow): string[] {
  const visited = new Set<string>();
  const recursionStack = new Set<string>();
  const cycles: string[] = [];

  function dfs(stepId: string, path: string[]) {
    if (recursionStack.has(stepId)) {
      cycles.push(`Circular dependency detected: ${path.join(' -> ')} -> ${stepId}`);
      return;
    }

    if (visited.has(stepId)) return;

    visited.add(stepId);
    recursionStack.add(stepId);
    path.push(stepId);

    // Check step transitions/dependencies
    const step = workflow.steps.find(s => s.id === stepId);
    // Analyze conditional steps, validationRules that reference other steps

    recursionStack.delete(stepId);
    path.pop();
  }

  workflow.steps.forEach(step => dfs(step.id, []));
  return cycles;
}
```

## Missing Resource Validation (AC 1)

Check all `requiredComponents` in workflow steps:
- Verify component IDs exist in components table
- Check components are active (`isActive: true`)
- Validate component quantities are valid (positive numbers or valid formulas)

## Component Compatibility Validation (AC 6)

**Use component compatibility matrix from Story 2.4:**
- Query `component_compatibility` table for all component pairs in workflow
- Report incompatible component combinations
- Check compatibility rules in component JSON field

**Implementation Approach:**
```typescript
async function validateComponentCompatibility(
  workflow: Workflow,
  prisma: PrismaClient
): Promise<string[]> {
  const errors: string[] = [];
  const allComponents = workflow.steps.flatMap(s =>
    s.requiredComponents.map(rc => rc.componentId)
  );

  // Check pairwise compatibility
  for (let i = 0; i < allComponents.length; i++) {
    for (let j = i + 1; j < allComponents.length; j++) {
      const compatibility = await prisma.componentCompatibility.findFirst({
        where: {
          OR: [
            { componentAId: allComponents[i], componentBId: allComponents[j] },
            { componentAId: allComponents[j], componentBId: allComponents[i] }
          ]
        }
      });

      if (compatibility && !compatibility.isCompatible) {
        errors.push(`Incompatible components: ${allComponents[i]} and ${allComponents[j]}`);
      }
    }
  }

  return errors;
}
```
