/**
 * Consumption Preview Service
 * Story 3.3: AC #3, #4 - Consumption preview and resource validation
 * Handles resource consumption previews before workflow execution
 */

import type {
  WorkflowStep,
  ComponentConsumption,
  PreviewConsumptionResponse,
  ValidateResourcesResponse,
} from '@strap-tracker/shared/types/workflow';
import { prisma } from '../../utils/prisma';
import { AppError } from '../../utils/errors';
import { FormulaEvaluationService } from './formula-evaluation.service';

export class ConsumptionPreviewService {
  private formulaService: FormulaEvaluationService;

  constructor() {
    this.formulaService = new FormulaEvaluationService();
  }

  /**
   * Preview consumption for a workflow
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

        const quantity = this.formulaService.resolveQuantity(rc.quantity, context);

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
        if (this.formulaService.shouldConsumeComponent(cc.condition, context)) {
          const quantity = this.formulaService.resolveQuantity(cc.quantity, context);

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
   * Validate resources for bulk production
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
}
