/**
 * Workflow Consumption Service
 * Story 3.3: Consumption reporting and tracking
 * AC #7 - Planned vs actual consumption analysis
 */

import { Workflow } from '@prisma/client';
import { prisma } from '../../utils/prisma';
import type {
  ConsumptionReportResponse,
  ConsumptionReportEntry,
  WorkflowStep,
} from '@strap-tracker/shared/types/workflow';

export class WorkflowConsumptionService {
  /**
   * Get consumption report for a workflow
   * AC #7: Consumption reports show planned vs actual for analysis
   */
  async getConsumptionReport(
    workflow: Workflow,
    filters?: {
      dateFrom?: Date;
      dateTo?: Date;
      componentId?: string;
      strapUid?: string;
    }
  ): Promise<ConsumptionReportResponse> {
    const steps = workflow.steps as unknown as WorkflowStep[];

    // Calculate planned consumption from workflow definition
    const plannedConsumption = new Map<string, number>();

    for (const step of steps) {
      // Sum up required components (ignoring conditionals and formulas for baseline plan)
      for (const rc of step.requiredComponents || []) {
        if (rc.consumeOnComplete && typeof rc.quantity === 'number') {
          const current = plannedConsumption.get(rc.componentId) || 0;
          plannedConsumption.set(rc.componentId, current + rc.quantity);
        }
      }
    }

    // Query actual consumption from inventory adjustments
    const whereClause: any = {
      adjustmentType: 'Consumption',
      relatedStrapId: { not: null },
    };

    if (filters?.componentId) {
      whereClause.componentId = filters.componentId;
    }

    if (filters?.strapUid) {
      // Filter directly by UID (relatedStrapId stores the strap UID, not ID)
      whereClause.relatedStrapId = filters.strapUid;
    }

    if (filters?.dateFrom || filters?.dateTo) {
      whereClause.performedAt = {};
      if (filters.dateFrom) {
        whereClause.performedAt.gte = filters.dateFrom;
      }
      if (filters.dateTo) {
        whereClause.performedAt.lte = filters.dateTo;
      }
    }

    const adjustments = await prisma.inventoryAdjustment.findMany({
      where: whereClause,
      include: {
        component: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Aggregate actual consumption by component
    const actualConsumption = new Map<string, { quantity: number; strapCount: Set<string> }>();

    for (const adj of adjustments) {
      if (!adj.relatedStrapId) continue;

      const existing = actualConsumption.get(adj.componentId) || {
        quantity: 0,
        strapCount: new Set<string>(),
      };

      existing.quantity += Math.abs(Number(adj.quantityChange));
      existing.strapCount.add(adj.relatedStrapId);

      actualConsumption.set(adj.componentId, existing);
    }

    // Build report entries
    const allComponentIds = new Set([
      ...plannedConsumption.keys(),
      ...actualConsumption.keys(),
    ]);

    const byComponent: ConsumptionReportEntry[] = [];
    let totalPlanned = 0;
    let totalActual = 0;

    for (const componentId of allComponentIds) {
      const planned = plannedConsumption.get(componentId) || 0;
      const actual = actualConsumption.get(componentId);
      const actualQty = actual?.quantity || 0;
      const strapCount = actual?.strapCount.size || 0;

      // Get component name
      const component = await prisma.component.findUnique({
        where: { id: componentId },
        select: { name: true },
      });

      const variance = actualQty - (planned * strapCount);
      const variancePercent = planned * strapCount > 0
        ? (variance / (planned * strapCount)) * 100
        : 0;

      byComponent.push({
        componentId,
        componentName: component?.name || 'Unknown',
        plannedQuantity: planned * strapCount,
        actualQuantity: actualQty,
        variance,
        variancePercent,
        strapCount,
      });

      totalPlanned += planned * strapCount;
      totalActual += actualQty;
    }

    const overallVariance = totalActual - totalPlanned;
    const overallVariancePercent = totalPlanned > 0 ? (overallVariance / totalPlanned) * 100 : 0;

    return {
      summary: {
        totalPlanned,
        totalActual,
        overallVariancePercent,
      },
      byComponent,
    };
  }
}
