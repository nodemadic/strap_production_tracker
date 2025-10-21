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

    // Create mock Prisma client
    mockPrisma = {
      $transaction: jest.fn((callback) => callback(mockPrisma)),
    } as any;

    // Create service instance
    pcbService = new PCBService(mockPrisma);

    // Get mocked repositories
    mockPCBRepository = (pcbService as any).pcbRepository as jest.Mocked<PCBRepository>;
    mockComponentRepository = (pcbService as any).componentRepository as jest.Mocked<ComponentRepository>;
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
});
