/**
 * Workflow Validation Rules Service
 * Story 3.2: AC #4 - Comprehensive workflow validation with errors and warnings
 * Handles structural validation of workflow steps
 */

import type {
  WorkflowStep,
  ValidationError,
  ValidationWarning,
  WorkflowValidationResult,
} from '@strap-tracker/shared/types/workflow';
import { ComponentRepository } from '../../repositories/component.repository';
import { ComponentCompatibilityRepository } from '../../repositories/component-compatibility.repository';

export class ValidationRulesService {
  constructor(
    private componentRepository: ComponentRepository,
    private compatibilityRepository: ComponentCompatibilityRepository
  ) {}

  /**
   * Validate workflow structure comprehensively
   */
  async validateWorkflow(steps: WorkflowStep[]): Promise<WorkflowValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // 1. Validate all steps are connected (sequential order)
    this.validateStepConnections(steps, errors);

    // 2. Check for circular dependencies
    this.validateNoCycles(steps, errors);

    // 3. Validate required components exist in inventory
    await this.validateComponentsExist(steps, errors, warnings);

    // 4. Check component compatibility rules
    await this.validateComponentCompatibility(steps, errors, warnings);

    // 5. Validate step structure
    this.validateStepStructure(steps, errors);

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Validate all steps are connected (no orphaned steps)
   */
  validateStepConnections(steps: WorkflowStep[], errors: ValidationError[]): void {
    if (steps.length === 0) {
      errors.push({
        type: 'EMPTY_WORKFLOW',
        message: 'Workflow must have at least one step',
      });
      return;
    }

    // Check sequential order starting from 0
    const orders = steps.map(s => s.order).sort((a, b) => a - b);

    for (let i = 0; i < orders.length; i++) {
      if (orders[i] !== i) {
        errors.push({
          type: 'NON_SEQUENTIAL_ORDER',
          message: `Step order must be sequential starting from 0. Expected ${i}, got ${orders[i]}`,
        });
        break;
      }
    }

    // Check for duplicate orders
    const orderSet = new Set(steps.map(s => s.order));
    if (orderSet.size !== steps.length) {
      errors.push({
        type: 'DUPLICATE_ORDER',
        message: 'Multiple steps have the same order value',
      });
    }
  }

  /**
   * Check for circular dependencies in step order
   */
  validateNoCycles(steps: WorkflowStep[], errors: ValidationError[]): void {
    // With sequential ordering (0, 1, 2, ...), cycles are structurally impossible
    // This method validates explicit dependency fields if they exist

    for (const step of steps) {
      if (step.validationRules?.dependsOn) {
        const dependencies = Array.isArray(step.validationRules.dependsOn)
          ? step.validationRules.dependsOn
          : [step.validationRules.dependsOn];

        for (const depId of dependencies) {
          const depStep = steps.find(s => s.id === depId);
          if (depStep && depStep.order >= step.order) {
            errors.push({
              type: 'CIRCULAR_DEPENDENCY',
              message: `Step "${step.name}" depends on step "${depStep.name}" which comes after it`,
              stepId: step.id,
            });
          }
        }
      }
    }
  }

  /**
   * Validate required components exist in inventory catalog
   */
  async validateComponentsExist(
    steps: WorkflowStep[],
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): Promise<void> {
    // Collect all component IDs from all steps
    const componentIds = new Set<string>();

    for (const step of steps) {
      if (step.requiredComponents && Array.isArray(step.requiredComponents)) {
        for (const required of step.requiredComponents) {
          componentIds.add(required.componentId);
        }
      }
    }

    // Check each component exists
    for (const componentId of componentIds) {
      try {
        const component = await this.componentRepository.findById(componentId);

        if (!component) {
          errors.push({
            type: 'COMPONENT_NOT_FOUND',
            message: `Component with ID ${componentId} does not exist in catalog`,
          });
          continue;
        }

        // Warning if component is inactive
        if (!component.isActive) {
          warnings.push({
            type: 'INACTIVE_COMPONENT',
            message: `Component "${component.name}" (${componentId}) is marked as inactive`,
          });
        }

        // Warning if component stock is low
        if (component.currentStock <= component.reorderThreshold) {
          warnings.push({
            type: 'LOW_STOCK',
            message: `Component "${component.name}" has low stock (${component.currentStock} ${component.unitOfMeasure})`,
          });
        }
      } catch (error) {
        errors.push({
          type: 'COMPONENT_VALIDATION_ERROR',
          message: `Failed to validate component ${componentId}: ${error}`,
        });
      }
    }
  }

  /**
   * Check component compatibility rules
   */
  async validateComponentCompatibility(
    steps: WorkflowStep[],
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): Promise<void> {
    // Group components by step to check compatibility within each step
    for (const step of steps) {
      if (!step.requiredComponents || !Array.isArray(step.requiredComponents) || step.requiredComponents.length < 2) {
        continue; // No compatibility check needed for single component or no components
      }

      // Check each pair of components in the step
      const components = step.requiredComponents;

      for (let i = 0; i < components.length; i++) {
        for (let j = i + 1; j < components.length; j++) {
          const comp1Id = components[i].componentId;
          const comp2Id = components[j].componentId;

          try {
            // Check compatibility matrix
            const compatible = await this.compatibilityRepository.areCompatible(
              comp1Id,
              comp2Id
            );

            if (!compatible) {
              errors.push({
                type: 'INCOMPATIBLE_COMPONENTS',
                message: `Components ${comp1Id} and ${comp2Id} are marked as incompatible`,
                stepId: step.id,
              });
            }
          } catch (error) {
            // If no compatibility rule exists, it's a warning not an error
            warnings.push({
              type: 'MISSING_COMPATIBILITY_RULE',
              message: `No compatibility rule defined for components ${comp1Id} and ${comp2Id}`,
              stepId: step.id,
            });
          }
        }
      }
    }
  }

  /**
   * Validate step structure and field values
   */
  validateStepStructure(steps: WorkflowStep[], errors: ValidationError[]): void {
    const validTypes = ['Manual', 'ResourceConsumption', 'QualityGate', 'PCBAssignment'];

    for (const step of steps) {
      // Validate required fields
      if (!step.id || step.id.trim() === '') {
        errors.push({
          type: 'INVALID_STEP',
          message: 'Step ID is required',
          stepId: step.id,
        });
      }

      if (!step.name || step.name.trim() === '') {
        errors.push({
          type: 'INVALID_STEP',
          message: 'Step name is required',
          stepId: step.id,
        });
      }

      // Validate step type
      if (!validTypes.includes(step.type)) {
        errors.push({
          type: 'INVALID_STEP_TYPE',
          message: `Invalid step type "${step.type}". Must be one of: ${validTypes.join(', ')}`,
          stepId: step.id,
        });
      }

      // Validate estimated duration
      if (step.estimatedDuration < 0) {
        errors.push({
          type: 'INVALID_DURATION',
          message: 'Estimated duration must be non-negative',
          stepId: step.id,
        });
      }

      // Validate required components
      for (const component of step.requiredComponents) {
        if (!component.componentId) {
          errors.push({
            type: 'INVALID_COMPONENT',
            message: 'Component ID is required',
            stepId: step.id,
          });
        }

        // Validate quantity (can be number or formula string)
        if (typeof component.quantity === 'number') {
          if (component.quantity <= 0) {
            errors.push({
              type: 'INVALID_QUANTITY',
              message: 'Component quantity must be greater than 0',
              stepId: step.id,
            });
          }
        } else if (typeof component.quantity !== 'string' || component.quantity.trim() === '') {
          errors.push({
            type: 'INVALID_QUANTITY',
            message: 'Component quantity must be a positive number or formula string',
            stepId: step.id,
          });
        }

        if (typeof component.consumeOnComplete !== 'boolean') {
          errors.push({
            type: 'INVALID_COMPONENT',
            message: 'Component consumeOnComplete must be a boolean',
            stepId: step.id,
          });
        }
      }
    }
  }
}
