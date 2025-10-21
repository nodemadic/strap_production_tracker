import { PrismaClient, PCB, PCBStatus } from '@prisma/client';
import { PCBRepository } from '../repositories/pcb.repository';
import { ComponentRepository } from '../repositories/component.repository';
import { CreatePCBInput, BulkCreatePCBInput } from '../schemas/pcb.schema';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * Service layer for PCB business logic
 */
export class PCBService {
  private pcbRepository: PCBRepository;
  private componentRepository: ComponentRepository;
  private prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
    this.pcbRepository = new PCBRepository(prisma);
    this.componentRepository = new ComponentRepository(prisma);
  }

  /**
   * Get next available serial number
   */
  async getNextSerial(): Promise<string> {
    try {
      const serial = await this.pcbRepository.getNextSerial();
      logger.info('Retrieved next PCB serial number', { serial });
      return serial;
    } catch (error) {
      logger.error('Error getting next PCB serial', { error });
      throw new AppError('Failed to get next serial number', 500);
    }
  }

  /**
   * Validate serial number format (6 digits, zero-padded)
   */
  validateSerialFormat(serial: string): boolean {
    return /^[0-9]{6}$/.test(serial);
  }

  /**
   * Check if serial number already exists
   */
  async checkSerialUniqueness(serial: string): Promise<boolean> {
    const existing = await this.pcbRepository.findBySerial(serial);
    return existing === null;
  }

  /**
   * Register a new PCB during DFU flashing
   */
  async registerPCB(data: CreatePCBInput, userId: string): Promise<PCB> {
    const { serialNumber, firmwareVersion, componentId } = data;

    // Validate serial format
    if (!this.validateSerialFormat(serialNumber)) {
      throw new AppError('Serial number must be exactly 6 digits', 400);
    }

    // Check serial uniqueness
    const isUnique = await this.checkSerialUniqueness(serialNumber);
    if (!isUnique) {
      throw new AppError(`Serial number ${serialNumber} already exists`, 409);
    }

    // Verify component exists and is a PCB type
    const component = await this.componentRepository.findById(componentId);
    if (!component) {
      throw new AppError('Component not found', 404);
    }
    if (component.category !== 'PCB') {
      throw new AppError('Component must be of category PCB', 400);
    }

    // Create PCB with flash tracking
    try {
      const pcb = await this.pcbRepository.createPCB({
        serialNumber,
        firmwareVersion,
        status: PCBStatus.Flashed,
        flashedAt: new Date(),
        component: {
          connect: { id: componentId },
        },
        flasher: {
          connect: { id: userId },
        },
        creator: {
          connect: { id: userId },
        },
      });

      logger.info('PCB registered successfully', {
        serialNumber,
        pcbId: pcb.id,
        userId,
      });

      return pcb;
    } catch (error) {
      logger.error('Error creating PCB', { error, serialNumber });
      throw new AppError('Failed to create PCB', 500);
    }
  }

  /**
   * Register multiple PCBs in a batch operation
   */
  async registerBulkPCBs(
    pcbArray: BulkCreatePCBInput,
    userId: string
  ): Promise<PCB[]> {
    // Validate batch size
    if (pcbArray.length > 100) {
      throw new AppError('Batch size cannot exceed 100 PCBs', 400);
    }

    // Validate all serial formats
    for (const pcb of pcbArray) {
      if (!this.validateSerialFormat(pcb.serialNumber)) {
        throw new AppError(
          `Invalid serial number format: ${pcb.serialNumber}`,
          400
        );
      }
    }

    // Check for duplicate serials within batch
    const serialSet = new Set(pcbArray.map((p) => p.serialNumber));
    if (serialSet.size !== pcbArray.length) {
      throw new AppError('Duplicate serial numbers detected in batch', 400);
    }

    // Verify all components exist and are PCB type
    const componentIds = [...new Set(pcbArray.map((p) => p.componentId))];
    for (const componentId of componentIds) {
      const component = await this.componentRepository.findById(componentId);
      if (!component) {
        throw new AppError(`Component not found: ${componentId}`, 404);
      }
      if (component.category !== 'PCB') {
        throw new AppError(`Component ${componentId} must be of category PCB`, 400);
      }
    }

    // Use transaction for atomicity
    try {
      const pcbs = await this.prisma.$transaction(async (tx) => {
        // Check all serials for uniqueness within transaction
        for (const pcb of pcbArray) {
          const existing = await this.pcbRepository.findBySerial(
            pcb.serialNumber,
            tx
          );
          if (existing) {
            throw new AppError(
              `Serial number ${pcb.serialNumber} already exists`,
              409
            );
          }
        }

        // Prepare bulk data for createMany (uses flat structure, not relations)
        const bulkData = pcbArray.map((pcb) => ({
          serialNumber: pcb.serialNumber,
          firmwareVersion: pcb.firmwareVersion,
          status: PCBStatus.Flashed,
          flashedAt: new Date(),
          flashedBy: userId,
          createdBy: userId,
          componentId: pcb.componentId,
        }));

        // Create all PCBs
        return this.pcbRepository.createBulkPCBs(bulkData, tx);
      });

      logger.info('Bulk PCB registration successful', {
        count: pcbs.length,
        userId,
      });

      return pcbs;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      logger.error('Error in bulk PCB registration', { error });
      throw new AppError('Failed to register PCBs in batch', 500);
    }
  }
}
