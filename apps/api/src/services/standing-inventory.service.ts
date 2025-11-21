import { PrismaClient, StandingInventory, Prisma, TrackingMode } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { logger } from '../utils/logger';

/**
 * Story 4.5.4: Standing Inventory Service
 * AC #6: System supports configurable tracking: per size (S/M/L/XL) OR total across all sizes
 * AC #7: When a strap with Published workflow is marked complete, standing inventory auto-increments
 * AC #8, #10: Modal dialog allows setting current count and target count with save/cancel actions
 */

class StandingInventoryService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = prisma;
  }

  /**
   * Fetch all active standing inventory items with actual completed counts
   */
  async getAll(filters?: { productLine?: string; isActive?: boolean }): Promise<StandingInventory[]> {
    try {
      const where: Prisma.StandingInventoryWhereInput = {};

      if (filters?.productLine) {
        where.productLine = filters.productLine;
      }

      if (filters?.isActive !== undefined) {
        where.isActive = filters.isActive;
      } else {
        where.isActive = true; // Default to active items only
      }

      const items = await this.prisma.standingInventory.findMany({
        where,
        include: {
          adjustments: {
            take: 5,
            orderBy: { adjustedAt: 'desc' }
          }
        },
        orderBy: [
          { productLine: 'asc' },
          { size: 'asc' }
        ]
      });

      // Calculate actual current counts from completed straps
      const itemsWithActualCounts = await Promise.all(items.map(async (item) => {
        const actualCount = await this.calculateActualCount(item.productLine, item.size, item.trackingMode);
        return {
          ...item,
          currentCount: actualCount // Override with actual count from database
        };
      }));

      return itemsWithActualCounts;
    } catch (error) {
      logger.error('Error fetching standing inventory:', error);
      throw error;
    }
  }

  /**
   * Fetch specific inventory item by ID
   */
  async getById(id: string): Promise<StandingInventory | null> {
    try {
      const item = await this.prisma.standingInventory.findUnique({
        where: { id },
        include: {
          adjustments: {
            include: {
              adjuster: {
                select: {
                  id: true,
                  name: true,
                  email: true
                }
              }
            },
            orderBy: { adjustedAt: 'desc' }
          }
        }
      });

      return item;
    } catch (error) {
      logger.error(`Error fetching standing inventory item ${id}:`, error);
      throw error;
    }
  }

  /**
   * Create new standing inventory target
   */
  async create(data: {
    productLine: string;
    targetCount: number;
    trackingMode: TrackingMode;
    size?: string;
  }): Promise<StandingInventory> {
    try {
      // Check for existing inventory with same productLine and size combination
      const existing = await this.prisma.standingInventory.findFirst({
        where: {
          productLine: data.productLine,
          size: data.size || null,
          isActive: true
        }
      });

      if (existing) {
        throw new Error(`Active standing inventory already exists for product line ${data.productLine}${data.size ? ` size ${data.size}` : ''}`);
      }

      const item = await this.prisma.standingInventory.create({
        data: {
          productLine: data.productLine,
          targetCount: data.targetCount,
          currentCount: 0,
          trackingMode: data.trackingMode,
          size: data.size || null
        }
      });

      logger.info(`Created standing inventory: ${item.id} for ${data.productLine}${data.size ? ` size ${data.size}` : ''}`);
      return item;
    } catch (error) {
      logger.error('Error creating standing inventory:', error);
      throw error;
    }
  }

  /**
   * Update counts with audit trail
   */
  async updateCounts(
    id: string,
    currentCount?: number,
    targetCount?: number,
    userId?: string,
    reason?: string
  ): Promise<StandingInventory> {
    try {
      const existing = await this.getById(id);

      if (!existing) {
        throw new Error(`Standing inventory item ${id} not found`);
      }

      if (!existing.isActive) {
        throw new Error(`Standing inventory item ${id} is not active`);
      }

      // Use transaction to ensure atomicity
      const updated = await this.prisma.$transaction(async (tx) => {
        // Update the inventory counts
        const updateData: Prisma.StandingInventoryUpdateInput = {};

        if (currentCount !== undefined) {
          updateData.currentCount = currentCount;
        }

        if (targetCount !== undefined) {
          updateData.targetCount = targetCount;
        }

        const updatedItem = await tx.standingInventory.update({
          where: { id },
          data: updateData
        });

        // Create audit trail entry if userId is provided and counts changed
        if (userId && (currentCount !== undefined && currentCount !== existing.currentCount)) {
          await tx.standingInventoryAdjustment.create({
            data: {
              inventoryId: id,
              previousCount: existing.currentCount,
              newCount: currentCount,
              adjustedBy: userId,
              reason: reason || 'Manual count update'
            }
          });
        }

        return updatedItem;
      });

      logger.info(`Updated standing inventory counts for ${id}: current=${currentCount}, target=${targetCount}`);
      return updated;
    } catch (error) {
      logger.error(`Error updating standing inventory ${id}:`, error);
      throw error;
    }
  }

  /**
   * Adjust current count by delta amount
   */
  async adjustCount(
    id: string,
    delta: number,
    userId: string,
    reason: string
  ): Promise<StandingInventory> {
    try {
      const existing = await this.getById(id);

      if (!existing) {
        throw new Error(`Standing inventory item ${id} not found`);
      }

      if (!existing.isActive) {
        throw new Error(`Standing inventory item ${id} is not active`);
      }

      const newCount = existing.currentCount + delta;

      if (newCount < 0) {
        throw new Error(`Adjustment would result in negative count: ${newCount}`);
      }

      // Use transaction for atomicity
      const updated = await this.prisma.$transaction(async (tx) => {
        // Update the current count
        const updatedItem = await tx.standingInventory.update({
          where: { id },
          data: { currentCount: newCount }
        });

        // Create audit trail entry
        await tx.standingInventoryAdjustment.create({
          data: {
            inventoryId: id,
            previousCount: existing.currentCount,
            newCount: newCount,
            adjustedBy: userId,
            reason
          }
        });

        return updatedItem;
      });

      logger.info(`Adjusted standing inventory ${id} by ${delta}: ${existing.currentCount} -> ${newCount}`);
      return updated;
    } catch (error) {
      logger.error(`Error adjusting standing inventory ${id}:`, error);
      throw error;
    }
  }

  /**
   * Auto-increment standing inventory when strap is completed
   * AC #7: Called when strap with Published workflow is marked complete
   */
  async autoIncrementOnCompletion(
    workflowId: string,
    strapSize?: string | null,
    userId?: string
  ): Promise<void> {
    try {
      // Get the workflow to determine product line
      const workflow = await this.prisma.workflow.findUnique({
        where: { id: workflowId },
        select: {
          id: true,
          productLine: true,
          status: true
        }
      });

      if (!workflow) {
        logger.warn(`Workflow ${workflowId} not found for auto-increment`);
        return;
      }

      // Only increment for Published workflows (AC #7)
      if (workflow.status !== 'Published') {
        logger.debug(`Workflow ${workflowId} is not Published (status: ${workflow.status}), skipping auto-increment`);
        return;
      }

      // Find matching standing inventory item
      const inventoryItem = await this.prisma.standingInventory.findFirst({
        where: {
          productLine: workflow.productLine,
          isActive: true,
          OR: [
            // If tracking TOTAL, match items with no size
            { trackingMode: 'TOTAL', size: null },
            // If tracking PER_SIZE, match items with the specific size
            { trackingMode: 'PER_SIZE', size: strapSize || undefined }
          ]
        }
      });

      if (!inventoryItem) {
        logger.debug(`No active standing inventory found for product line ${workflow.productLine}${strapSize ? ` size ${strapSize}` : ''}`);
        return;
      }

      // Auto-increment the current count
      await this.prisma.$transaction(async (tx) => {
        const newCount = inventoryItem.currentCount + 1;

        // Update the count
        await tx.standingInventory.update({
          where: { id: inventoryItem.id },
          data: { currentCount: newCount }
        });

        // Create audit trail if userId provided
        if (userId) {
          await tx.standingInventoryAdjustment.create({
            data: {
              inventoryId: inventoryItem.id,
              previousCount: inventoryItem.currentCount,
              newCount: newCount,
              adjustedBy: userId,
              reason: 'Auto-increment on strap completion'
            }
          });
        }
      });

      logger.info(`Auto-incremented standing inventory for ${workflow.productLine}${strapSize ? ` size ${strapSize}` : ''}: ${inventoryItem.currentCount} -> ${inventoryItem.currentCount + 1}`);
    } catch (error) {
      // Don't throw error for auto-increment failures - log and continue
      logger.error('Error auto-incrementing standing inventory:', error);
    }
  }

  /**
   * Deactivate a standing inventory item (soft delete)
   */
  async deactivate(id: string): Promise<StandingInventory> {
    try {
      const updated = await this.prisma.standingInventory.update({
        where: { id },
        data: { isActive: false }
      });

      logger.info(`Deactivated standing inventory item ${id}`);
      return updated;
    } catch (error) {
      logger.error(`Error deactivating standing inventory ${id}:`, error);
      throw error;
    }
  }

  /**
   * Calculate actual count of completed straps from database
   * This ensures the displayed count matches reality
   */
  private async calculateActualCount(productLine: string, size: string | null, trackingMode: TrackingMode): Promise<number> {
    try {
      // Build where clause based on tracking mode
      const whereClause: any = {
        status: 'Complete', // Only count completed straps
        workflow: {
          productLine: productLine,
          status: 'Published' // Only count straps from published workflows
        }
      };

      // If tracking per size, filter by size
      if (trackingMode === 'PER_SIZE' && size) {
        whereClause.size = size;
      }
      // If tracking total, count all sizes for this product line

      const count = await this.prisma.strap.count({
        where: whereClause
      });

      logger.debug(`Calculated actual count for ${productLine}${size ? ` size ${size}` : ''}: ${count}`);
      return count;
    } catch (error) {
      logger.error(`Error calculating actual count for ${productLine}:`, error);
      return 0; // Return 0 on error to avoid breaking the UI
    }
  }
}

export default new StandingInventoryService();