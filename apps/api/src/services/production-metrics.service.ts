/**
 * Production Metrics Service
 * Story 4.5.2: Dashboard & Production Page Enhancements
 * Handles production metrics calculation and completed inventory queries
 */

import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import {
  WorkflowProductionMetrics,
  ProductionMetricsResponse,
  CompletedInventoryItem,
  CompletedInventoryFilters,
  CompletedInventoryResponse,
} from '@strap-tracker/shared/types';

/**
 * Get production metrics for all workflows
 * Story 4.5.2 - Phase 1: AC #4, #5, #7, #8
 *
 * Calculates:
 * - Planning bucket count: straps with status 'Queued' (planning phase)
 * - In-production count: straps with status 'InProgress', 'Blocked', or 'Testing'
 */
export async function getProductionMetrics(): Promise<ProductionMetricsResponse> {
  try {
    logger.info('Fetching production metrics for all workflows');

    // Get all active workflows
    const workflows = await prisma.workflow.findMany({
      where: {
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        productLine: true,
      },
    });

    // Calculate metrics for each workflow
    const metricsPromises = workflows.map(async (workflow) => {
      // Planning bucket count (AC #7)
      // Count straps with 'Queued' status (planning phase before production starts)
      const planningCount = await prisma.strap.count({
        where: {
          workflowId: workflow.id,
          status: 'Queued',
        },
      });

      // In-production count (AC #8)
      // Count straps actively being worked on
      const inProductionCount = await prisma.strap.count({
        where: {
          workflowId: workflow.id,
          status: {
            in: ['InProgress', 'Blocked', 'Testing'],
          },
        },
      });

      // Optional: completed count for reference
      const completedCount = await prisma.strap.count({
        where: {
          workflowId: workflow.id,
          status: 'Complete',
        },
      });

      return {
        workflowId: workflow.id,
        workflowName: workflow.name,
        productLine: workflow.productLine,
        planningBucketCount: planningCount,
        inProductionCount: inProductionCount,
        completedCount: completedCount,
      } as WorkflowProductionMetrics;
    });

    const metrics = await Promise.all(metricsPromises);

    logger.info('Production metrics calculated successfully', {
      workflowCount: workflows.length,
      totalPlanning: metrics.reduce((sum, m) => sum + m.planningBucketCount, 0),
      totalInProduction: metrics.reduce((sum, m) => sum + m.inProductionCount, 0),
    });

    return {
      metrics,
      timestamp: new Date(),
    };
  } catch (error) {
    logger.error('Error fetching production metrics:', error);
    throw new AppError('Failed to fetch production metrics', 500);
  }
}

/**
 * Get completed inventory with filtering and pagination
 * Story 4.5.2 - Phase 1: AC #1, #2, #3, #9
 *
 * Returns all completed straps with:
 * - UID
 * - Product type (workflow/product line)
 * - Completion date
 * - Components
 * - Size (if available)
 */
export async function getCompletedInventory(
  filters?: CompletedInventoryFilters
): Promise<CompletedInventoryResponse> {
  try {
    const page = filters?.page || 1;
    const limit = filters?.limit || 50;
    const skip = (page - 1) * limit;

    logger.info('Fetching completed inventory', { filters, page, limit });

    // Build where clause
    const whereClause: any = {};

    // Filter by product type (workflow product line)
    if (filters?.productType) {
      whereClause.strap = {
        workflow: {
          productLine: filters.productType,
        },
      };
    }

    // Filter by date range
    if (filters?.startDate || filters?.endDate) {
      whereClause.completedAt = {};
      if (filters.startDate) {
        whereClause.completedAt.gte = filters.startDate;
      }
      if (filters.endDate) {
        whereClause.completedAt.lte = filters.endDate;
      }
    }

    // Search by UID
    if (filters?.searchQuery) {
      whereClause.strap = {
        ...(whereClause.strap || {}),
        uid: {
          contains: filters.searchQuery,
          mode: 'insensitive',
        },
      };
    }

    // Fetch completed straps from FinishedStrap table with pagination
    const [finishedStraps, total] = await Promise.all([
      prisma.finishedStrap.findMany({
        where: whereClause,
        include: {
          strap: {
            include: {
              workflow: true,
            },
          },
        },
        orderBy: {
          completedAt: 'desc',
        },
        skip,
        take: limit,
      }),
      prisma.finishedStrap.count({ where: whereClause }),
    ]);

    // Format response (AC #2)
    const items: CompletedInventoryItem[] = finishedStraps.map((fs) => ({
      uid: fs.strap.uid,
      productType: fs.strap.workflow.productLine,
      completedAt: fs.completedAt,
      components: fs.componentSnapshot, // Component snapshot at completion
      size: extractSize(fs.componentSnapshot), // Extract size if available
      workflowId: fs.strap.workflowId,
      workflowName: fs.strap.workflow.name,
    }));

    logger.info('Completed inventory retrieved successfully', {
      total,
      page,
      limit,
      itemsReturned: items.length,
    });

    return {
      items,
      total,
      page,
      limit,
    };
  } catch (error) {
    logger.error('Error fetching completed inventory:', error);
    throw new AppError('Failed to fetch completed inventory', 500);
  }
}

/**
 * Helper function to extract size information from component snapshot
 * This is a placeholder - actual implementation depends on how size is stored
 */
function extractSize(componentSnapshot: any): string | undefined {
  // If components contain size information, extract it
  // This is a simplified implementation - adjust based on actual data structure
  if (Array.isArray(componentSnapshot)) {
    const sizeComponent = componentSnapshot.find(
      (c: any) => c.componentId?.includes('size') || c.name?.includes('size')
    );
    return sizeComponent?.value || sizeComponent?.name;
  }
  return undefined;
}
