# Conditional Consumption Requirements

For AC 2 (conditional consumption), support:

**Implementation Approach:** Use the same `expr-eval` library for conditional expressions

**Data Model Extension:**
```typescript
interface ConditionalConsumption {
  condition: string;  // Expression that evaluates to boolean
  componentId: string;
  quantity: number | string;  // Can be number or formula
}
```

**Examples:**
- **Parameter-based conditions:**
  - Condition: `productLine == 'Respiration'` → consume componentX
  - Condition: `quantity > 10` → consume extraComponent
  - Condition: `length >= 2.5` → consume additionalMaterial

- **Step-based conditions:**
  - Condition: `step[2].status == 'Pass'` → consume componentY
  - Condition: `step[1].pcbAssigned` → consume additionalMaterial (pcbAssigned is boolean)

**Evaluation Logic:**
```typescript
function shouldConsumeComponent(
  condition: string,
  context: Record<string, any>
): boolean {
  const parser = new Parser();
  try {
    const expr = parser.parse(condition);
    const result = expr.evaluate(context);
    return Boolean(result);
  } catch (error) {
    // Log error and default to false (don't consume if condition invalid)
    logger.error(`Condition evaluation failed: ${error.message}`);
    return false;
  }
}
```

**Supported Operators:**
- Comparison: ==, !=, <, >, <=, >=
- Logical: and, or, not
- Parentheses for grouping

**Context Building:**
Build context object from workflow parameters and step history before evaluating conditions.
