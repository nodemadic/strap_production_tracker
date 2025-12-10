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

    // Story 4.5.4 AC #2: Get only Published workflows for production
    const workflows = await prisma.workflow.findMany({
      where: {
        isActive: true,
        status: 'Published', // Only show Published workflows on Production page
      },
      select: {
        id: true,
        name: true,
        productLine: true,
        status: true,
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
 *
 * Note: Excludes straps with Shipped status (shipped straps are no longer in completed inventory)
 */
export async function getCompletedInventory(
  filters?: CompletedInventoryFilters
): Promise<CompletedInventoryResponse> {
  try {
    const page = filters?.page || 1;
    const limit = filters?.limit || 50;
    const skip = (page - 1) * limit;

    logger.info('Fetching completed inventory', {
      filters: {
        productType: filters?.productType,
        size: filters?.size,
        searchQuery: filters?.searchQuery,
        startDate: filters?.startDate,
        endDate: filters?.endDate
      },
      page,
      limit
    });

    // Build where clause - query straps directly with status = Complete
    // Exclude Shipped straps as they are no longer in completed inventory
    const whereClause: any = {
      status: 'Complete', // Only Complete, not Shipped
    };

    // Filter by product type (workflow product line)
    if (filters?.productType) {
      whereClause.workflow = {
        productLine: filters.productType,
      };
    }

    // Filter by date range (using completedAt for completion date)
    if (filters?.startDate || filters?.endDate) {
      whereClause.completedAt = {};
      if (filters.startDate) {
        whereClause.completedAt.gte = filters.startDate;
      }
      if (filters.endDate) {
        // Set endDate to end of day (23:59:59.999) to include full day
        const endOfDay = new Date(filters.endDate);
        endOfDay.setHours(23, 59, 59, 999);
        whereClause.completedAt.lte = endOfDay;
      }
    }

    // Search by UID
    if (filters?.searchQuery) {
      whereClause.uid = {
        contains: filters.searchQuery,
        mode: 'insensitive',
      };
    }

    // Filter by size
    if (filters?.size) {
      // Handle "N/A" as null size
      if (filters.size === 'N/A') {
        whereClause.size = null;
      } else {
        whereClause.size = filters.size;
      }
    }


    // Fetch completed straps directly from Strap table
    const [straps, total] = await Promise.all([
      prisma.strap.findMany({
        where: whereClause,
        include: {
          workflow: true,
          finishedStrap: true, // Include finished strap data if available
          pcb: true, // Include primary PCB data
          currentPCB: true, // Include currently assigned PCB
          order: true, // Include order for allocation info
        },
        orderBy: {
          updatedAt: 'desc',
        },
        skip,
        take: limit,
      }),
      prisma.strap.count({ where: whereClause }),
    ]);

    // Format response (AC #2)
    const items: CompletedInventoryItem[] = straps.map((strap) => {
      // Collect PCB serial numbers - both from historical pcb and current PCB
      const pcbSerialNumbers: string[] = [];
      if (strap.currentPCB?.serialNumber) {
        pcbSerialNumbers.push(strap.currentPCB.serialNumber);
      } else if (strap.pcb?.serialNumber) {
        // Fallback to historical PCB if no current PCB
        pcbSerialNumbers.push(strap.pcb.serialNumber);
      }

      // Debug log to check what data we have
      logger.debug('Strap data for completed inventory', {
        uid: strap.uid,
        workflowVersion: strap.workflowVersion,
        workflowVersionFromWorkflow: strap.workflow?.version,
        hasWorkflowVersion: 'workflowVersion' in strap,
      });

      // Get order customer info if allocated
      const orderCustomer = strap.order?.customer as any;
      const customerName = orderCustomer?.name || orderCustomer?.company || null;

      return {
        uid: strap.uid,
        productType: strap.workflow.productLine,
        completedAt: strap.finishedStrap?.completedAt || strap.updatedAt, // Use finishedStrap date if available
        components: strap.finishedStrap?.componentSnapshot || [], // Component snapshot from finishedStrap if available
        size: strap.size || extractSize(strap.finishedStrap?.componentSnapshot), // Use strap size or extract from components
        workflowId: strap.workflowId,
        workflowName: strap.workflow.name,
        workflowVersion: strap.workflowVersion || strap.workflow?.version || 1, // Use strap's workflowVersion, fallback to workflow version or default to 1
        pcbSerialNumbers: pcbSerialNumbers.length > 0 ? pcbSerialNumbers : undefined,
        // Allocation tracking fields
        isAllocated: strap.isAllocated || false,
        allocatedToOrder: strap.order?.orderNumber || null,
        allocatedToCustomer: customerName,
        // Sign-out tracking fields (signedOutBy stores username for display)
        isSignedOut: strap.finishedStrap?.isSignedOut || false,
        signedOutBy: strap.finishedStrap?.signedOutBy || null,
        signedOutAt: strap.finishedStrap?.signedOutAt || null,
        signOutReason: strap.finishedStrap?.signOutReason || null,
        expectedReturnDate: strap.finishedStrap?.expectedReturnDate || null,
      };
    });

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

    // Ensure we return a string, not an object
    if (sizeComponent) {
      // If value is a string, return it
      if (typeof sizeComponent.value === 'string') {
        return sizeComponent.value;
      }
      // If name is a string, return it
      if (typeof sizeComponent.name === 'string') {
        return sizeComponent.name;
      }
      // If it's an object, try to extract a meaningful value
      if (typeof sizeComponent.value === 'object' && sizeComponent.value !== null) {
        // Try common properties that might contain the size
        return sizeComponent.value.size || sizeComponent.value.value || undefined;
      }
    }
  }
  return undefined;
}
