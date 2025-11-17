# Formula Support Requirements

For AC 5 (formula support), implement a formula evaluation engine:

**Recommended Library:** Use `expr-eval` npm package
- Simple, focused expression evaluator
- No arbitrary code execution (no eval or Function constructor)
- Supports arithmetic and basic math functions
- ~50KB, well-maintained

**Implementation Approach:**
```typescript
import { Parser } from 'expr-eval';

function evaluateFormula(formula: string, context: Record<string, any>): number {
  const parser = new Parser();
  try {
    const expr = parser.parse(formula);
    return expr.evaluate(context);
  } catch (error) {
    throw new AppError(`Invalid formula: ${error.message}`, 400);
  }
}
```

**Supported Features:**
- Basic arithmetic operators: +, -, *, /, %, ^
- Math functions: min, max, round, ceil, floor, abs
- Variables: workflow parameters (e.g., `quantity`, `length`)
- Step references: previous step outputs (e.g., `step[0].output.length`)
- Parentheses for grouping: `(quantity + 5) * 2`

**Examples:**
- `quantity * 2` - Double the workflow parameter quantity
- `length * 0.5` - Half the length parameter
- `step[0].output.pieces + 5` - Previous step output plus 5
- `max(quantity, 10)` - Use at least 10
- `round(length * 1.5)` - Rounded calculation

**Validation:**
- Frontend: Validate syntax on blur, show error messages
- Backend: Validate on save and before execution
- Both: Re-validate formulas, don't trust stored formulas blindly

**Security Note (Internal App):**
Since this is an internal application with trusted users (engineers only), we use expr-eval which provides safe evaluation without arbitrary code execution. The library prevents use of eval() or Function constructor. For an external-facing app, additional sandboxing would be required.
