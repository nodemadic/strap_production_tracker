/**
 * Unit Tests for Formula Evaluation Service
 * Story 6.7: Unit Test Suite Enhancement - Phase 5 AC 8
 */
import { FormulaEvaluationService } from '../../../../src/services/workflow-validation/formula-evaluation.service';
import { AppError } from '../../../../src/utils/errors';

// Mock logger
jest.mock('../../../../src/utils/logger', () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

describe('FormulaEvaluationService', () => {
  let service: FormulaEvaluationService;

  beforeEach(() => {
    service = new FormulaEvaluationService();
  });

  describe('evaluateFormula', () => {
    it('should evaluate simple arithmetic', () => {
      expect(service.evaluateFormula('2 + 3', {})).toBe(5);
      expect(service.evaluateFormula('10 - 4', {})).toBe(6);
      expect(service.evaluateFormula('3 * 4', {})).toBe(12);
      expect(service.evaluateFormula('20 / 5', {})).toBe(4);
    });

    it('should evaluate formula with variables', () => {
      const context = { x: 10, y: 5 };
      expect(service.evaluateFormula('x + y', context)).toBe(15);
      expect(service.evaluateFormula('x * y', context)).toBe(50);
    });

    it('should evaluate complex formulas', () => {
      const context = { size: 3, multiplier: 2 };
      expect(service.evaluateFormula('size * multiplier + 1', context)).toBe(7);
    });

    it('should handle parentheses', () => {
      expect(service.evaluateFormula('(2 + 3) * 4', {})).toBe(20);
    });

    it('should throw AppError for invalid formula', () => {
      expect(() => service.evaluateFormula('invalid syntax !!!', {})).toThrow(AppError);
    });

    it('should throw AppError for undefined variable', () => {
      expect(() => service.evaluateFormula('x + 1', {})).toThrow(AppError);
    });

    it('should handle decimal numbers', () => {
      expect(service.evaluateFormula('2.5 * 2', {})).toBe(5);
    });

    it('should handle negative numbers', () => {
      expect(service.evaluateFormula('-5 + 3', {})).toBe(-2);
    });

    it('should allow division by zero (returns Infinity)', () => {
      const result = service.evaluateFormula('10 / 0', {});
      expect(result).toBe(Infinity);
    });
  });

  describe('shouldConsumeComponent', () => {
    it('should return true for simple equality match', () => {
      expect(service.shouldConsumeComponent('size == "Large"', { size: 'Large' })).toBe(true);
    });

    it('should return false for equality mismatch', () => {
      expect(service.shouldConsumeComponent('size == "Large"', { size: 'Small' })).toBe(false);
    });

    it('should evaluate numeric comparisons', () => {
      expect(service.shouldConsumeComponent('quantity > 5', { quantity: 10 })).toBe(true);
      expect(service.shouldConsumeComponent('quantity > 5', { quantity: 3 })).toBe(false);
    });

    it('should evaluate less than comparisons', () => {
      expect(service.shouldConsumeComponent('count < 10', { count: 5 })).toBe(true);
      expect(service.shouldConsumeComponent('count < 10', { count: 15 })).toBe(false);
    });

    it('should evaluate greater than or equal', () => {
      expect(service.shouldConsumeComponent('value >= 10', { value: 10 })).toBe(true);
      expect(service.shouldConsumeComponent('value >= 10', { value: 9 })).toBe(false);
    });

    it('should evaluate less than or equal', () => {
      expect(service.shouldConsumeComponent('value <= 10', { value: 10 })).toBe(true);
      expect(service.shouldConsumeComponent('value <= 10', { value: 11 })).toBe(false);
    });

    it('should evaluate inequality', () => {
      expect(service.shouldConsumeComponent('status != "Draft"', { status: 'Active' })).toBe(true);
      expect(service.shouldConsumeComponent('status != "Draft"', { status: 'Draft' })).toBe(false);
    });

    it('should evaluate logical AND', () => {
      expect(service.shouldConsumeComponent('size == "Large" and quantity > 5', { size: 'Large', quantity: 10 })).toBe(true);
      expect(service.shouldConsumeComponent('size == "Large" and quantity > 5', { size: 'Large', quantity: 3 })).toBe(false);
    });

    it('should evaluate logical OR', () => {
      expect(service.shouldConsumeComponent('size == "Large" or size == "Medium"', { size: 'Medium' })).toBe(true);
      expect(service.shouldConsumeComponent('size == "Large" or size == "Medium"', { size: 'Small' })).toBe(false);
    });

    it('should return false for invalid condition (graceful failure)', () => {
      expect(service.shouldConsumeComponent('invalid !!!', {})).toBe(false);
    });

    it('should handle boolean context values', () => {
      expect(service.shouldConsumeComponent('isEnabled', { isEnabled: true })).toBe(true);
      expect(service.shouldConsumeComponent('isEnabled', { isEnabled: false })).toBe(false);
    });

    it('should handle nested properties with flat context', () => {
      expect(service.shouldConsumeComponent('productLine == "Respiration"', { productLine: 'Respiration' })).toBe(true);
    });
  });

  describe('resolveQuantity', () => {
    it('should return numeric quantity as-is', () => {
      expect(service.resolveQuantity(5, {})).toBe(5);
      expect(service.resolveQuantity(0, {})).toBe(0);
      expect(service.resolveQuantity(3.5, {})).toBe(3.5);
    });

    it('should evaluate formula string', () => {
      expect(service.resolveQuantity('2 * 3', {})).toBe(6);
    });

    it('should evaluate formula with context', () => {
      expect(service.resolveQuantity('baseQty * multiplier', { baseQty: 5, multiplier: 2 })).toBe(10);
    });

    it('should handle size-based formulas', () => {
      const context = { sizeMultiplier: 3 };
      expect(service.resolveQuantity('sizeMultiplier * 2', context)).toBe(6);
    });

    it('should throw for invalid formula string', () => {
      expect(() => service.resolveQuantity('invalid !!!', {})).toThrow(AppError);
    });
  });
});
