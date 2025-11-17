/**
 * Component Service Layer
 * Handles business logic for component management
 */

import { Component, ComponentCategory } from '@prisma/client';
import { ComponentRepository, FindAllOptions } from '../repositories/component.repository';
import { prisma } from '../utils/prisma';
import { AppError, NotFoundError, ValidationError } from '../utils/errors';
import {
  CreateComponentInput,
  UpdateComponentInput,
  BulkImportInput,
  createComponentSchema,
  updateComponentSchema,
  bulkImportSchema,
} from '../schemas/component.schema';

export class ComponentService {
  private repository: ComponentRepository;

  constructor() {
    this.repository = new ComponentRepository(prisma);
  }

  /**
   * Create a new component
   * Validates SKU uniqueness and input data
   */
  async create(data: CreateComponentInput, userId?: string): Promise<Component> {
    // Validate input
    const validated = createComponentSchema.parse(data);

    // Check SKU uniqueness
    const existing = await this.repository.findBySku(validated.sku);
    if (existing) {
      throw new ValidationError(`Component with SKU "${validated.sku}" already exists`);
    }

    // Create component
    return this.repository.create({
      ...validated,
      createdBy: userId,
      updatedBy: userId,
    });
  }

  /**
   * Get all components with filtering, pagination, and sorting
   */
  async getAll(options: FindAllOptions = {}): Promise<{ components: Component[]; total: number }> {
    return this.repository.findAll(options);
  }

  /**
   * Get a single component by ID
   */
  async getById(id: string): Promise<Component> {
    const component = await this.repository.findById(id);
    if (!component) {
      throw new NotFoundError(`Component with ID "${id}" not found`);
    }
    return component;
  }

  /**
   * Get components by category
   */
  async getByCategory(category: ComponentCategory): Promise<Component[]> {
    return this.repository.findByCategory(category);
  }

  /**
   * Get components with low stock (at or below reorder threshold)
   */
  async getLowStock(): Promise<Component[]> {
    return this.repository.findLowStock();
  }

  /**
   * Update a component
   * Validates SKU uniqueness if SKU is being changed
   */
  async update(id: string, data: UpdateComponentInput, userId?: string): Promise<Component> {
    // Validate input
    const validated = updateComponentSchema.parse(data);

    // Check if component exists
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundError(`Component with ID "${id}" not found`);
    }

    // If SKU is being changed, check uniqueness
    if (validated.sku && validated.sku !== existing.sku) {
      const skuExists = await this.repository.findBySku(validated.sku);
      if (skuExists) {
        throw new ValidationError(`Component with SKU "${validated.sku}" already exists`);
      }
    }

    // Update component
    return this.repository.update(id, {
      ...validated,
      updatedBy: userId,
    });
  }

  /**
   * Soft delete a component (set isActive = false)
   * Preserves historical data
   */
  async delete(id: string): Promise<Component> {
    // Check if component exists
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundError(`Component with ID "${id}" not found`);
    }

    // Soft delete
    return this.repository.softDelete(id);
  }

  /**
   * Bulk import components from CSV data
   * Uses atomic transaction - all-or-nothing approach
   */
  async bulkImport(
    data: BulkImportInput,
    userId?: string
  ): Promise<{ success: boolean; importedCount: number; errors: any[] }> {
    // Validate input
    const validated = bulkImportSchema.parse(data);
    const components = validated.components;

    const errors: any[] = [];
    const skusInFile = new Set<string>();

    // Phase 1: Validate all rows and check for duplicates within the file
    for (let i = 0; i < components.length; i++) {
      const row = components[i];
      const rowNumber = i + 1;

      // Check for duplicate SKUs within the import file
      if (skusInFile.has(row.sku)) {
        errors.push({
          row: rowNumber,
          sku: row.sku,
          field: 'sku',
          error: `Duplicate SKU in import file`,
        });
      } else {
        skusInFile.add(row.sku);
      }

      // Check if SKU already exists in database
      const existing = await this.repository.findBySku(row.sku);
      if (existing) {
        errors.push({
          row: rowNumber,
          sku: row.sku,
          field: 'sku',
          error: `Duplicate SKU already exists in database`,
        });
      }
    }

    // If any validation errors, return them without importing
    if (errors.length > 0) {
      return { success: false, importedCount: 0, errors };
    }

    // Phase 2: Import all components in a transaction (atomic operation)
    try {
      await prisma.$transaction(async (tx) => {
        for (const row of components) {
          await this.repository.create(
            {
              sku: row.sku,
              name: row.name,
              category: row.category as ComponentCategory,
              subCategory: row.subCategory,
              description: row.description,
              unitOfMeasure: row.unitOfMeasure,
              reorderThreshold: typeof row.reorderThreshold === 'number' ? row.reorderThreshold : parseInt(row.reorderThreshold),
              currentStock: row.currentStock ? (typeof row.currentStock === 'number' ? row.currentStock : parseInt(row.currentStock)) : 0,
              unitCost: row.unitCost ? (typeof row.unitCost === 'number' ? row.unitCost : parseFloat(String(row.unitCost))) : undefined,
              createdBy: userId,
              updatedBy: userId,
            },
            tx
          );
        }
      });

      return { success: true, importedCount: components.length, errors: [] };
    } catch (error) {
      // Transaction rolled back automatically on error
      throw new AppError('Bulk import failed during database transaction', 500);
    }
  }
}
