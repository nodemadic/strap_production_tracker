/**
 * Unit Tests for CompatibilityService
 * Story 2.4: Component Compatibility Matrix
 */

import { CompatibilityService } from '../../../src/services/compatibility.service';
import { ComponentCompatibilityRepository } from '../../../src/repositories/component-compatibility.repository';
import { ComponentRepository } from '../../../src/repositories/component.repository';
import { ComponentCategory } from '@prisma/client';
import { ValidationError, NotFoundError } from '../../../src/utils/errors';

// Mock the repositories
jest.mock('../../../src/repositories/component-compatibility.repository');
jest.mock('../../../src/repositories/component.repository');
jest.mock('../../../src/utils/logger');

describe('CompatibilityService', () => {
  let compatibilityService: CompatibilityService;
  let mockCompatibilityRepo: jest.Mocked<ComponentCompatibilityRepository>;
  let mockComponentRepo: jest.Mocked<ComponentRepository>;

  beforeEach(() => {
    jest.clearAllMocks();
    compatibilityService = new CompatibilityService();
    mockCompatibilityRepo = (compatibilityService as any)
      .compatibilityRepo as jest.Mocked<ComponentCompatibilityRepository>;
    mockComponentRepo = (compatibilityService as any)
      .componentRepo as jest.Mocked<ComponentRepository>;
  });

  describe('createRule', () => {
    const validRuleData = {
      componentAId: '550e8400-e29b-41d4-a716-446655440001',
      componentBId: '550e8400-e29b-41d4-a716-446655440002',
      isCompatible: true,
      notes: 'Test compatibility',
    };

    const mockComponentA = {
      id: '550e8400-e29b-41d4-a716-446655440001',
      name: 'Component A',
      sku: 'SKU-A',
      category: ComponentCategory.Enclosure,
      isActive: true,
    };

    const mockComponentB = {
      id: '550e8400-e29b-41d4-a716-446655440002',
      name: 'Component B',
      sku: 'SKU-B',
      category: ComponentCategory.PCB,
      isActive: true,
    };

    it('should create a compatibility rule with valid data', async () => {
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponentA as any);
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponentB as any);
      mockCompatibilityRepo.findByComponents.mockResolvedValue(null);
      mockCompatibilityRepo.create.mockResolvedValue({
        id: 'rule-1',
        ...validRuleData,
        createdAt: new Date(),
      } as any);

      const result = await compatibilityService.createRule(validRuleData, 'user-1');

      expect(mockComponentRepo.findById).toHaveBeenCalledWith('550e8400-e29b-41d4-a716-446655440001');
      expect(mockComponentRepo.findById).toHaveBeenCalledWith('550e8400-e29b-41d4-a716-446655440002');
      expect(mockCompatibilityRepo.findByComponents).toHaveBeenCalledWith('550e8400-e29b-41d4-a716-446655440001', '550e8400-e29b-41d4-a716-446655440002');
      expect(mockCompatibilityRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          ...validRuleData,
          createdBy: 'user-1',
        })
      );
      expect(result.id).toBe('rule-1');
    });

    it('should throw NotFoundError if component A does not exist', async () => {
      mockComponentRepo.findById.mockResolvedValueOnce(null);

      await expect(compatibilityService.createRule(validRuleData, 'user-1')).rejects.toThrow(
        NotFoundError
      );
    });

    it('should throw NotFoundError if component B does not exist', async () => {
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponentA as any);
      mockComponentRepo.findById.mockResolvedValueOnce(null);

      await expect(compatibilityService.createRule(validRuleData, 'user-1')).rejects.toThrow(
        NotFoundError
      );
    });

    it('should throw ValidationError if rule already exists', async () => {
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponentA as any);
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponentB as any);
      mockCompatibilityRepo.findByComponents.mockResolvedValue({
        id: 'existing-rule',
        componentAId: 'comp-a',
        componentBId: 'comp-b',
        isCompatible: false,
      } as any);

      await expect(compatibilityService.createRule(validRuleData, 'user-1')).rejects.toThrow(
        ValidationError
      );
    });

    it('should default isCompatible to false if not specified (AC #2: fail-safe)', async () => {
      const dataWithoutCompatible = {
        componentAId: '550e8400-e29b-41d4-a716-446655440001',
        componentBId: '550e8400-e29b-41d4-a716-446655440002',
        notes: 'Test',
      };

      mockComponentRepo.findById.mockResolvedValueOnce(mockComponentA as any);
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponentB as any);
      mockCompatibilityRepo.findByComponents.mockResolvedValue(null);
      mockCompatibilityRepo.create.mockResolvedValue({
        id: 'rule-1',
        ...dataWithoutCompatible,
        isCompatible: false,
        createdAt: new Date(),
      } as any);

      await compatibilityService.createRule(dataWithoutCompatible as any, 'user-1');

      expect(mockCompatibilityRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          isCompatible: false,
        })
      );
    });
  });

  describe('bulkCreateRules', () => {
    const bulkData = {
      categoryFilter: {
        category: ComponentCategory.Enclosure,
      },
      targetComponentIds: ['550e8400-e29b-41d4-a716-446655440010', '550e8400-e29b-41d4-a716-446655440011'],
      isCompatible: true,
    };

    const mockCategoryComponents = [
      { id: '550e8400-e29b-41d4-a716-446655440020', name: 'Enclosure 1', category: ComponentCategory.Enclosure },
      { id: '550e8400-e29b-41d4-a716-446655440021', name: 'Enclosure 2', category: ComponentCategory.Enclosure },
    ];

    const mockTargetComponents = [
      { id: '550e8400-e29b-41d4-a716-446655440010', name: 'Target 1' },
      { id: '550e8400-e29b-41d4-a716-446655440011', name: 'Target 2' },
    ];

    it('should create multiple rules for category', async () => {
      mockComponentRepo.findMany.mockResolvedValue(mockCategoryComponents as any);
      mockComponentRepo.findById.mockResolvedValueOnce(mockTargetComponents[0] as any);
      mockComponentRepo.findById.mockResolvedValueOnce(mockTargetComponents[1] as any);
      mockCompatibilityRepo.findByComponents.mockResolvedValue(null);
      mockCompatibilityRepo.bulkCreate.mockResolvedValue([
        { id: 'rule-1', componentAId: '550e8400-e29b-41d4-a716-446655440020', componentBId: '550e8400-e29b-41d4-a716-446655440010', isCompatible: true },
        { id: 'rule-2', componentAId: '550e8400-e29b-41d4-a716-446655440020', componentBId: '550e8400-e29b-41d4-a716-446655440011', isCompatible: true },
        { id: 'rule-3', componentAId: '550e8400-e29b-41d4-a716-446655440021', componentBId: '550e8400-e29b-41d4-a716-446655440010', isCompatible: true },
        { id: 'rule-4', componentAId: '550e8400-e29b-41d4-a716-446655440021', componentBId: '550e8400-e29b-41d4-a716-446655440011', isCompatible: true },
      ] as any);

      const result = await compatibilityService.bulkCreateRules(bulkData, 'user-1');

      expect(result.createdCount).toBe(4);
      expect(result.rules).toHaveLength(4);
    });

    it('should throw ValidationError if no components match category filter', async () => {
      mockComponentRepo.findMany.mockResolvedValue([]);

      await expect(compatibilityService.bulkCreateRules(bulkData, 'user-1')).rejects.toThrow(
        ValidationError
      );
    });

    it('should throw NotFoundError if target component does not exist', async () => {
      mockComponentRepo.findMany.mockResolvedValue(mockCategoryComponents as any);
      mockComponentRepo.findById.mockResolvedValueOnce(null);

      await expect(compatibilityService.bulkCreateRules(bulkData, 'user-1')).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('checkCompatibility', () => {
    const checkData = {
      componentIds: ['550e8400-e29b-41d4-a716-446655440030', '550e8400-e29b-41d4-a716-446655440031', '550e8400-e29b-41d4-a716-446655440032'],
    };

    const mockComponents = [
      { id: '550e8400-e29b-41d4-a716-446655440030', name: 'Component 1', sku: 'SKU-1' },
      { id: '550e8400-e29b-41d4-a716-446655440031', name: 'Component 2', sku: 'SKU-2' },
      { id: '550e8400-e29b-41d4-a716-446655440032', name: 'Component 3', sku: 'SKU-3' },
    ];

    it('should return compatible when all pairs are compatible', async () => {
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponents[0] as any);
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponents[1] as any);
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponents[2] as any);
      mockCompatibilityRepo.areCompatible.mockResolvedValue(true);

      const result = await compatibilityService.checkCompatibility(checkData);

      expect(result.isCompatible).toBe(true);
      expect(result.incompatiblePairs).toHaveLength(0);
      expect(mockCompatibilityRepo.areCompatible).toHaveBeenCalledTimes(3); // 3 pairs: 1-2, 1-3, 2-3
    });

    it('should return incompatible with details when any pair is incompatible', async () => {
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponents[0] as any);
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponents[1] as any);
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponents[2] as any);
      mockCompatibilityRepo.areCompatible
        .mockResolvedValueOnce(true) // comp-1 and comp-2 compatible
        .mockResolvedValueOnce(false) // comp-1 and comp-3 incompatible
        .mockResolvedValueOnce(true); // comp-2 and comp-3 compatible

      const result = await compatibilityService.checkCompatibility(checkData);

      expect(result.isCompatible).toBe(false);
      expect(result.incompatiblePairs).toHaveLength(1);
      expect(result.incompatiblePairs[0].componentA.id).toBe('550e8400-e29b-41d4-a716-446655440030');
      expect(result.incompatiblePairs[0].componentB.id).toBe('550e8400-e29b-41d4-a716-446655440032');
    });

    it('should throw NotFoundError if component does not exist', async () => {
      mockComponentRepo.findById.mockResolvedValueOnce(mockComponents[0] as any);
      mockComponentRepo.findById.mockResolvedValueOnce(null);

      await expect(compatibilityService.checkCompatibility(checkData)).rejects.toThrow(
        NotFoundError
      );
    });
  });

  describe('updateRule', () => {
    const updateData = {
      isCompatible: false,
      notes: 'Updated note',
    };

    it('should update an existing rule', async () => {
      mockCompatibilityRepo.findById.mockResolvedValue({
        id: 'rule-1',
        componentAId: 'comp-a',
        componentBId: 'comp-b',
        isCompatible: true,
      } as any);
      mockCompatibilityRepo.updateRule.mockResolvedValue({
        id: 'rule-1',
        componentAId: 'comp-a',
        componentBId: 'comp-b',
        isCompatible: false,
        notes: 'Updated note',
      } as any);

      const result = await compatibilityService.updateRule('rule-1', updateData, 'user-1');

      expect(mockCompatibilityRepo.updateRule).toHaveBeenCalledWith('rule-1', updateData);
      expect(result.isCompatible).toBe(false);
    });

    it('should throw NotFoundError if rule does not exist', async () => {
      mockCompatibilityRepo.findById.mockResolvedValue(null);

      await expect(
        compatibilityService.updateRule('rule-1', updateData, 'user-1')
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('deleteRule', () => {
    it('should delete an existing rule', async () => {
      mockCompatibilityRepo.findById.mockResolvedValue({
        id: 'rule-1',
        componentAId: 'comp-a',
        componentBId: 'comp-b',
      } as any);
      mockCompatibilityRepo.deleteRule.mockResolvedValue({
        id: 'rule-1',
      } as any);

      const result = await compatibilityService.deleteRule('rule-1');

      expect(mockCompatibilityRepo.deleteRule).toHaveBeenCalledWith('rule-1');
      expect(result.id).toBe('rule-1');
    });

    it('should throw NotFoundError if rule does not exist', async () => {
      mockCompatibilityRepo.findById.mockResolvedValue(null);

      await expect(compatibilityService.deleteRule('rule-1')).rejects.toThrow(NotFoundError);
    });
  });

  describe('exportRules', () => {
    const mockRules = [
      {
        id: 'rule-1',
        componentAId: 'comp-a',
        componentBId: 'comp-b',
        isCompatible: true,
        notes: 'Test rule',
        componentA: { sku: 'SKU-A' },
        componentB: { sku: 'SKU-B' },
      },
    ];

    it('should export rules to JSON format', async () => {
      mockCompatibilityRepo.findAll.mockResolvedValue(mockRules as any);

      const result = await compatibilityService.exportRules({
        format: 'json',
        includeExpired: false,
      });

      expect(result).toContain('SKU-A');
      expect(result).toContain('SKU-B');
      expect(result).toContain('"isCompatible": true');
    });

    it('should export rules to CSV format', async () => {
      mockCompatibilityRepo.findAll.mockResolvedValue(mockRules as any);

      const result = await compatibilityService.exportRules({
        format: 'csv',
        includeExpired: false,
      });

      expect(result).toContain('ComponentA_SKU');
      expect(result).toContain('SKU-A,SKU-B');
    });
  });

  describe('importRules', () => {
    const importData = {
      format: 'json' as const,
      overwriteExisting: false,
      rules: [
        {
          componentASku: 'SKU-A',
          componentBSku: 'SKU-B',
          isCompatible: true,
          notes: 'Imported rule',
        },
      ],
    };

    it('should import rules successfully', async () => {
      mockComponentRepo.findBySku.mockResolvedValueOnce({ id: 'comp-a', sku: 'SKU-A' } as any);
      mockComponentRepo.findBySku.mockResolvedValueOnce({ id: 'comp-b', sku: 'SKU-B' } as any);
      mockCompatibilityRepo.findByComponents.mockResolvedValue(null);
      mockCompatibilityRepo.create.mockResolvedValue({ id: 'rule-1' } as any);

      const result = await compatibilityService.importRules(importData, 'user-1');

      expect(result.success).toBe(true);
      expect(result.importedCount).toBe(1);
      expect(result.errorCount).toBe(0);
    });

    it('should report errors for non-existent SKUs', async () => {
      mockComponentRepo.findBySku.mockResolvedValueOnce(null);

      const result = await compatibilityService.importRules(importData, 'user-1');

      expect(result.success).toBe(false);
      expect(result.importedCount).toBe(0);
      expect(result.errorCount).toBe(1);
      expect(result.errors[0].message).toContain('not found');
    });

    it('should skip existing rules when overwriteExisting is false', async () => {
      mockComponentRepo.findBySku.mockResolvedValueOnce({ id: 'comp-a', sku: 'SKU-A' } as any);
      mockComponentRepo.findBySku.mockResolvedValueOnce({ id: 'comp-b', sku: 'SKU-B' } as any);
      mockCompatibilityRepo.findByComponents.mockResolvedValue({ id: 'existing-rule' } as any);

      const result = await compatibilityService.importRules(importData, 'user-1');

      expect(result.skippedCount).toBe(1);
      expect(result.importedCount).toBe(0);
    });
  });
});
