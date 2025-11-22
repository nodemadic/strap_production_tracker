/**
 * Dry-Run Execution Service
 * Story 3.4: AC #2, #4 - Dry-run execution without database commits
 * Executes workflows in simulation mode with state snapshots
 */

import type {
  WorkflowStep,
  DryRunRequest,
  DryRunResult,
  StepSnapshot,
} from '@strap-tracker/shared/types/workflow';
import { prisma } from '../../utils/prisma';
import { AppError } from '../../utils/errors';
import { FormulaEvaluationService } from './formula-evaluation.service';
import { PerformanceAnalysisService } from './performance-analysis.service';

export class DryRunExecutionService {
  private formulaService: FormulaEvaluationService;
  private performanceService: PerformanceAnalysisService;

  constructor() {
    this.formulaService = new FormulaEvaluationService();
    this.performanceService = new PerformanceAnalysisService();
  }

  /**
   * Execute workflow in dry-run mode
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
    const inventoryState = await this.loadInventoryState(steps, request);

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
        this.processRequiredComponents(step, i, context, inventoryState, strapState, errors);

        // Process conditional components
        this.processConditionalComponents(step, i, context, inventoryState, strapState, errors);

        // Handle PCB assignment
        if (step.type === 'PCBAssignment') {
          strapState.pcbAssigned = true;
        }

        // Update strap state
        strapState.currentStepIndex = i;

        const stepEndTime = Date.now();
        const executionTime = stepEndTime - stepStartTime;

        // Calculate complexity score
        const complexityScore = this.performanceService.calculateStepComplexity(step);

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
    const performanceAnalysis = this.performanceService.analyzePerformance(executionTrace, steps);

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
   * Load inventory state from test data or real database
   */
  private async loadInventoryState(
    steps: WorkflowStep[],
    request: DryRunRequest
  ): Promise<Record<string, number>> {
    const inventoryState: Record<string, number> = {};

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

    return inventoryState;
  }

  /**
   * Process required components for a step
   */
  private processRequiredComponents(
    step: WorkflowStep,
    stepIndex: number,
    context: Record<string, any>,
    inventoryState: Record<string, number>,
    strapState: any,
    errors: string[]
  ): void {
    for (const rc of step.requiredComponents || []) {
      if (rc.consumeOnComplete) {
        const quantity = this.formulaService.resolveQuantity(rc.quantity, context);

        if (!inventoryState[rc.componentId]) {
          inventoryState[rc.componentId] = 0;
        }

        // Check if sufficient inventory
        if (inventoryState[rc.componentId] < quantity) {
          errors.push(
            `Insufficient inventory for component ${rc.componentId} at step ${stepIndex}: needed ${quantity}, available ${inventoryState[rc.componentId]}`
          );
        } else {
          // Consume inventory (virtually)
          inventoryState[rc.componentId] -= quantity;
          strapState.components.push({
            componentId: rc.componentId,
            quantity,
            stepIndex,
          });
        }
      }
    }
  }

  /**
   * Process conditional components for a step
   */
  private processConditionalComponents(
    step: WorkflowStep,
    stepIndex: number,
    context: Record<string, any>,
    inventoryState: Record<string, number>,
    strapState: any,
    errors: string[]
  ): void {
    for (const cc of step.conditionalComponents || []) {
      if (this.formulaService.shouldConsumeComponent(cc.condition, context)) {
        if (cc.consumeOnComplete) {
          const quantity = this.formulaService.resolveQuantity(cc.quantity, context);

          if (!inventoryState[cc.componentId]) {
            inventoryState[cc.componentId] = 0;
          }

          if (inventoryState[cc.componentId] < quantity) {
            errors.push(
              `Insufficient inventory for conditional component ${cc.componentId} at step ${stepIndex}: needed ${quantity}, available ${inventoryState[cc.componentId]}`
            );
          } else {
            inventoryState[cc.componentId] -= quantity;
            strapState.components.push({
              componentId: cc.componentId,
              quantity,
              stepIndex,
              conditional: true,
            });
          }
        }
      }
    }
  }
}
