/**
 * Compatibility Service Layer
 * Handles business logic for component compatibility management
 * Story 2.4: Component Compatibility Matrix
 */

import { ComponentCompatibility, ComponentCategory } from '@prisma/client';
import { ComponentCompatibilityRepository } from '../repositories/component-compatibility.repository';
import { ComponentRepository } from '../repositories/component.repository';
import { prisma } from '../utils/prisma';
import { NotFoundError, ValidationError } from '../utils/errors';
import {
  CompatibilityRuleCreateDTO,
  CompatibilityUpdateDTO,
  CompatibilityBulkCreateDTO,
  CompatibilityCheckDTO,
  CompatibilityMatrixQueryDTO,
  CompatibilityExportDTO,
  CompatibilityImportDTO,
  CompatibilityRuleCreateSchema,
  CompatibilityUpdateSchema,
  CompatibilityBulkCreateSchema,
  CompatibilityCheckSchema,
} from '../schemas/compatibility.schema';
// Local type definitions (TODO: Export from shared package once build is configured)
interface CompatibilityCheckResponse {
  isCompatible: boolean;
  incompatiblePairs: IncompatiblePair[];
  checkedAt: Date;
}

interface IncompatiblePair {
  componentA: any;
  componentB: any;
  reason?: string;
  ruleId?: string;
}

interface ImportResult {
  success: boolean;
  importedCount: number;
  skippedCount: number;
  errorCount: number;
  errors: ImportError[];
}

interface ImportError {
  line: number;
  componentASku?: string;
  componentBSku?: string;
  message: string;
  field?: string;
}

export class CompatibilityService {
  private compatibilityRepo: ComponentCompatibilityRepository;
  private componentRepo: ComponentRepository;

  constructor() {
    this.compatibilityRepo = new ComponentCompatibilityRepository(prisma);
    this.componentRepo = new ComponentRepository(prisma);
  }

  /**
   * Create a new compatibility rule (AC #2: default incompatible)
   */
  async createRule(
    data: CompatibilityRuleCreateDTO,
    userId?: string
  ): Promise<ComponentCompatibility> {
    // Validate input
    const validated = CompatibilityRuleCreateSchema.parse(data);

    // Verify both components exist
    const [componentA, componentB] = await Promise.all([
      this.componentRepo.findById(validated.componentAId),
      this.componentRepo.findById(validated.componentBId),
    ]);

    if (!componentA) {
      throw new NotFoundError(`Component A with ID "${validated.componentAId}" not found`);
    }

    if (!componentB) {
      throw new NotFoundError(`Component B with ID "${validated.componentBId}" not found`);
    }

    // Check if rule already exists (bidirectional)
    const existingRule = await this.compatibilityRepo.findByComponents(
      validated.componentAId,
      validated.componentBId
    );

    if (existingRule) {
      throw new ValidationError(
        `Compatibility rule between "${componentA.name}" and "${componentB.name}" already exists`
      );
    }

    // Create rule (default isCompatible=false if not specified - AC #2)
    return this.compatibilityRepo.create({
      ...validated,
      isCompatible: validated.isCompatible ?? false,
      createdBy: userId,
    });
  }

  /**
   * Bulk create rules for category (AC #3)
   * Creates compatibility rules between all components matching category filter
   * and all target components
   */
  async bulkCreateRules(
    data: CompatibilityBulkCreateDTO,
    userId?: string
  ): Promise<{ createdCount: number; rules: ComponentCompatibility[] }> {
    // Validate input
    const validated = CompatibilityBulkCreateSchema.parse(data);

    // Find all components matching category filter
    const categoryComponents = await this.componentRepo.findMany({
      category: validated.categoryFilter.category,
      subCategory: validated.categoryFilter.subCategory || undefined,
      isActive: true,
    });

    if (categoryComponents.length === 0) {
      throw new ValidationError('No components found matching the category filter');
    }

    // Verify all target components exist
    const targetComponents = await Promise.all(
      validated.targetComponentIds.map((id) => this.componentRepo.findById(id))
    );

    const missingTargets = targetComponents
      .map((comp, idx) => (comp ? null : validated.targetComponentIds[idx]))
      .filter((id) => id !== null);

    if (missingTargets.length > 0) {
      throw new NotFoundError(`Target components not found: ${missingTargets.join(', ')}`);
    }

    // Build array of rules to create (avoiding duplicates)
    const rulesToCreate: Array<{
      componentAId: string;
      componentBId: string;
      isCompatible: boolean;
      notes?: string;
      effectiveDate?: Date;
      expiryDate?: Date;
      createdBy?: string;
    }> = [];
    for (const categoryComp of categoryComponents) {
      for (const targetCompId of validated.targetComponentIds) {
        // Skip if same component
        if (categoryComp.id === targetCompId) {
          continue;
        }

        // Check if rule already exists
        const exists = await this.compatibilityRepo.findByComponents(
          categoryComp.id,
          targetCompId
        );

        if (!exists) {
          rulesToCreate.push({
            componentAId: categoryComp.id,
            componentBId: targetCompId,
            isCompatible: validated.isCompatible,
            notes: validated.notes,
            effectiveDate: validated.effectiveDate,
            expiryDate: validated.expiryDate,
            createdBy: userId,
          });
        }
      }
    }

    // Bulk create all rules in a transaction
    const createdRules = await prisma.$transaction(async (tx) => {
      return this.compatibilityRepo.bulkCreate(rulesToCreate, tx);
    });

    return {
      createdCount: createdRules.length,
      rules: createdRules,
    };
  }

  /**
   * Check compatibility of a component set (AC #4)
   * Validates all pairwise combinations of components
   */
  async checkCompatibility(data: CompatibilityCheckDTO): Promise<CompatibilityCheckResponse> {
    // Validate input
    const validated = CompatibilityCheckSchema.parse(data);
    const checkDate = validated.checkDate || new Date();

    // Verify all components exist
    const components = await Promise.all(
      validated.componentIds.map((id) => this.componentRepo.findById(id))
    );

    const missingComponents = components
      .map((comp, idx) => (comp ? null : validated.componentIds[idx]))
      .filter((id) => id !== null);

    if (missingComponents.length > 0) {
      throw new NotFoundError(`Components not found: ${missingComponents.join(', ')}`);
    }

    // Check all pairwise combinations
    const incompatiblePairs: IncompatiblePair[] = [];

    for (let i = 0; i < components.length; i++) {
      for (let j = i + 1; j < components.length; j++) {
        const compA = components[i]!;
        const compB = components[j]!;

        const compatible = await this.compatibilityRepo.areCompatible(
          compA.id,
          compB.id,
          checkDate
        );

        if (!compatible) {
          incompatiblePairs.push({
            componentA: compA,
            componentB: compB,
            reason: 'Components are not compatible according to compatibility rules',
          });
        }
      }
    }

    return {
      isCompatible: incompatiblePairs.length === 0,
      incompatiblePairs,
      checkedAt: checkDate,
    };
  }

  /**
   * Get matrix data for UI (AC #5)
   */
  async getMatrix(query: CompatibilityMatrixQueryDTO) {
    return this.compatibilityRepo.getMatrix({
      category: query.category,
      includeInactive: query.includeInactive,
    });
  }

  /**
   * Get all compatibility rules with filtering
   */
  async getAllRules(filters?: {
    componentId?: string;
    category?: ComponentCategory;
    isCompatible?: boolean;
    page?: number;
    limit?: number;
  }) {
    const page = filters?.page || 1;
    const limit = filters?.limit || 20;

    const rules = await this.compatibilityRepo.findAll({
      componentId: filters?.componentId,
      category: filters?.category,
      isCompatible: filters?.isCompatible,
    });

    // Manual pagination since repository doesn't handle it
    const total = rules.length;
    const paginatedRules = rules.slice((page - 1) * limit, page * limit);

    return {
      rules: paginatedRules,
      total,
      page,
      limit,
    };
  }

  /**
   * Get a single compatibility rule by ID
   */
  async getRuleById(id: string): Promise<ComponentCompatibility> {
    const rule = await this.compatibilityRepo.findById(id);
    if (!rule) {
      throw new NotFoundError(`Compatibility rule with ID "${id}" not found`);
    }
    return rule;
  }

  /**
   * Update a compatibility rule
   * @param userId - Reserved for future audit logging
   */
  async updateRule(
    id: string,
    data: CompatibilityUpdateDTO,
    _userId?: string // Reserved for future audit logging
  ): Promise<ComponentCompatibility> {
    // Validate input
    const validated = CompatibilityUpdateSchema.parse(data);

    // Check if rule exists
    const existing = await this.compatibilityRepo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Compatibility rule with ID "${id}" not found`);
    }

    // Update rule
    return this.compatibilityRepo.updateRule(id, validated);
  }

  /**
   * Delete a compatibility rule
   */
  async deleteRule(id: string): Promise<ComponentCompatibility> {
    // Check if rule exists
    const existing = await this.compatibilityRepo.findById(id);
    if (!existing) {
      throw new NotFoundError(`Compatibility rule with ID "${id}" not found`);
    }

    // Delete rule
    return this.compatibilityRepo.deleteRule(id);
  }

  /**
   * Export compatibility rules (AC #7)
   */
  async exportRules(options: CompatibilityExportDTO): Promise<string> {
    const rules = await this.compatibilityRepo.findAll({
      category: options.category,
      includeExpired: options.includeExpired,
    });

    if (options.format === 'json') {
      return this.exportToJSON(rules);
    } else {
      return this.exportToCSV(rules);
    }
  }

  /**
   * Import compatibility rules (AC #7)
   */
  async importRules(data: CompatibilityImportDTO, userId?: string): Promise<ImportResult> {
    const errors: ImportError[] = [];
    let importedCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < data.rules.length; i++) {
      const rule = data.rules[i];
      const lineNumber = i + 1;

      try {
        // Find components by SKU
        const [componentA, componentB] = await Promise.all([
          this.componentRepo.findBySku(rule.componentASku),
          this.componentRepo.findBySku(rule.componentBSku),
        ]);

        if (!componentA) {
          errors.push({
            line: lineNumber,
            componentASku: rule.componentASku,
            message: `Component A with SKU "${rule.componentASku}" not found`,
            field: 'componentASku',
          });
          continue;
        }

        if (!componentB) {
          errors.push({
            line: lineNumber,
            componentBSku: rule.componentBSku,
            message: `Component B with SKU "${rule.componentBSku}" not found`,
            field: 'componentBSku',
          });
          continue;
        }

        // Check if rule already exists
        const existing = await this.compatibilityRepo.findByComponents(
          componentA.id,
          componentB.id
        );

        if (existing && !data.overwriteExisting) {
          skippedCount++;
          continue;
        }

        // Create or update rule
        if (existing && data.overwriteExisting) {
          await this.compatibilityRepo.updateRule(existing.id, {
            isCompatible: rule.isCompatible,
            notes: rule.notes,
            effectiveDate: rule.effectiveDate ? new Date(rule.effectiveDate) : undefined,
            expiryDate: rule.expiryDate ? new Date(rule.expiryDate) : undefined,
          });
        } else {
          await this.compatibilityRepo.create({
            componentAId: componentA.id,
            componentBId: componentB.id,
            isCompatible: rule.isCompatible,
            notes: rule.notes,
            effectiveDate: rule.effectiveDate ? new Date(rule.effectiveDate) : undefined,
            expiryDate: rule.expiryDate ? new Date(rule.expiryDate) : undefined,
            createdBy: userId,
          });
        }

        importedCount++;
      } catch (error: any) {
        errors.push({
          line: lineNumber,
          componentASku: rule.componentASku,
          componentBSku: rule.componentBSku,
          message: error.message || 'Unknown error',
        });
      }
    }

    return {
      success: errors.length === 0,
      importedCount,
      skippedCount,
      errorCount: errors.length,
      errors,
    };
  }

  /**
   * Export rules to JSON format
   */
  private exportToJSON(rules: ComponentCompatibility[]): string {
    const exportData = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      rules: rules.map((rule: any) => ({
        componentASku: rule.componentA?.sku || 'UNKNOWN',
        componentBSku: rule.componentB?.sku || 'UNKNOWN',
        isCompatible: rule.isCompatible,
        notes: rule.notes,
        effectiveDate: rule.effectiveDate?.toISOString() || null,
        expiryDate: rule.expiryDate?.toISOString() || null,
      })),
    };

    return JSON.stringify(exportData, null, 2);
  }

  /**
   * Export rules to CSV format
   */
  private exportToCSV(rules: ComponentCompatibility[]): string {
    const headers = [
      'ComponentA_SKU',
      'ComponentB_SKU',
      'IsCompatible',
      'Notes',
      'EffectiveDate',
      'ExpiryDate',
    ];

    const rows = rules.map((rule: any) => [
      rule.componentA?.sku || 'UNKNOWN',
      rule.componentB?.sku || 'UNKNOWN',
      rule.isCompatible.toString(),
      rule.notes || '',
      rule.effectiveDate?.toISOString() || '',
      rule.expiryDate?.toISOString() || '',
    ]);

    return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
  }
}
