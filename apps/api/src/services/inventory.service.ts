import { PrismaClient, Component, InventorySnapshot } from '@prisma/client';
import { InventoryRepository, AdjustmentFilters } from '../repositories/inventory.repository';
import { ComponentRepository } from '../repositories/component.repository';
import { SnapshotRepository } from '../repositories/snapshot.repository';
import { AdjustmentType, SnapshotData, BulkAdjustmentItem, BulkAdjustmentResult } from '@shared/types';
import { AppError } from '../utils/errors';
import { FormulaEvaluationService } from './workflow-validation/formula-evaluation.service';
import { logger } from '../utils/logger';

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

// Singleton formula service instance for consumption operations
const formulaService = new FormulaEvaluationService();

/**
 * Helper function to consume a single component
 * Used by both required and conditional component consumption
 */
async function consumeSingleComponent(
  componentId: string,
  quantity: number,
  strapUid: string,
  tx: any,
  userId?: string,
  isConditional: boolean = false
): Promise<void> {
  // Use SELECT FOR UPDATE to lock the row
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

  // Decrement stock and deallocate
  await tx.component.update({
    where: { id: componentId },
    data: {
      currentStock: currentStock - quantity,
      allocatedQuantity: Math.max(0, allocatedQuantity - quantity),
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
      quantityChange: -quantity,
      reason: `Step completion for strap ${strapUid}${isConditional ? ' (conditional)' : ''}`,
      relatedStrapId: strapUid,
      performedAt: new Date(),
      performedBy: userId || 'system',
    },
  });
}

/**
 * Consume resources for a workflow step
 * AC #1 - Handles both required components and conditional components
 *
 * @param step - The workflow step containing requiredComponents and conditionalComponents
 * @param strapUid - The strap UID for tracking
 * @param consumptionOverrides - Optional overrides for component quantities
 * @param tx - Prisma transaction client
 * @param userId - User performing the action
 * @param context - Context object for evaluating conditional expressions (e.g., { size: 'S' })
 */
export async function consumeStepResources(
  step: any,
  strapUid: string,
  consumptionOverrides: Record<string, number> | undefined,
  tx: any,
  userId?: string,
  context?: Record<string, any>
): Promise<void> {
  const requiredComponents = step.requiredComponents || [];
  const conditionalComponents = step.conditionalComponents || [];

  logger.info(`consumeStepResources called`, {
    strapUid,
    stepName: step.name,
    stepType: step.type,
    requiredComponentsCount: requiredComponents.length,
    conditionalComponentsCount: conditionalComponents.length,
    context,
  });

  // Process required components
  for (const requirement of requiredComponents) {
    // Only consume if consumeOnComplete is true
    if (!requirement.consumeOnComplete) {
      continue;
    }

    const componentId = requirement.componentId;
    let quantity = formulaService.resolveQuantity(requirement.quantity, context || {});

    // Apply overrides if provided
    if (consumptionOverrides && consumptionOverrides[componentId] !== undefined) {
      quantity = consumptionOverrides[componentId];
    }

    await consumeSingleComponent(componentId, quantity, strapUid, tx, userId, false);
  }

  // Process conditional components
  for (const conditional of conditionalComponents) {
    // Only consume if consumeOnComplete is true
    if (!conditional.consumeOnComplete) {
      logger.info(`Skipping conditional component - consumeOnComplete is false`, {
        componentId: conditional.componentId,
        condition: conditional.condition,
      });
      continue;
    }

    // Evaluate the condition against the provided context
    const shouldConsume = formulaService.shouldConsumeComponent(
      conditional.condition,
      context || {}
    );

    logger.info(`Evaluated conditional component`, {
      componentId: conditional.componentId,
      condition: conditional.condition,
      context: context || {},
      shouldConsume,
    });

    if (shouldConsume) {
      const componentId = conditional.componentId;
      let quantity = formulaService.resolveQuantity(conditional.quantity, context || {});

      // Apply overrides if provided
      if (consumptionOverrides && consumptionOverrides[componentId] !== undefined) {
        quantity = consumptionOverrides[componentId];
      }

      logger.info(`Consuming conditional component`, {
        componentId,
        quantity,
        condition: conditional.condition,
        strapUid,
      });

      await consumeSingleComponent(componentId, quantity, strapUid, tx, userId, true);
    }
  }
}

/**
 * Helper function to revert a single component consumption
 */
async function revertSingleComponent(
  componentId: string,
  adjustment: any,
  strapUid: string,
  userId: string,
  tx: any
): Promise<void> {
  const quantity = Math.abs(Number(adjustment.quantityChange));

  const component = await tx.component.findUnique({
    where: { id: componentId },
    select: { currentStock: true, allocatedQuantity: true },
  });

  if (!component) {
    throw new AppError(`Component ${componentId} not found`, 404);
  }

  const currentStock = Number(component.currentStock || 0);
  const allocatedQuantity = Number(component.allocatedQuantity || 0);

  // Increment stock and re-allocate
  await tx.component.update({
    where: { id: componentId },
    data: {
      currentStock: currentStock + quantity,
      allocatedQuantity: allocatedQuantity + quantity,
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
      quantityChange: quantity,
      reason: `Step undo for strap ${strapUid}`,
      relatedStrapId: strapUid,
      performedAt: new Date(),
      performedBy: userId,
    },
  });
}

/**
 * Revert resource consumption for a workflow step (used in undo)
 * AC #6 - Handles both required and conditional components
 *
 * For conditional components, we find all consumption adjustments for the strap
 * and revert them, since the adjustment records track what was actually consumed.
 */
export async function revertStepConsumption(
  step: any,
  strapUid: string,
  userId: string,
  tx: any
): Promise<void> {
  const requiredComponents = step.requiredComponents || [];
  const conditionalComponents = step.conditionalComponents || [];

  // Collect all component IDs that could have been consumed
  const componentIdsToCheck: string[] = [];

  for (const requirement of requiredComponents) {
    if (requirement.consumeOnComplete) {
      componentIdsToCheck.push(requirement.componentId);
    }
  }

  for (const conditional of conditionalComponents) {
    if (conditional.consumeOnComplete) {
      componentIdsToCheck.push(conditional.componentId);
    }
  }

  // Find and revert consumption adjustments for each component
  for (const componentId of componentIdsToCheck) {
    // Find the most recent consumption adjustment for this component and strap
    const adjustment = await tx.inventoryAdjustment.findFirst({
      where: {
        componentId,
        relatedStrapId: strapUid,
        adjustmentType: 'Consumption',
      },
      orderBy: { performedAt: 'desc' },
    });

    if (!adjustment) {
      // No adjustment found for this component - it wasn't consumed (condition may have been false)
      continue;
    }

    logger.info(`Reverting consumption for component`, {
      componentId,
      strapUid,
      quantity: Math.abs(Number(adjustment.quantityChange)),
    });

    await revertSingleComponent(componentId, adjustment, strapUid, userId, tx);
  }
}
