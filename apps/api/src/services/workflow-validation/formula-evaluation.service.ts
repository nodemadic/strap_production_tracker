/**
 * Formula Evaluation Service
 * Story 3.3: AC #2, #5 - Formula and conditional evaluation
 * Handles dynamic formula evaluation for consumption calculations
 */

import { Parser } from 'expr-eval';
import { logger } from '../../utils/logger';
import { AppError } from '../../utils/errors';

export class FormulaEvaluationService {
  /**
   * Evaluate a mathematical formula with context variables
   * AC #5: Formula support for dynamic consumption calculations
   */
  evaluateFormula(formula: string, context: Record<string, any>): number {
    const parser = new Parser();
    try {
      const expr = parser.parse(formula);
      const result = expr.evaluate(context);

      // Ensure result is a valid number
      if (typeof result !== 'number') {
        throw new Error(`Formula evaluated to invalid number: ${result}`);
      }

      // Allow Infinity for division by zero (will be caught in validation later)
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error(`Formula evaluation failed: ${message}`, { formula, context });
      throw new AppError(`Invalid formula: ${message}`, 400);
    }
  }

  /**
   * Evaluate a conditional expression
   * AC #2: Conditional consumption based on workflow parameters or previous steps
   */
  shouldConsumeComponent(
    condition: string,
    context: Record<string, any>
  ): boolean {
    const parser = new Parser();
    try {
      const expr = parser.parse(condition);
      const result = expr.evaluate(context);
      return Boolean(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error(`Condition evaluation failed: ${message}`, {
        condition,
        context,
      });
      // Default to false (don't consume if condition invalid)
      return false;
    }
  }

  /**
   * Resolve quantity (numeric or formula) to a number
   */
  resolveQuantity(
    quantity: number | string,
    context: Record<string, any>
  ): number {
    if (typeof quantity === 'number') {
      return quantity;
    }
    // It's a formula
    return this.evaluateFormula(quantity, context);
  }
}
