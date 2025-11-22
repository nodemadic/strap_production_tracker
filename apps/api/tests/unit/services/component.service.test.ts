/**
 * Unit Tests for ComponentService
 * Story 2.1: Component Type Management
 */

import { ComponentService } from '../../../src/services/component.service';
import { ComponentRepository } from '../../../src/repositories/component.repository';
import { ComponentCategory } from '@prisma/client';
import { ValidationError, NotFoundError } from '../../../src/utils/errors';

// Mock the repository
jest.mock('../../../src/repositories/component.repository');
jest.mock('../../../src/utils/logger');

describe('ComponentService', () => {
  let componentService: ComponentService;
  let mockRepository: jest.Mocked<ComponentRepository>;

  beforeEach(() => {
    jest.clearAllMocks();
    componentService = new ComponentService();
    mockRepository = (componentService as any).repository as jest.Mocked<ComponentRepository>;
  });

  describe('create', () => {
    const validComponentData = {
      sku: 'ENC-001',
      name: 'Enclosure Type A',
      category: ComponentCategory.Enclosure,
      unitOfMeasure: 'ea',
      reorderThreshold: 10,
    };

    it('should create a component with valid data', async () => {
      const mockCreatedComponent = {
        id: 'comp-123',
        ...validComponentData,
        currentStock: 0,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockRepository.findBySku.mockResolvedValue(null);
      mockRepository.create.mockResolvedValue(mockCreatedComponent as any);

      const result = await componentService.create(validComponentData, 'user-123');

      expect(mockRepository.findBySku).toHaveBeenCalledWith('ENC-001');
      expect(mockRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          ...validComponentData,
          createdBy: 'user-123',
          updatedBy: 'user-123',
        })
      );
      expect(result).toEqual(mockCreatedComponent);
    });

    it('should throw ValidationError for duplicate SKU', async () => {
      const existingComponent = {
        id: 'existing-123',
        ...validComponentData,
      };

      mockRepository.findBySku.mockResolvedValue(existingComponent as any);

      await expect(componentService.create(validComponentData))
        .rejects
        .toThrow(ValidationError);

      await expect(componentService.create(validComponentData))
        .rejects
        .toThrow('Component with SKU "ENC-001" already exists');

      expect(mockRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    const existingComponent = {
      id: 'comp-123',
      sku: 'ENC-001',
      name: 'Enclosure Type A',
      category: ComponentCategory.Enclosure,
      isActive: true,
    };

    it('should update a component with valid data', async () => {
      const updateData = {
        name: 'Updated Enclosure',
        reorderThreshold: 20,
      };

      const updatedComponent = {
        ...existingComponent,
        ...updateData,
      };

      mockRepository.findById.mockResolvedValue(existingComponent as any);
      mockRepository.update.mockResolvedValue(updatedComponent as any);

      const result = await componentService.update('comp-123', updateData, 'user-123');

      expect(mockRepository.findById).toHaveBeenCalledWith('comp-123');
      expect(mockRepository.update).toHaveBeenCalledWith(
        'comp-123',
        expect.objectContaining({
          ...updateData,
          updatedBy: 'user-123',
        })
      );
      expect(result).toEqual(updatedComponent);
    });

    it('should throw NotFoundError if component does not exist', async () => {
      mockRepository.findById.mockResolvedValue(null);

      await expect(componentService.update('non-existent', { name: 'Test' }))
        .rejects
        .toThrow(NotFoundError);

      expect(mockRepository.update).not.toHaveBeenCalled();
    });

    it('should throw ValidationError when updating SKU to duplicate', async () => {
      const anotherComponent = {
        id: 'another-123',
        sku: 'ENC-002',
      };

      mockRepository.findById.mockResolvedValue(existingComponent as any);
      mockRepository.findBySku.mockResolvedValue(anotherComponent as any);

      await expect(componentService.update('comp-123', { sku: 'ENC-002' }))
        .rejects
        .toThrow(ValidationError);

      expect(mockRepository.update).not.toHaveBeenCalled();
    });
  });

  describe('delete', () => {
    it('should soft delete a component', async () => {
      const component = {
        id: 'comp-123',
        sku: 'ENC-001',
        isActive: true,
      };

      const deletedComponent = {
        ...component,
        isActive: false,
      };

      mockRepository.findById.mockResolvedValue(component as any);
      mockRepository.softDelete.mockResolvedValue(deletedComponent as any);

      const result = await componentService.delete('comp-123');

      expect(mockRepository.findById).toHaveBeenCalledWith('comp-123');
      expect(mockRepository.softDelete).toHaveBeenCalledWith('comp-123');
      expect(result.isActive).toBe(false);
    });

    it('should throw NotFoundError if component does not exist', async () => {
      mockRepository.findById.mockResolvedValue(null);

      await expect(componentService.delete('non-existent'))
        .rejects
        .toThrow(NotFoundError);

      expect(mockRepository.softDelete).not.toHaveBeenCalled();
    });
  });

  describe('getAll', () => {
    it('should return paginated components', async () => {
      const mockComponents = [
        { id: '1', sku: 'ENC-001', name: 'Enclosure A' },
        { id: '2', sku: 'ENC-002', name: 'Enclosure B' },
      ];

      mockRepository.findAll.mockResolvedValue({
        components: mockComponents as any,
        total: 2,
      });

      const result = await componentService.getAll({
        page: 1,
        limit: 10,
        category: ComponentCategory.Enclosure,
      });

      expect(mockRepository.findAll).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        category: ComponentCategory.Enclosure,
      });
      expect(result.components).toHaveLength(2);
      expect(result.total).toBe(2);
    });
  });

  describe('bulkImport', () => {
    const validCSVData = [
      {
        sku: 'ENC-001',
        name: 'Enclosure A',
        category: 'Enclosure',
        unitOfMeasure: 'ea',
        reorderThreshold: '10',
      },
      {
        sku: 'ENC-002',
        name: 'Enclosure B',
        category: 'Enclosure',
        unitOfMeasure: 'ea',
        reorderThreshold: '10',
      },
    ];

    it('should import valid CSV data successfully', async () => {
      mockRepository.findBySku.mockResolvedValue(null);
      mockRepository.create.mockResolvedValue({} as any);

      const result = await componentService.bulkImport({ components: validCSVData }, 'user-123');

      expect(result.success).toBe(true);
      expect(result.importedCount).toBe(2);
      expect(result.errors).toHaveLength(0);
    });

    it('should detect duplicate SKUs within CSV file', async () => {
      const duplicateCSVData = [
        ...validCSVData,
        { ...validCSVData[0] }, // Duplicate SKU
      ];

      mockRepository.findBySku.mockResolvedValue(null);

      const result = await componentService.bulkImport({ components: duplicateCSVData }, 'user-123');

      expect(result.success).toBe(false);
      expect(result.importedCount).toBe(0);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toMatchObject({
        row: 3,
        sku: 'ENC-001',
        field: 'sku',
      });
    });

    it('should detect SKUs that already exist in database', async () => {
      mockRepository.findBySku.mockImplementation((sku: string) => {
        if (sku === 'ENC-001') {
          return Promise.resolve({ id: 'existing-123', sku: 'ENC-001' } as any);
        }
        return Promise.resolve(null);
      });

      const result = await componentService.bulkImport({ components: validCSVData }, 'user-123');

      expect(result.success).toBe(false);
      expect(result.importedCount).toBe(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toMatchObject({
        row: 1,
        sku: 'ENC-001',
        field: 'sku',
        error: 'Duplicate SKU already exists in database',
      });
    });
  });
});
