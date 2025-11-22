/**
 * Unit Tests for PCBService
 * Story 2.2: PCB Serial Number Assignment System
 */

import { PCBService } from '../../../src/services/pcb.service';
import { PCBRepository } from '../../../src/repositories/pcb.repository';
import { ComponentRepository } from '../../../src/repositories/component.repository';
import { PrismaClient, PCBStatus, ComponentCategory } from '@prisma/client';
import { AppError } from '../../../src/utils/errors';

// Mock dependencies
jest.mock('../../../src/repositories/pcb.repository');
jest.mock('../../../src/repositories/component.repository');
jest.mock('../../../src/utils/logger');

describe('PCBService', () => {
  let pcbService: PCBService;
  let mockPCBRepository: jest.Mocked<PCBRepository>;
  let mockComponentRepository: jest.Mocked<ComponentRepository>;
  let mockPrisma: jest.Mocked<PrismaClient>;

  beforeEach(() => {
    jest.clearAllMocks();

    // Create mock Prisma client with componentCompatibility
    mockPrisma = {
      $transaction: jest.fn((callback) => callback(mockPrisma)),
      componentCompatibility: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      component: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      pCB: {
        update: jest.fn().mockResolvedValue({}),
      },
    } as any;

    // Create service instance
    pcbService = new PCBService(mockPrisma);

    // Get mocked repositories
    mockPCBRepository = (pcbService as any).pcbRepository as jest.Mocked<PCBRepository>;
    mockComponentRepository = (pcbService as any).componentRepository as jest.Mocked<ComponentRepository>;

    // Add missing methods to mockPCBRepository
    mockPCBRepository.findAvailableWithCompatibility = jest.fn().mockResolvedValue([]);
    mockPCBRepository.countAvailable = jest.fn().mockResolvedValue(0);
    mockPCBRepository.appendHistory = jest.fn().mockResolvedValue(undefined);
  });

  describe('getNextSerial', () => {
    it('should return next serial number', async () => {
      mockPCBRepository.getNextSerial.mockResolvedValue('000042');

      const result = await pcbService.getNextSerial();

      expect(result).toBe('000042');
      expect(mockPCBRepository.getNextSerial).toHaveBeenCalled();
    });

    it('should throw AppError on repository failure', async () => {
      mockPCBRepository.getNextSerial.mockRejectedValue(new Error('DB error'));

      await expect(pcbService.getNextSerial())
        .rejects
        .toThrow(AppError);

      await expect(pcbService.getNextSerial())
        .rejects
        .toThrow('Failed to get next serial number');
    });
  });

  describe('validateSerialFormat', () => {
    it('should return true for valid 6-digit serial', () => {
      expect(pcbService.validateSerialFormat('000001')).toBe(true);
      expect(pcbService.validateSerialFormat('123456')).toBe(true);
      expect(pcbService.validateSerialFormat('999999')).toBe(true);
    });

    it('should return false for invalid serial formats', () => {
      expect(pcbService.validateSerialFormat('12345')).toBe(false);   // Only 5 digits
      expect(pcbService.validateSerialFormat('1234567')).toBe(false); // 7 digits
      expect(pcbService.validateSerialFormat('12345a')).toBe(false);  // Contains letter
      expect(pcbService.validateSerialFormat('00001')).toBe(false);   // Only 5 digits
      expect(pcbService.validateSerialFormat('')).toBe(false);        // Empty
      expect(pcbService.validateSerialFormat('ABC123')).toBe(false);  // Letters
    });
  });

  describe('checkSerialUniqueness', () => {
    it('should return true if serial does not exist', async () => {
      mockPCBRepository.findBySerial.mockResolvedValue(null);

      const result = await pcbService.checkSerialUniqueness('000042');

      expect(result).toBe(true);
      expect(mockPCBRepository.findBySerial).toHaveBeenCalledWith('000042');
    });

    it('should return false if serial already exists', async () => {
      const existingPCB = {
        id: 'pcb-123',
        serialNumber: '000042',
        status: PCBStatus.Flashed,
      };

      mockPCBRepository.findBySerial.mockResolvedValue(existingPCB as any);

      const result = await pcbService.checkSerialUniqueness('000042');

      expect(result).toBe(false);
      expect(mockPCBRepository.findBySerial).toHaveBeenCalledWith('000042');
    });
  });

  describe('registerPCB', () => {
    const validPCBData = {
      serialNumber: '000042',
      firmwareVersion: 'v2.1.3',
      componentId: 'component-uuid-123',
    };

    const validComponent = {
      id: 'component-uuid-123',
      sku: 'PCB-001',
      name: 'Main PCB',
      category: ComponentCategory.PCB,
    };

    const createdPCB = {
      id: 'pcb-uuid-123',
      serialNumber: '000042',
      firmwareVersion: 'v2.1.3',
      status: PCBStatus.Flashed,
      flashedAt: new Date(),
      componentId: 'component-uuid-123',
    };

    it('should register PCB with valid data', async () => {
      mockPCBRepository.findBySerial.mockResolvedValue(null);
      mockComponentRepository.findById.mockResolvedValue(validComponent as any);
      mockPCBRepository.createPCB.mockResolvedValue(createdPCB as any);

      const result = await pcbService.registerPCB(validPCBData, 'user-123');

      expect(mockPCBRepository.findBySerial).toHaveBeenCalledWith('000042');
      expect(mockComponentRepository.findById).toHaveBeenCalledWith('component-uuid-123');
      expect(mockPCBRepository.createPCB).toHaveBeenCalledWith(
        expect.objectContaining({
          serialNumber: '000042',
          firmwareVersion: 'v2.1.3',
          status: PCBStatus.Flashed,
        })
      );
      expect(result).toEqual(createdPCB);
    });

    it('should throw AppError for invalid serial format', async () => {
      const invalidData = { ...validPCBData, serialNumber: '12345' }; // Only 5 digits

      await expect(pcbService.registerPCB(invalidData, 'user-123'))
        .rejects
        .toThrow(AppError);

      await expect(pcbService.registerPCB(invalidData, 'user-123'))
        .rejects
        .toThrow('Serial number must be exactly 6 digits');

      expect(mockPCBRepository.createPCB).not.toHaveBeenCalled();
    });

    it('should throw AppError for duplicate serial number', async () => {
      const existingPCB = { id: 'existing-pcb', serialNumber: '000042' };
      mockPCBRepository.findBySerial.mockResolvedValue(existingPCB as any);

      await expect(pcbService.registerPCB(validPCBData, 'user-123'))
        .rejects
        .toThrow(AppError);

      await expect(pcbService.registerPCB(validPCBData, 'user-123'))
        .rejects
        .toThrow('Serial number 000042 already exists');

      expect(mockComponentRepository.findById).not.toHaveBeenCalled();
      expect(mockPCBRepository.createPCB).not.toHaveBeenCalled();
    });

    it('should throw AppError if component does not exist', async () => {
      mockPCBRepository.findBySerial.mockResolvedValue(null);
      mockComponentRepository.findById.mockResolvedValue(null);

      await expect(pcbService.registerPCB(validPCBData, 'user-123'))
        .rejects
        .toThrow(AppError);

      await expect(pcbService.registerPCB(validPCBData, 'user-123'))
        .rejects
        .toThrow('Component not found');

      expect(mockPCBRepository.createPCB).not.toHaveBeenCalled();
    });

    it('should throw AppError if component is not PCB category', async () => {
      const nonPCBComponent = {
        ...validComponent,
        category: ComponentCategory.Enclosure, // Wrong category
      };

      mockPCBRepository.findBySerial.mockResolvedValue(null);
      mockComponentRepository.findById.mockResolvedValue(nonPCBComponent as any);

      await expect(pcbService.registerPCB(validPCBData, 'user-123'))
        .rejects
        .toThrow(AppError);

      await expect(pcbService.registerPCB(validPCBData, 'user-123'))
        .rejects
        .toThrow('Component must be of category PCB');

      expect(mockPCBRepository.createPCB).not.toHaveBeenCalled();
    });

    it('should throw AppError on repository creation failure', async () => {
      mockPCBRepository.findBySerial.mockResolvedValue(null);
      mockComponentRepository.findById.mockResolvedValue(validComponent as any);
      mockPCBRepository.createPCB.mockRejectedValue(new Error('DB error'));

      await expect(pcbService.registerPCB(validPCBData, 'user-123'))
        .rejects
        .toThrow(AppError);

      await expect(pcbService.registerPCB(validPCBData, 'user-123'))
        .rejects
        .toThrow('Failed to create PCB');
    });
  });

  describe('registerBulkPCBs', () => {
    const validComponent = {
      id: 'component-uuid-123',
      sku: 'PCB-001',
      name: 'Main PCB',
      category: ComponentCategory.PCB,
    };

    const validBulkData = [
      {
        serialNumber: '000001',
        firmwareVersion: 'v2.1.3',
        componentId: 'component-uuid-123',
      },
      {
        serialNumber: '000002',
        firmwareVersion: 'v2.1.3',
        componentId: 'component-uuid-123',
      },
    ];

    const createdPCBs = [
      {
        id: 'pcb-1',
        serialNumber: '000001',
        firmwareVersion: 'v2.1.3',
        status: PCBStatus.Flashed,
      },
      {
        id: 'pcb-2',
        serialNumber: '000002',
        firmwareVersion: 'v2.1.3',
        status: PCBStatus.Flashed,
      },
    ];

    it('should register multiple PCBs successfully', async () => {
      mockComponentRepository.findById.mockResolvedValue(validComponent as any);
      mockPCBRepository.findBySerial.mockResolvedValue(null);
      mockPCBRepository.createBulkPCBs.mockResolvedValue(createdPCBs as any);

      const result = await pcbService.registerBulkPCBs(validBulkData, 'user-123');

      expect(result).toHaveLength(2);
      expect(mockComponentRepository.findById).toHaveBeenCalledWith('component-uuid-123');
      expect(mockPCBRepository.createBulkPCBs).toHaveBeenCalled();
    });

    it('should throw AppError if batch size exceeds 100', async () => {
      const largeBatch = Array(101).fill(validBulkData[0]);

      await expect(pcbService.registerBulkPCBs(largeBatch, 'user-123'))
        .rejects
        .toThrow(AppError);

      await expect(pcbService.registerBulkPCBs(largeBatch, 'user-123'))
        .rejects
        .toThrow('Batch size cannot exceed 100 PCBs');

      expect(mockPCBRepository.createBulkPCBs).not.toHaveBeenCalled();
    });

    it('should throw AppError for invalid serial format in batch', async () => {
      const invalidBatch = [
        { ...validBulkData[0] },
        { ...validBulkData[1], serialNumber: '12345' }, // Invalid: only 5 digits
      ];

      await expect(pcbService.registerBulkPCBs(invalidBatch, 'user-123'))
        .rejects
        .toThrow(AppError);

      await expect(pcbService.registerBulkPCBs(invalidBatch, 'user-123'))
        .rejects
        .toThrow('Invalid serial number format: 12345');

      expect(mockPCBRepository.createBulkPCBs).not.toHaveBeenCalled();
    });

    it('should throw AppError for duplicate serials within batch', async () => {
      const duplicateBatch = [
        { ...validBulkData[0] },
        { ...validBulkData[0] }, // Duplicate serial
      ];

      await expect(pcbService.registerBulkPCBs(duplicateBatch, 'user-123'))
        .rejects
        .toThrow(AppError);

      await expect(pcbService.registerBulkPCBs(duplicateBatch, 'user-123'))
        .rejects
        .toThrow('Duplicate serial numbers detected in batch');

      expect(mockPCBRepository.createBulkPCBs).not.toHaveBeenCalled();
    });

    it('should throw AppError if component does not exist', async () => {
      mockComponentRepository.findById.mockResolvedValue(null);

      await expect(pcbService.registerBulkPCBs(validBulkData, 'user-123'))
        .rejects
        .toThrow(AppError);

      await expect(pcbService.registerBulkPCBs(validBulkData, 'user-123'))
        .rejects
        .toThrow('Component not found');

      expect(mockPCBRepository.createBulkPCBs).not.toHaveBeenCalled();
    });

    it('should throw AppError if component is not PCB category', async () => {
      const nonPCBComponent = {
        ...validComponent,
        category: ComponentCategory.Enclosure,
      };

      mockComponentRepository.findById.mockResolvedValue(nonPCBComponent as any);

      await expect(pcbService.registerBulkPCBs(validBulkData, 'user-123'))
        .rejects
        .toThrow(AppError);

      await expect(pcbService.registerBulkPCBs(validBulkData, 'user-123'))
        .rejects
        .toThrow('Component component-uuid-123 must be of category PCB');

      expect(mockPCBRepository.createBulkPCBs).not.toHaveBeenCalled();
    });

    it('should throw AppError if serial already exists in database', async () => {
      const existingPCB = { id: 'existing-pcb', serialNumber: '000001' };

      mockComponentRepository.findById.mockResolvedValue(validComponent as any);
      mockPCBRepository.findBySerial.mockResolvedValue(existingPCB as any);

      await expect(pcbService.registerBulkPCBs(validBulkData, 'user-123'))
        .rejects
        .toThrow(AppError);

      await expect(pcbService.registerBulkPCBs(validBulkData, 'user-123'))
        .rejects
        .toThrow('Serial number 000001 already exists');
    });

    it('should handle transaction rollback on failure', async () => {
      mockComponentRepository.findById.mockResolvedValue(validComponent as any);
      mockPCBRepository.findBySerial.mockResolvedValue(null);
      mockPCBRepository.createBulkPCBs.mockRejectedValue(new Error('DB error'));

      await expect(pcbService.registerBulkPCBs(validBulkData, 'user-123'))
        .rejects
        .toThrow(AppError);

      await expect(pcbService.registerBulkPCBs(validBulkData, 'user-123'))
        .rejects
        .toThrow('Failed to register PCBs in batch');
    });
  });

  // Story 4.3: PCB Assignment Tests
  describe('getAvailable - Story 4.3', () => {
    it('should return available PCBs with compatibility filtering', async () => {
      const mockAvailablePCBs: any[] = [
        {
          id: 'pcb-1',
          serialNumber: '123456',
          status: 'Available' as PCBStatus,
          testStatus: 'Pass',
          componentId: 'comp-1',
          history: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'pcb-2',
          serialNumber: '123457',
          status: 'Salvaged' as PCBStatus,
          testStatus: 'Pass',
          componentId: 'comp-1',
          history: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      mockPCBRepository.findAvailableWithCompatibility.mockResolvedValue(mockAvailablePCBs);
      mockPCBRepository.countAvailable.mockResolvedValue(2);

      const result = await pcbService.getAvailable(['comp-1', 'comp-2']);

      expect(mockPCBRepository.findAvailableWithCompatibility).toHaveBeenCalledWith(['comp-1', 'comp-2'], 100, 0, undefined);
      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.hasMore).toBe(false);
    });

    it('should return empty array when no PCBs available', async () => {
      mockPCBRepository.findAvailableWithCompatibility.mockResolvedValue([]);
      mockPCBRepository.countAvailable.mockResolvedValue(0);

      const result = await pcbService.getAvailable(['comp-1']);

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
      expect(result.hasMore).toBe(false);
    });
  });

  describe('checkCompatibility - Story 4.3', () => {
    it('should return true when PCB is compatible with strap components', async () => {
      (mockPrisma.componentCompatibility.findMany as jest.Mock).mockResolvedValue([]);
      (mockPrisma.component.findUnique as jest.Mock).mockResolvedValue({
        id: 'pcb-comp-1',
        compatibilityRules: {},
      });

      const isCompatible = await pcbService.checkCompatibility('pcb-comp-1', ['comp-1', 'comp-2']);

      expect(isCompatible).toBe(true);
      expect(mockPrisma.componentCompatibility.findMany).toHaveBeenCalled();
    });

    it('should return false when incompatibility exists', async () => {
      (mockPrisma.componentCompatibility.findMany as jest.Mock).mockResolvedValue([
        {
          componentAId: 'pcb-comp-1',
          componentBId: 'comp-1',
          isCompatible: false,
          notes: 'Incompatible firmware versions',
        },
      ]);

      const isCompatible = await pcbService.checkCompatibility('pcb-comp-1', ['comp-1', 'comp-2']);

      expect(isCompatible).toBe(false);
    });
  });

  describe('findBySerial - Story 4.3', () => {
    it('should find PCB by serial number', async () => {
      const mockPCB = {
        id: 'pcb-1',
        serialNumber: '123456',
        status: 'Available',
      };

      mockPCBRepository.findBySerial.mockResolvedValue(mockPCB as any);

      const result = await pcbService.findBySerial('123456');

      expect(result).toEqual(mockPCB);
      expect(mockPCBRepository.findBySerial).toHaveBeenCalledWith('123456', undefined);
    });

    it('should return null when PCB not found', async () => {
      mockPCBRepository.findBySerial.mockResolvedValue(null);

      const result = await pcbService.findBySerial('999999');

      expect(result).toBeNull();
    });
  });

  describe('updateStatus - Story 4.3', () => {
    it('should update PCB status with history entry', async () => {
      const mockUpdatedPCB = {
        id: 'pcb-1',
        serialNumber: '123456',
        status: 'Assigned',
        currentStrapId: 'strap-1',
        component: {
          id: 'comp-1',
          name: 'Test PCB Component',
          category: ComponentCategory.PCB,
        },
      };

      // Override the Prisma pCB.update mock for this test
      (mockPrisma.pCB.update as jest.Mock).mockResolvedValue(mockUpdatedPCB);

      const result = await pcbService.updateStatus('pcb-1', PCBStatus.Assigned, 'strap-1', 'user-123');

      // Verify Prisma update was called correctly
      expect(mockPrisma.pCB.update).toHaveBeenCalledWith({
        where: { id: 'pcb-1' },
        data: {
          status: PCBStatus.Assigned,
          currentStrapId: 'strap-1',
        },
        include: {
          component: true,
        },
      });

      // Verify appendHistory was called correctly
      expect(mockPCBRepository.appendHistory).toHaveBeenCalledWith(
        'pcb-1',
        expect.objectContaining({
          action: 'assigned',
          strapId: 'strap-1',
          userId: 'user-123',
        }),
        undefined
      );

      // Verify result
      expect(result).toEqual(mockUpdatedPCB);
    });
  });
});
