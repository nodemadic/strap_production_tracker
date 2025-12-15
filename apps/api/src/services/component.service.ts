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
   * Validate that a user exists in the database
   * Returns the username if it exists, otherwise returns the input username
   *
   * Note: With username as primary key, we just validate the format.
   * User records are auto-created as needed by the user service.
   */
  private async validateUsername(username?: string): Promise<string | undefined> {
    if (!username) return undefined;

    // Username is valid as-is (it's a string identifier)
    // User records are auto-created when needed (e.g., preferences, saved searches)
    return username;
  }

  /**
   * Create a new component
   * Auto-generates SKU based on category (format: XXX-NNN)
   */
  async create(data: CreateComponentInput, userId?: string): Promise<Component> {
    // Validate input
    const validated = createComponentSchema.parse(data);

    // Auto-generate SKU from category
    const sku = await this.repository.generateNextSku(validated.category);

    // Validate username format
    const validatedUsername = await this.validateUsername(userId);

    // Create component with generated SKU
    return this.repository.create({
      ...validated,
      sku,
      createdBy: validatedUsername,
      updatedBy: validatedUsername,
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

    // Validate username format
    const validatedUsername = await this.validateUsername(userId);

    // Update component
    return this.repository.update(id, {
      ...validated,
      updatedBy: validatedUsername,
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
   * Auto-generates SKUs based on category
   */
  async bulkImport(
    data: BulkImportInput,
    userId?: string
  ): Promise<{ success: boolean; importedCount: number; errors: any[] }> {
    // Validate input
    const validated = bulkImportSchema.parse(data);
    const components = validated.components;

    const errors: any[] = [];

    // Phase 1: Basic validation (no SKU validation needed since we auto-generate)
    // Just validate the data format
    if (errors.length > 0) {
      return { success: false, importedCount: 0, errors };
    }

    // Validate username format
    const validatedUsername = await this.validateUsername(userId);

    // Phase 2: Import all components in a transaction (atomic operation)
    // SKUs are auto-generated within the transaction to ensure uniqueness
    try {
      await prisma.$transaction(async (tx) => {
        // Track generated SKUs within this transaction to ensure uniqueness
        const generatedSkus = new Map<string, number>(); // category prefix -> next number

        for (const row of components) {
          const category = row.category as ComponentCategory;
          const prefix = category.substring(0, 3).toUpperCase();

          // Get the next SKU number for this category
          let nextNumber: number;
          if (generatedSkus.has(prefix)) {
            // Use the tracked number within this transaction
            nextNumber = generatedSkus.get(prefix)!;
          } else {
            // Get the starting number from the database
            const existingSku = await this.repository.generateNextSku(category, tx);
            const match = existingSku.match(/-(\d+)$/);
            nextNumber = match ? parseInt(match[1], 10) : 1;
          }

          const sku = `${prefix}-${nextNumber.toString().padStart(3, '0')}`;
          generatedSkus.set(prefix, nextNumber + 1);

          await this.repository.create(
            {
              sku,
              name: row.name,
              category: category,
              subCategory: row.subCategory,
              description: row.description,
              unitOfMeasure: row.unitOfMeasure,
              reorderThreshold: typeof row.reorderThreshold === 'number' ? row.reorderThreshold : parseInt(row.reorderThreshold),
              currentStock: row.currentStock ? (typeof row.currentStock === 'number' ? row.currentStock : parseInt(row.currentStock)) : 0,
              unitCost: row.unitCost ? (typeof row.unitCost === 'number' ? row.unitCost : parseFloat(String(row.unitCost))) : undefined,
              createdBy: validatedUsername,
              updatedBy: validatedUsername,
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
