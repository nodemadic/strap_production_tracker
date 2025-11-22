/**
 * Workflow Testing Service
 * Story 3.2: Test workflow execution in dry-run mode
 * AC #5 - Simulate execution without database changes
 */

import { Workflow } from '@prisma/client';

export class WorkflowTestingService {
  /**
   * Test workflow execution in dry-run mode
   * Simulates execution without committing changes to database
   */
  async testExecution(
    workflow: Workflow,
    testParams?: {
      mockComponents?: Record<string, number>;
      mockQuantities?: Record<string, number>;
    }
  ): Promise<{
    success: boolean;
    steps: Array<{
      stepId: string;
      stepName: string;
      order: number;
      status: 'success' | 'warning' | 'error';
      duration: number;
      resourcesConsumed: Array<{
        componentId: string;
        quantity: number;
      }>;
      messages: string[];
    }>;
    totalDuration: number;
    totalResourcesConsumed: Record<string, number>;
  }> {
    const stepResults: any[] = [];
    const totalResources: Record<string, number> = {};
    let totalDuration = 0;

    // Type guard for steps
    const steps = Array.isArray(workflow.steps) ? workflow.steps : [];

    // Simulate each step execution
    for (const stepData of steps) {
      const step = stepData as any; // Type assertion for JSON data
      const stepStart = Date.now();
      const messages: string[] = [];
      let status: 'success' | 'warning' | 'error' = 'success';

      // Calculate resource consumption for this step
      const resourcesConsumed: Array<{ componentId: string; quantity: number }> = [];

      for (const component of step.requiredComponents || []) {
        const componentId = component.componentId;
        const quantity = component.quantity;

        // Use mock data if provided
        const availableQuantity = testParams?.mockComponents?.[componentId] ?? Infinity;

        if (availableQuantity < quantity) {
          status = 'error';
          messages.push(
            `Insufficient component ${componentId}: need ${quantity}, have ${availableQuantity}`
          );
        } else {
          resourcesConsumed.push({ componentId, quantity });

          // Accumulate total resources
          totalResources[componentId] = (totalResources[componentId] || 0) + quantity;

          if (component.consumeOnComplete) {
            messages.push(`Would consume ${quantity} of component ${componentId}`);
          }
        }
      }

      // Simulate step duration
      const stepDuration = step.estimatedDuration || 0;
      totalDuration += stepDuration;

      const stepEnd = Date.now();

      stepResults.push({
        stepId: step.id,
        stepName: step.name,
        order: step.order,
        status,
        duration: stepDuration,
        resourcesConsumed,
        messages,
        simulationTime: stepEnd - stepStart,
      });
    }

    return {
      success: stepResults.every(s => s.status !== 'error'),
      steps: stepResults,
      totalDuration,
      totalResourcesConsumed: totalResources,
    };
  }
}
