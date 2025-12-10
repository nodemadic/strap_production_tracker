/**
 * Workflow Test Data Generation Service
 * Story 3.4: Workflow Validation and Testing
 * AC #3: Test data generation for workflow simulation
 */

import type {
  TestDataRequest,
  TestDataResult,
  ProductLine,
} from '@strap-tracker/shared/types/workflow';
import { prisma } from '../utils/prisma';
import { logger } from '../utils/logger';
import { AppError } from '../utils/errors';

export class WorkflowTestDataService {
  /**
   * Generate test data for workflow dry-run simulation
   * AC #3: Test data generation for different scenarios
   */
  async generateTestData(
    workflowId: string,
    request: TestDataRequest
  ): Promise<TestDataResult> {
    // Fetch workflow to understand required components
    const workflow = await prisma.workflow.findUnique({
      where: { id: workflowId },
    });

    if (!workflow) {
      throw new AppError('Workflow not found', 404);
    }

    const steps = workflow.steps as any[];
    const productLine = workflow.productLine as ProductLine;

    // Collect all component IDs used in workflow
    const componentIds = new Set<string>();
    for (const step of steps) {
      for (const rc of step.requiredComponents || []) {
        componentIds.add(rc.componentId);
      }
      for (const cc of step.conditionalComponents || []) {
        componentIds.add(cc.componentId);
      }
    }

    // Fetch actual component data
    const realComponents = await prisma.component.findMany({
      where: { id: { in: Array.from(componentIds) } },
      select: {
        id: true,
        sku: true,
        name: true,
        currentStock: true,
      },
    });

    // Generate test components based on scenario
    const components = realComponents.map((comp) => {
      const stock = this.generateStock(
        request.scenario,
        Number(comp.currentStock)
      );
      return {
        id: comp.id,
        sku: comp.sku,
        name: comp.name,
        currentStock: stock,
      };
    });

    // Generate test strap
    const strap = {
      uid: this.generateTestStrapUid(request.scenario),
      productLine,
      parameters: this.generateTestParameters(request.scenario, productLine),
    };

    // Merge custom parameters
    const parameters = {
      ...strap.parameters,
      ...(request.parameters || {}),
    };

    logger.info('Generated test data for workflow', {
      workflowId,
      scenario: request.scenario,
    });

    return {
      components,
      strap,
      parameters,
    };
  }

  /**
   * Generate stock levels based on scenario
   */
  private generateStock(
    scenario: 'normal' | 'edge-case' | 'error',
    realStock: number
  ): number {
    switch (scenario) {
      case 'normal':
        // Sufficient stock - use real stock or at least 1000
        return Math.max(realStock, 1000);

      case 'edge-case':
        // Low stock - barely enough
        return Math.floor(Math.max(realStock * 0.1, 10));

      case 'error':
        // Insufficient stock - zero or very low
        return Math.floor(Math.random() * 3);

      default:
        return realStock;
    }
  }

  /**
   * Generate test strap UID
   */
  private generateTestStrapUid(scenario: string): string {
    const timestamp = Date.now();
    const random = Math.floor(Math.random() * 1000);
    return `TEST-${scenario.toUpperCase()}-${timestamp}-${random}`;
  }

  /**
   * Generate test parameters based on scenario
   * Parameters are generated for all product lines to support workflow conditional expressions
   */
  private generateTestParameters(
    scenario: 'normal' | 'edge-case' | 'error',
    productLine: ProductLine
  ): Record<string, any> {
    const baseParams: Record<string, any> = {
      productLine,
    };

    // Generate typical parameters for all product lines
    // These parameters can be used in workflow conditional expressions
    switch (scenario) {
      case 'normal':
        baseParams.quantity = 1;
        baseParams.length = 3.0; // meters
        baseParams.hasReinforcement = true;
        break;

      case 'edge-case':
        baseParams.quantity = 100; // Large batch
        baseParams.length = 0.5; // Minimum length
        baseParams.hasReinforcement = false;
        break;

      case 'error':
        baseParams.quantity = -1; // Invalid
        baseParams.length = 0; // Invalid
        baseParams.hasReinforcement = true;
        break;
    }

    return baseParams;
  }

  /**
   * Generate test data for specific components (for testing specific scenarios)
   */
  async generateComponentTestData(
    componentIds: string[],
    scenario: 'normal' | 'edge-case' | 'error'
  ): Promise<TestDataResult['components']> {
    const components = await prisma.component.findMany({
      where: { id: { in: componentIds } },
      select: {
        id: true,
        sku: true,
        name: true,
        currentStock: true,
      },
    });

    return components.map((comp) => ({
      id: comp.id,
      sku: comp.sku,
      name: comp.name,
      currentStock: this.generateStock(scenario, Number(comp.currentStock)),
    }));
  }
}
