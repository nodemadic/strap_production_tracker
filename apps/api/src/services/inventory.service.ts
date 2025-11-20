import { PrismaClient, Component, InventorySnapshot } from '@prisma/client';
import { InventoryRepository, AdjustmentFilters } from '../repositories/inventory.repository';
import { ComponentRepository } from '../repositories/component.repository';
import { SnapshotRepository } from '../repositories/snapshot.repository';
import { AdjustmentType, SnapshotData, BulkAdjustmentItem, BulkAdjustmentResult } from '@shared/types';
import { AppError } from '../utils/errors';

/**
 * Service for inventory management business logic
 */
export class InventoryService {
  constructor(
    private prisma: PrismaClient,
    private inventoryRepo: InventoryRepository,
    private componentRepo: ComponentRepository,
    private snapshotRepo: SnapshotRepository
  ) {}

  /**
   * Adjust inventory for a single component
   * Uses database transaction to ensure atomicity
   */
  async adjustInventory(
    componentId: string,
    adjustmentType: AdjustmentType,
    quantity: number,
    reason: string,
    userId: string
  ): Promise<Component> {
    return await this.prisma.$transaction(async (tx) => {
      // Get component with current stock (row lock for update)
      const component = await this.componentRepo.findByIdForUpdate(componentId, tx);

      if (!component) {
        throw new AppError('Component not found', 404);
      }

      if (!component.isActive) {
        throw new AppError('Cannot adjust inventory for inactive component', 400);
      }

      // Calculate new quantity based on adjustment type
      let newQuantity: number;
      const previousQuantity = Number(component.currentStock);

      switch (adjustmentType) {
        case 'Increment':
          newQuantity = previousQuantity + quantity;
          break;
        case 'Decrement':
          newQuantity = previousQuantity - quantity;
          if (newQuantity < 0) {
            throw new AppError('Cannot reduce stock below zero', 400);
          }
          break;
        case 'Recount':
          newQuantity = quantity; // Set to exact count
          break;
        case 'Consumption':
          newQuantity = previousQuantity - quantity;
          if (newQuantity < 0) {
            throw new AppError('Insufficient stock for consumption', 400);
          }
          break;
        default:
          throw new AppError(`Invalid adjustment type: ${adjustmentType}`, 400);
      }

      const quantityChange = newQuantity - previousQuantity;

      // Create adjustment record
      await this.inventoryRepo.create({
        componentId,
        adjustmentType,
        previousQuantity,
        newQuantity,
        quantityChange,
        reason,
        performedBy: userId,
        performedAt: new Date(),
      }, tx);

      // Update component stock
      const updated = await this.componentRepo.update(
        componentId,
        { currentStock: newQuantity },
        tx
      );

      return updated;
    });
  }

  /**
   * Bulk adjust inventory for multiple components
   * Uses partial success pattern - individual failures don't roll back successful adjustments
   */
  async bulkAdjustInventory(
    adjustments: BulkAdjustmentItem[],
    userId: string
  ): Promise<BulkAdjustmentResult[]> {
    const results: BulkAdjustmentResult[] = [];

    // Process each adjustment individually (not in a single transaction)
    // This allows partial success - some adjustments can succeed while others fail
    for (const adj of adjustments) {
      try {
        const result = await this.adjustInventory(
          adj.componentId,
          adj.adjustmentType,
          adj.quantity,
          adj.reason,
          userId
        );
        results.push({
          success: true,
          componentId: adj.componentId,
          data: result,
        });
      } catch (error: any) {
        // Catch individual failures and continue processing
        results.push({
          success: false,
          componentId: adj.componentId,
          error: error.message || 'Unknown error occurred',
        });
      }
    }

    return results;
  }

  /**
   * Create an inventory snapshot for month-end reconciliation
   */
  async createSnapshot(
    name: string,
    description: string | undefined,
    userId: string
  ): Promise<InventorySnapshot> {
    // Fetch all active components with current inventory levels
    const components = await this.componentRepo.findMany(
      { isActive: true }
    );

    const snapshotData: SnapshotData = {
      snapshotDate: new Date(),
      components: components.map((c) => ({
        componentId: c.id,
        sku: c.sku,
        name: c.name,
        currentStock: Number(c.currentStock),
        reorderThreshold: Number(c.reorderThreshold),
      })),
    };

    return await this.snapshotRepo.createSnapshot(
      name,
      description,
      snapshotData,
      userId
    );
  }

  /**
   * Get adjustment history with filtering and pagination
   */
  async getAdjustmentHistory(filters: AdjustmentFilters = {}) {
    return this.inventoryRepo.findAdjustments(filters);
  }

  /**
   * Get current inventory levels with filtering
   */
  async getInventoryLevels(filters: {
    category?: string;
    lowStock?: boolean;
    includeInactive?: boolean;
  } = {}) {
    if (filters.lowStock) {
      // Use the materialized view for low stock query
      return this.inventoryRepo.getLowStockComponents();
    }

    // Standard query with filters
    const { components } = await this.componentRepo.findAll({
      category: filters.category as any,
      includeInactive: filters.includeInactive,
    });

    // Calculate stock variance for each component
    return components.map((c) => ({
      id: c.id,
      sku: c.sku,
      name: c.name,
      category: c.category,
      currentStock: Number(c.currentStock),
      reorderThreshold: Number(c.reorderThreshold),
      stockVariance: Number(c.currentStock) - Number(c.reorderThreshold),
      unitOfMeasure: c.unitOfMeasure,
      isActive: c.isActive,
    }));
  }
}

/**
 * Story 4.4: Production Step Execution - Task 5
 * Export functions for use in strap.service.ts
 */

/**
 * Consume resources for a workflow step
 * AC #1
 */
export async function consumeStepResources(
  step: any,
  strapUid: string,
  consumptionOverrides: Record<string, number> | undefined,
  tx: any,
  userId?: string
): Promise<void> {
  const requiredComponents = step.requiredComponents || [];

  for (const requirement of requiredComponents) {
    // Only consume if consumeOnComplete is true
    if (!requirement.consumeOnComplete) {
      continue;
    }

    const componentId = requirement.componentId;
    let quantity = requirement.quantity;

    // Apply overrides if provided
    if (consumptionOverrides && consumptionOverrides[componentId] !== undefined) {
      quantity = consumptionOverrides[componentId];
    }

    // Use SELECT FOR UPDATE to lock the row
    // Story 4.5.3 ISSUE 3: Include allocated_quantity in SELECT
    const result = await tx.$queryRaw<{ id: string; current_stock: bigint; allocated_quantity: bigint }[]>`
      SELECT id, current_stock, allocated_quantity
      FROM components
      WHERE id = ${componentId}
      FOR UPDATE
    `;

    const component = result[0];
    if (!component) {
      throw new AppError(`Component ${componentId} not found`, 404);
    }

    const currentStock = Number(component.current_stock);
    const allocatedQuantity = Number(component.allocated_quantity);

    if (currentStock < quantity) {
      // Get component name for better error message
      const comp = await tx.component.findUnique({
        where: { id: componentId },
        select: { name: true },
      });
      throw new AppError(
        `Cannot complete step: Insufficient inventory for component ${comp?.name || componentId}. Required: ${quantity}, Available: ${currentStock}`,
        422
      );
    }

    // Decrement stock and deallocate (Story 4.5.3 ISSUE 3)
    await tx.component.update({
      where: { id: componentId },
      data: {
        currentStock: currentStock - quantity,
        allocatedQuantity: Math.max(0, allocatedQuantity - quantity), // Deallocate the consumed quantity
        updatedAt: new Date(),
      },
    });

    // Create inventory adjustment record
    await tx.inventoryAdjustment.create({
      data: {
        componentId,
        adjustmentType: 'Consumption',
        previousQuantity: currentStock,
        newQuantity: currentStock - quantity,
        quantityChange: -quantity, // Negative for consumption
        reason: `Step completion for strap ${strapUid}`,
        relatedStrapId: strapUid,
        performedAt: new Date(),
        performedBy: userId || 'system', // Use provided userId or 'system'
      },
    });
  }
}

/**
 * Revert resource consumption for a workflow step (used in undo)
 * AC #6
 */
export async function revertStepConsumption(
  step: any,
  strapUid: string,
  tx: any
): Promise<void> {
  const requiredComponents = step.requiredComponents || [];

  for (const requirement of requiredComponents) {
    // Only revert if it was consumed on complete
    if (!requirement.consumeOnComplete) {
      continue;
    }

    const componentId = requirement.componentId;

    // Find the consumption adjustment to revert
    const adjustment = await tx.inventoryAdjustment.findFirst({
      where: {
        componentId,
        relatedStrapId: strapUid,
        adjustmentType: 'Consumption',
      },
      orderBy: { performedAt: 'desc' },
    });

    if (!adjustment) {
      // No adjustment found, skip
      continue;
    }

    const quantity = Number(adjustment.quantity);

    // Use SELECT FOR UPDATE to lock the row
    // Story 4.5.3 ISSUE 3: Include allocated_quantity
    const result = await tx.$queryRaw<{ id: string; current_stock: bigint; allocated_quantity: bigint }[]>`
      SELECT id, current_stock, allocated_quantity
      FROM components
      WHERE id = ${componentId}
      FOR UPDATE
    `;

    const component = result[0];
    if (!component) {
      throw new AppError(`Component ${componentId} not found`, 404);
    }

    const currentStock = Number(component.current_stock);
    const allocatedQuantity = Number(component.allocated_quantity);

    // Increment stock and re-allocate (Story 4.5.3 ISSUE 3: revert consumption)
    await tx.component.update({
      where: { id: componentId },
      data: {
        currentStock: currentStock + quantity,
        allocatedQuantity: allocatedQuantity + quantity, // Re-allocate since we're reverting consumption
        updatedAt: new Date(),
      },
    });

    // Create reversal adjustment record
    await tx.inventoryAdjustment.create({
      data: {
        componentId,
        adjustmentType: 'Increment',
        previousQuantity: currentStock,
        newQuantity: currentStock + quantity,
        quantity,
        reason: `Step undo for strap ${strapUid}`,
        relatedStrapId: strapUid,
        performedAt: new Date(),
        performedBy: 'system', // Will be updated by controller to actual user
      },
    });
  }
}
