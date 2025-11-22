/**
 * Workflow Validation Helper
 * Story 3.1: Workflow step validation
 * AC #1, #2, #5 - Step structure, type, and component validation
 */

import { ValidationError } from '../../utils/errors';

/**
 * Validate workflow steps structure (AC #1, #2, #5)
 * PUBLIC - Can be used by controller for validation endpoint
 */
export function validateWorkflowSteps(steps: any[]): void {
  if (!Array.isArray(steps) || steps.length === 0) {
    throw new ValidationError('Workflow must have at least one step');
  }

  // Collect orders to validate sequential
  const orders: number[] = [];

  for (const step of steps) {
    // Validate step structure
    if (!step.id || !step.name || step.order === undefined || !step.type) {
      throw new ValidationError(
        'Each step must have id, name, order, and type'
      );
    }

    // AC #2: Validate step type
    const validTypes = [
      'Manual',
      'ResourceConsumption',
      'QualityGate',
      'PCBAssignment',
    ];
    if (!validTypes.includes(step.type)) {
      throw new ValidationError(
        `Invalid step type '${step.type}'. Must be one of: ${validTypes.join(', ')}`
      );
    }

    // Validate order is a number
    if (typeof step.order !== 'number' || step.order < 0) {
      throw new ValidationError(
        `Step order must be a non-negative number, got ${step.order}`
      );
    }

    orders.push(step.order);

    // Validate estimatedDuration
    if (
      step.estimatedDuration !== undefined &&
      (typeof step.estimatedDuration !== 'number' ||
        step.estimatedDuration < 0)
    ) {
      throw new ValidationError(
        `Step estimatedDuration must be >= 0, got ${step.estimatedDuration}`
      );
    }

    // AC #5: Validate requiredComponents structure
    if (step.requiredComponents) {
      if (!Array.isArray(step.requiredComponents)) {
        throw new ValidationError(
          'requiredComponents must be an array'
        );
      }

      for (const component of step.requiredComponents) {
        if (!component.componentId) {
          throw new ValidationError(
            'Each required component must have componentId'
          );
        }

        // Story 3.3: Allow both numeric quantities and formula strings
        if (typeof component.quantity === 'number') {
          if (component.quantity <= 0) {
            throw new ValidationError(
              'Component quantity must be > 0'
            );
          }
        } else if (typeof component.quantity === 'string') {
          if (component.quantity.trim().length === 0) {
            throw new ValidationError(
              'Component quantity formula cannot be empty'
            );
          }
        } else {
          throw new ValidationError(
            'Component quantity must be a positive number or formula string'
          );
        }

        if (typeof component.consumeOnComplete !== 'boolean') {
          throw new ValidationError(
            'Component consumeOnComplete must be boolean'
          );
        }
      }
    }
  }

  // AC #1: Validate sequential order
  orders.sort((a, b) => a - b);
  for (let i = 0; i < orders.length; i++) {
    if (orders[i] !== i) {
      throw new ValidationError(
        `Step order must be sequential starting from 0. Expected ${i}, got ${orders[i]}`
      );
    }
  }
}
