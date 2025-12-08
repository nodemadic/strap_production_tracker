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
   * Components are listed separately (not combined) in the order they are consumed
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

    // Track individual consumption entries in order (not combined)
    const consumptionEntries: Array<{
      componentId: string;
      quantity: number;
      stepIndex: number;
      stepName: string;
    }> = [];

    // Process each step in order
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];

      // Process required components (in order)
      for (const rc of step.requiredComponents || []) {
        if (!rc.consumeOnComplete) continue;

        const quantity = this.formulaService.resolveQuantity(rc.quantity, context);
        consumptionEntries.push({
          componentId: rc.componentId,
          quantity,
          stepIndex: i,
          stepName: step.name,
        });
      }

      // Process conditional components (in order)
      for (const cc of step.conditionalComponents || []) {
        if (!cc.consumeOnComplete) continue;

        // Check if condition is met
        if (this.formulaService.shouldConsumeComponent(cc.condition, context)) {
          const quantity = this.formulaService.resolveQuantity(cc.quantity, context);
          consumptionEntries.push({
            componentId: cc.componentId,
            quantity,
            stepIndex: i,
            stepName: step.name,
          });
        }
      }
    }

    // Fetch component details and stock levels
    const uniqueComponentIds = [...new Set(consumptionEntries.map(e => e.componentId))];
    const components = await prisma.component.findMany({
      where: { id: { in: uniqueComponentIds } },
      select: {
        id: true,
        name: true,
        sku: true,
        currentStock: true,
      },
    });

    // Create a lookup map for component details
    const componentMap = new Map(components.map(c => [c.id, c]));

    // Calculate cumulative consumption for each component to determine sufficiency
    const cumulativeConsumption = new Map<string, number>();

    // Build response - each entry is separate, in consumption order
    const totalComponents: ComponentConsumption[] = consumptionEntries
      .filter((entry) => componentMap.has(entry.componentId))
      .map((entry) => {
        const comp = componentMap.get(entry.componentId)!;
        const stockNumber = Number(comp.currentStock);

        // Track cumulative consumption for this component
        const previousConsumption = cumulativeConsumption.get(entry.componentId) || 0;
        const newCumulative = previousConsumption + entry.quantity;
        cumulativeConsumption.set(entry.componentId, newCumulative);

        // Sufficient if stock covers all consumption up to and including this entry
        const sufficient = stockNumber >= newCumulative;

        return {
          componentId: comp.id,
          componentName: comp.name,
          componentSku: comp.sku,
          plannedQuantity: entry.quantity,
          availableStock: stockNumber,
          sufficient,
          stepIndex: entry.stepIndex,
          stepName: entry.stepName,
        };
      });

    // Determine insufficient components (any component where total consumption exceeds stock)
    const insufficientComponents: string[] = [];
    for (const [componentId, totalConsumed] of cumulativeConsumption.entries()) {
      const comp = componentMap.get(componentId);
      if (comp && Number(comp.currentStock) < totalConsumed) {
        insufficientComponents.push(componentId);
      }
    }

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
    // Get consumption for one strap (now returns individual entries, not aggregated)
    const preview = await this.previewConsumption(workflowId);

    // Aggregate consumption by component ID for batch calculation
    const aggregatedConsumption = new Map<string, { total: number; available: number; name: string }>();
    for (const tc of preview.totalComponents) {
      const existing = aggregatedConsumption.get(tc.componentId);
      if (existing) {
        existing.total += tc.plannedQuantity;
      } else {
        aggregatedConsumption.set(tc.componentId, {
          total: tc.plannedQuantity,
          available: tc.availableStock,
          name: tc.componentName,
        });
      }
    }

    // Calculate total required for batch
    const componentRequirements = Array.from(aggregatedConsumption.entries()).map(
      ([componentId, { total, available, name }]) => ({
        componentId,
        componentName: name,
        required: total * batchSize,
        available,
        shortfall: Math.max(0, total * batchSize - available),
      })
    );

    // Determine if batch is possible
    const available = componentRequirements.every((cr) => cr.shortfall === 0);

    // Calculate max batch size based on limiting component
    let maxBatchSize = Infinity;
    for (const [, { total, available: stock }] of aggregatedConsumption.entries()) {
      if (total > 0) {
        const possibleBatches = Math.floor(stock / total);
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
