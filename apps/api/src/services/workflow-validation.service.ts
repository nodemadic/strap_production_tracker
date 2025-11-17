/**
 * Workflow Validation Service
 * Story 3.2: Drag-and-Drop Workflow Builder
 * AC #4 - Comprehensive workflow validation with errors and warnings
 * Story 3.3: Resource Consumption Configuration
 * AC #2, #3, #4, #5 - Formula evaluation, consumption preview, resources validation
 * Story 3.4: Workflow Validation and Testing
 * AC #1, #2, #4, #5, #6 - Dry-run execution, performance analysis, comprehensive validation
 */

import { Parser } from 'expr-eval';
import type {
  WorkflowStep,
  ValidationError,
  ValidationWarning,
  WorkflowValidationResult,
  ComponentConsumption,
  PreviewConsumptionResponse,
  ValidateResourcesResponse,
  DryRunRequest,
  DryRunResult,
  StepSnapshot,
} from '@strap-tracker/shared/types/workflow';
import { ComponentRepository } from '../repositories/component.repository';
import { ComponentCompatibilityRepository } from '../repositories/component-compatibility.repository';
import { prisma } from '../utils/prisma';
import { logger } from '../utils/logger';
import { AppError } from '../utils/errors';

export class WorkflowValidationService {
  private componentRepository: ComponentRepository;
  private compatibilityRepository: ComponentCompatibilityRepository;

  constructor() {
    this.componentRepository = new ComponentRepository(prisma);
    this.compatibilityRepository = new ComponentCompatibilityRepository(prisma);
  }

  /**
   * Validate workflow structure comprehensively (AC #4)
   * Returns structured validation results with errors and warnings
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
  private validateStepConnections(steps: WorkflowStep[], errors: ValidationError[]): void {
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
   * Note: With linear sequential ordering, true cycles are impossible
   * This validates the dependency graph if steps had explicit dependencies
   */
  private validateNoCycles(steps: WorkflowStep[], errors: ValidationError[]): void {
    // With sequential ordering (0, 1, 2, ...), cycles are structurally impossible
    // This method is a placeholder for future dependency graph validation

    // Check for any explicit dependency fields if they exist in validationRules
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
  private async validateComponentsExist(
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
  private async validateComponentCompatibility(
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
  private validateStepStructure(steps: WorkflowStep[], errors: ValidationError[]): void {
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

  /**
   * Story 3.3: Formula evaluation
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
   * Story 3.3: Conditional evaluation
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
   * Resolves quantity (numeric or formula) to a number
   */
  private resolveQuantity(
    quantity: number | string,
    context: Record<string, any>
  ): number {
    if (typeof quantity === 'number') {
      return quantity;
    }
    // It's a formula
    return this.evaluateFormula(quantity, context);
  }

  /**
   * Story 3.3: Preview consumption for a workflow
   * AC #3: Consumption preview shows total resources needed before execution
   */
  async previewConsumption(
    workflowId: string,
    parameters?: Record<string, any>
  ): Promise<PreviewConsumptionResponse> {
    // Fetch workflow with steps
    const workflow = await prisma.workflow.findUnique({
      where: { id: workflowId },
    });

    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    // Parse steps from JSON
    const steps = workflow.steps as unknown as WorkflowStep[];
    // Pass parameters directly as context (already flattened)
    const context = parameters || {};

    // Track total consumption by component
    const consumptionMap = new Map<
      string,
      {
        componentId: string;
        totalQuantity: number;
        stepIndices: number[];
        stepNames: string[];
      }
    >();

    // Process each step
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];

      // Process required components
      for (const rc of step.requiredComponents || []) {
        if (!rc.consumeOnComplete) continue;

        const quantity = this.resolveQuantity(rc.quantity, context);

        if (consumptionMap.has(rc.componentId)) {
          const existing = consumptionMap.get(rc.componentId)!;
          existing.totalQuantity += quantity;
          existing.stepIndices.push(i);
          existing.stepNames.push(step.name);
        } else {
          consumptionMap.set(rc.componentId, {
            componentId: rc.componentId,
            totalQuantity: quantity,
            stepIndices: [i],
            stepNames: [step.name],
          });
        }
      }

      // Process conditional components
      for (const cc of step.conditionalComponents || []) {
        if (!cc.consumeOnComplete) continue;

        // Check if condition is met
        if (this.shouldConsumeComponent(cc.condition, context)) {
          const quantity = this.resolveQuantity(cc.quantity, context);

          if (consumptionMap.has(cc.componentId)) {
            const existing = consumptionMap.get(cc.componentId)!;
            existing.totalQuantity += quantity;
            existing.stepIndices.push(i);
            existing.stepNames.push(step.name);
          } else {
            consumptionMap.set(cc.componentId, {
              componentId: cc.componentId,
              totalQuantity: quantity,
              stepIndices: [i],
              stepNames: [step.name],
            });
          }
        }
      }
    }

    // Fetch component details and stock levels
    const componentIds = Array.from(consumptionMap.keys());
    const components = await prisma.component.findMany({
      where: { id: { in: componentIds } },
      select: {
        id: true,
        name: true,
        sku: true,
        currentStock: true,
      },
    });

    // Build response
    const totalComponents: ComponentConsumption[] = components
      .filter((comp) => consumptionMap.has(comp.id))
      .map((comp) => {
        const consumption = consumptionMap.get(comp.id)!;
        const stockNumber = Number(comp.currentStock);
        const sufficient = stockNumber >= consumption.totalQuantity;

        return {
          componentId: comp.id,
          componentName: comp.name,
          componentSku: comp.sku,
          plannedQuantity: consumption.totalQuantity,
          availableStock: stockNumber,
          sufficient,
          stepIndex: consumption.stepIndices[0], // First occurrence
          stepName: consumption.stepNames[0], // First occurrence
        };
      });

    const insufficientComponents = totalComponents
      .filter((tc) => !tc.sufficient)
      .map((tc) => tc.componentId);

    return {
      totalComponents,
      hasSufficientInventory: insufficientComponents.length === 0,
      insufficientComponents,
    };
  }

  /**
   * Story 3.3: Validate resources for bulk production
   * AC #4: Bulk resource allocation check before workflow start
   */
  async validateResources(
    workflowId: string,
    batchSize: number = 1
  ): Promise<ValidateResourcesResponse> {
    // Get consumption for one strap
    const preview = await this.previewConsumption(workflowId);

    // Calculate total required for batch
    const componentRequirements = preview.totalComponents.map((tc) => ({
      componentId: tc.componentId,
      required: tc.plannedQuantity * batchSize,
      available: tc.availableStock,
      shortfall: Math.max(
        0,
        tc.plannedQuantity * batchSize - tc.availableStock
      ),
    }));

    // Determine if batch is possible
    const available = componentRequirements.every((cr) => cr.shortfall === 0);

    // Calculate max batch size based on limiting component
    let maxBatchSize = Infinity;
    for (const tc of preview.totalComponents) {
      if (tc.plannedQuantity > 0) {
        const possibleBatches = Math.floor(
          tc.availableStock / tc.plannedQuantity
        );
        maxBatchSize = Math.min(maxBatchSize, possibleBatches);
      }
    }

    if (maxBatchSize === Infinity) {
      maxBatchSize = 0;
    }

    return {
      available,
      components: componentRequirements,
      maxBatchSize,
    };
  }

  /**
   * Story 3.4: Dry-run execution engine
   * AC #2, #4: Execute workflow without database commits and capture state snapshots
   */
  async executeDryRun(
    workflowId: string,
    request: DryRunRequest = {}
  ): Promise<DryRunResult> {
    const startTime = Date.now();

    // Fetch workflow
    const workflow = await prisma.workflow.findUnique({
      where: { id: workflowId },
    });

    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    const steps = workflow.steps as unknown as WorkflowStep[];
    const context = request.parameters || {};
    const errors: string[] = [];
    const warnings: string[] = [];
    const executionTrace: StepSnapshot[] = [];

    // Initialize virtual inventory state from test data or real inventory
    const inventoryState: Record<string, number> = {};

    // Load inventory state
    if (request.testData?.components) {
      // Use test data
      for (const comp of request.testData.components) {
        inventoryState[comp.id] = comp.currentStock || 0;
      }
    } else {
      // Load real inventory
      const componentIds = new Set<string>();
      for (const step of steps) {
        for (const rc of step.requiredComponents || []) {
          componentIds.add(rc.componentId);
        }
        for (const cc of step.conditionalComponents || []) {
          componentIds.add(cc.componentId);
        }
      }

      const components = await prisma.component.findMany({
        where: { id: { in: Array.from(componentIds) } },
        select: { id: true, currentStock: true },
      });

      for (const comp of components) {
        inventoryState[comp.id] = Number(comp.currentStock);
      }
    }

    // Initialize strap state
    const strapState = {
      currentStepIndex: 0,
      status: 'In Progress',
      components: [] as any[],
      pcbAssigned: false,
    };

    // Execute each step
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const stepStartTime = Date.now();

      try {
        // Process required components
        for (const rc of step.requiredComponents || []) {
          if (rc.consumeOnComplete) {
            const quantity = this.resolveQuantity(rc.quantity, context);

            if (!inventoryState[rc.componentId]) {
              inventoryState[rc.componentId] = 0;
            }

            // Check if sufficient inventory
            if (inventoryState[rc.componentId] < quantity) {
              errors.push(
                `Insufficient inventory for component ${rc.componentId} at step ${i}: needed ${quantity}, available ${inventoryState[rc.componentId]}`
              );
            } else {
              // Consume inventory (virtually)
              inventoryState[rc.componentId] -= quantity;
              strapState.components.push({
                componentId: rc.componentId,
                quantity,
                stepIndex: i,
              });
            }
          }
        }

        // Process conditional components
        for (const cc of step.conditionalComponents || []) {
          if (this.shouldConsumeComponent(cc.condition, context)) {
            if (cc.consumeOnComplete) {
              const quantity = this.resolveQuantity(cc.quantity, context);

              if (!inventoryState[cc.componentId]) {
                inventoryState[cc.componentId] = 0;
              }

              if (inventoryState[cc.componentId] < quantity) {
                errors.push(
                  `Insufficient inventory for conditional component ${cc.componentId} at step ${i}: needed ${quantity}, available ${inventoryState[cc.componentId]}`
                );
              } else {
                inventoryState[cc.componentId] -= quantity;
                strapState.components.push({
                  componentId: cc.componentId,
                  quantity,
                  stepIndex: i,
                  conditional: true,
                });
              }
            }
          }
        }

        // Handle PCB assignment
        if (step.type === 'PCBAssignment') {
          strapState.pcbAssigned = true;
        }

        // Update strap state
        strapState.currentStepIndex = i;

        const stepEndTime = Date.now();
        const executionTime = stepEndTime - stepStartTime;

        // Calculate complexity score
        const complexityScore = this.calculateStepComplexity(step);

        // Capture snapshot
        executionTrace.push({
          stepIndex: i,
          stepName: step.name,
          timestamp: new Date(),
          inventoryState: { ...inventoryState },
          strapState: { ...strapState },
          performanceMetrics: {
            executionTime,
            complexityScore,
          },
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        errors.push(`Error executing step ${i} (${step.name}): ${message}`);
      }
    }

    const totalExecutionTime = Date.now() - startTime;

    // Perform performance analysis
    const performanceAnalysis = this.analyzePerformance(executionTrace, steps);

    return {
      success: errors.length === 0,
      executionTrace,
      totalExecutionTime,
      errors,
      warnings,
      performanceAnalysis,
    };
  }

  /**
   * Story 3.4: Calculate complexity score for a step
   * AC #5: Performance analysis
   */
  private calculateStepComplexity(step: WorkflowStep): number {
    let complexity = 1; // Base complexity

    // Add complexity for required components
    complexity += (step.requiredComponents?.length || 0) * 2;

    // Add complexity for conditional components
    complexity += (step.conditionalComponents?.length || 0) * 3;

    // Add complexity for formulas
    for (const rc of step.requiredComponents || []) {
      if (typeof rc.quantity === 'string') {
        complexity += rc.quantity.length / 10; // Formula complexity
      }
    }

    for (const cc of step.conditionalComponents || []) {
      if (typeof cc.quantity === 'string') {
        complexity += cc.quantity.length / 10;
      }
      complexity += cc.condition.length / 10; // Condition complexity
    }

    return Math.round(complexity);
  }

  /**
   * Story 3.4: Analyze performance and identify bottlenecks
   * AC #5: Performance analysis identifies potential bottlenecks
   */
  private analyzePerformance(
    executionTrace: StepSnapshot[],
    steps: WorkflowStep[]
  ): DryRunResult['performanceAnalysis'] {
    const bottlenecks: Array<{
      stepIndex: number;
      reason: string;
      executionTime: number;
    }> = [];

    // Calculate threshold for bottleneck (e.g., > 500ms or > 2x average)
    const avgExecutionTime =
      executionTrace.reduce(
        (sum, snapshot) => sum + snapshot.performanceMetrics.executionTime,
        0
      ) / executionTrace.length;
    const threshold = Math.max(500, avgExecutionTime * 2);

    // Identify bottlenecks
    for (const snapshot of executionTrace) {
      const step = steps[snapshot.stepIndex];
      const reasons: string[] = [];

      // Check execution time
      if (snapshot.performanceMetrics.executionTime > threshold) {
        reasons.push(
          `High execution time: ${snapshot.performanceMetrics.executionTime}ms`
        );
      }

      // Check complexity
      if (snapshot.performanceMetrics.complexityScore > 20) {
        reasons.push(
          `High complexity score: ${snapshot.performanceMetrics.complexityScore}`
        );
      }

      // Check for large component lists
      if ((step.requiredComponents?.length || 0) > 50) {
        reasons.push(`Large inventory check: ${step.requiredComponents?.length} components`);
      }

      // Check for complex formulas
      for (const rc of step.requiredComponents || []) {
        if (typeof rc.quantity === 'string' && rc.quantity.length > 100) {
          reasons.push('Complex formula detected');
          break;
        }
      }

      if (reasons.length > 0) {
        bottlenecks.push({
          stepIndex: snapshot.stepIndex,
          reason: reasons.join('; '),
          executionTime: snapshot.performanceMetrics.executionTime,
        });
      }
    }

    // Calculate estimated total time
    const estimatedTotalTime = steps.reduce(
      (sum, step) => sum + step.estimatedDuration,
      0
    );

    return {
      bottlenecks,
      estimatedTotalTime,
    };
  }
}
