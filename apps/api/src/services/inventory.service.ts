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
    const components = await this.componentRepo.findMany({
      where: { isActive: true },
    });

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
