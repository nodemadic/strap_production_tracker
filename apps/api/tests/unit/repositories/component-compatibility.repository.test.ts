/**
 * Unit Tests for ComponentCompatibilityRepository
 * Story 2.4: Component Compatibility Matrix
 */

import { ComponentCompatibilityRepository } from '../../../src/repositories/component-compatibility.repository';
import { PrismaClient } from '@prisma/client';

describe('ComponentCompatibilityRepository', () => {
  let repository: ComponentCompatibilityRepository;
  let mockPrisma: any;

  beforeEach(() => {
    // Mock Prisma client
    mockPrisma = {
      componentCompatibility: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      component: {
        findMany: jest.fn(),
      },
    };

    repository = new ComponentCompatibilityRepository(mockPrisma as unknown as PrismaClient);
  });

  describe('findByComponents', () => {
    it('should find compatibility rule between two components in either direction', async () => {
      const mockRule = {
        id: '1',
        componentAId: 'comp-a',
        componentBId: 'comp-b',
        isCompatible: true,
        notes: 'Test rule',
        effectiveDate: null,
        expiryDate: null,
        createdBy: 'user-1',
        createdAt: new Date(),
      };

      mockPrisma.componentCompatibility.findFirst.mockResolvedValue(mockRule);

      const result = await repository.findByComponents('comp-a', 'comp-b');

      expect(result).toEqual(mockRule);
      expect(mockPrisma.componentCompatibility.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { componentAId: 'comp-a', componentBId: 'comp-b' },
              { componentAId: 'comp-b', componentBId: 'comp-a' },
            ],
          },
        })
      );
    });

    it('should return null if no rule exists', async () => {
      mockPrisma.componentCompatibility.findFirst.mockResolvedValue(null);

      const result = await repository.findByComponents('comp-a', 'comp-b');

      expect(result).toBeNull();
    });
  });

  describe('findByComponent', () => {
    it('should find all rules where component is either A or B', async () => {
      const mockRules = [
        {
          id: '1',
          componentAId: 'comp-1',
          componentBId: 'comp-2',
          isCompatible: true,
        },
        {
          id: '2',
          componentAId: 'comp-3',
          componentBId: 'comp-1',
          isCompatible: false,
        },
      ];

      mockPrisma.componentCompatibility.findMany.mockResolvedValue(mockRules);

      const result = await repository.findByComponent('comp-1');

      expect(result).toEqual(mockRules);
      expect(mockPrisma.componentCompatibility.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              { componentAId: 'comp-1' },
              { componentBId: 'comp-1' },
            ],
          },
        })
      );
    });
  });

  describe('areCompatible', () => {
    it('should return false if no rule exists (fail-safe default)', async () => {
      mockPrisma.componentCompatibility.findFirst.mockResolvedValue(null);

      const result = await repository.areCompatible('comp-a', 'comp-b');

      expect(result).toBe(false);
    });

    it('should return true if rule is compatible and currently effective', async () => {
      const now = new Date();
      const mockRule = {
        id: '1',
        componentAId: 'comp-a',
        componentBId: 'comp-b',
        isCompatible: true,
        effectiveDate: new Date(now.getTime() - 86400000), // Yesterday
        expiryDate: new Date(now.getTime() + 86400000), // Tomorrow
      };

      mockPrisma.componentCompatibility.findFirst.mockResolvedValue(mockRule);

      const result = await repository.areCompatible('comp-a', 'comp-b', now);

      expect(result).toBe(true);
    });

    it('should return false if rule is incompatible', async () => {
      const mockRule = {
        id: '1',
        componentAId: 'comp-a',
        componentBId: 'comp-b',
        isCompatible: false,
        effectiveDate: null,
        expiryDate: null,
      };

      mockPrisma.componentCompatibility.findFirst.mockResolvedValue(mockRule);

      const result = await repository.areCompatible('comp-a', 'comp-b');

      expect(result).toBe(false);
    });

    it('should return false if rule is not yet effective', async () => {
      const now = new Date();
      const mockRule = {
        id: '1',
        componentAId: 'comp-a',
        componentBId: 'comp-b',
        isCompatible: true,
        effectiveDate: new Date(now.getTime() + 86400000), // Tomorrow
        expiryDate: null,
      };

      mockPrisma.componentCompatibility.findFirst.mockResolvedValue(mockRule);

      const result = await repository.areCompatible('comp-a', 'comp-b', now);

      expect(result).toBe(false);
    });

    it('should return false if rule has expired', async () => {
      const now = new Date();
      const mockRule = {
        id: '1',
        componentAId: 'comp-a',
        componentBId: 'comp-b',
        isCompatible: true,
        effectiveDate: null,
        expiryDate: new Date(now.getTime() - 86400000), // Yesterday
      };

      mockPrisma.componentCompatibility.findFirst.mockResolvedValue(mockRule);

      const result = await repository.areCompatible('comp-a', 'comp-b', now);

      expect(result).toBe(false);
    });
  });

  describe('bulkCreate', () => {
    it('should create multiple compatibility rules', async () => {
      const rules = [
        {
          componentAId: 'comp-1',
          componentBId: 'comp-2',
          isCompatible: true,
          notes: 'Rule 1',
        },
        {
          componentAId: 'comp-1',
          componentBId: 'comp-3',
          isCompatible: true,
          notes: 'Rule 2',
        },
      ];

      const mockCreatedRules = rules.map((rule, i) => ({
        id: `rule-${i + 1}`,
        ...rule,
        effectiveDate: null,
        expiryDate: null,
        createdBy: null,
        createdAt: new Date(),
      }));

      mockPrisma.componentCompatibility.create.mockImplementation(({ data }: any) => {
        const index = rules.findIndex(r => r.componentAId === data.componentAId);
        return Promise.resolve(mockCreatedRules[index]);
      });

      const result = await repository.bulkCreate(rules);

      expect(result).toHaveLength(2);
      expect(mockPrisma.componentCompatibility.create).toHaveBeenCalledTimes(2);
    });
  });

  describe('getMatrix', () => {
    it('should return components and rules for matrix display', async () => {
      const mockComponents = [
        { id: 'comp-1', name: 'Component 1', category: 'Enclosure', isActive: true },
        { id: 'comp-2', name: 'Component 2', category: 'Enclosure', isActive: true },
      ];

      const mockRules = [
        {
          id: 'rule-1',
          componentAId: 'comp-1',
          componentBId: 'comp-2',
          isCompatible: true,
        },
      ];

      mockPrisma.component.findMany.mockResolvedValue(mockComponents);
      mockPrisma.componentCompatibility.findMany.mockResolvedValue(mockRules);

      const result = await repository.getMatrix({ category: 'Enclosure' });

      expect(result.components).toEqual(mockComponents);
      expect(result.rules).toEqual(mockRules);
      expect(mockPrisma.component.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            isActive: true,
            category: 'Enclosure',
          }),
        })
      );
    });
  });

  describe('checkMultiplePairs', () => {
    it('should check compatibility for multiple component pairs', async () => {
      const pairs = [
        { componentAId: 'comp-1', componentBId: 'comp-2' },
        { componentAId: 'comp-1', componentBId: 'comp-3' },
      ];

      mockPrisma.componentCompatibility.findFirst
        .mockResolvedValueOnce({ isCompatible: true, effectiveDate: null, expiryDate: null })
        .mockResolvedValueOnce({ isCompatible: false, effectiveDate: null, expiryDate: null });

      const result = await repository.checkMultiplePairs(pairs);

      expect(result.size).toBe(2);
      expect(result.get([pairs[0].componentAId, pairs[0].componentBId].sort().join('|'))).toBe(true);
      expect(result.get([pairs[1].componentAId, pairs[1].componentBId].sort().join('|'))).toBe(false);
    });
  });
});
