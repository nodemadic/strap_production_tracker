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
  async registerPCB(data: CreatePCBInput, username: string): Promise<PCB> {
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
    // Story 2.6: Set testStatus to Pending when PCB is flashed
    try {
      const pcb = await this.pcbRepository.createPCB({
        serialNumber,
        firmwareVersion,
        status: PCBStatus.Flashed,
        testStatus: 'Pending',
        flashedAt: new Date(),
        component: {
          connect: { id: componentId },
        },
        // Store username string for display (not user ID)
        flashedBy: username,
        createdBy: username,
      });

      logger.info('PCB registered successfully', {
        serialNumber,
        pcbId: pcb.id,
        username,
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
    username: string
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
        // Story 2.6: Set testStatus to Pending when PCB is flashed
        const bulkData = pcbArray.map((pcb) => ({
          serialNumber: pcb.serialNumber,
          firmwareVersion: pcb.firmwareVersion,
          status: PCBStatus.Flashed,
          testStatus: 'Pending' as const,
          flashedAt: new Date(),
          // Store username string for display (not user ID)
          flashedBy: username,
          createdBy: username,
          componentId: pcb.componentId,
        }));

        // Create all PCBs
        return this.pcbRepository.createBulkPCBs(bulkData, tx);
      });

      logger.info('Bulk PCB registration successful', {
        count: pcbs.length,
        username,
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

  /**
   * Story 4.3: Get available PCBs filtered by compatibility
   * Returns PCBs with status 'Available' or 'Salvaged' and test_status 'Pass'
   */
  async getAvailable(
    componentIds?: string[],
    limit: number = 100,
    offset: number = 0,
    tx?: any
  ): Promise<{ data: PCB[]; total: number; hasMore: boolean }> {
    try {
      // Get available PCBs
      let pcbs = await this.pcbRepository.findAvailableWithCompatibility(
        componentIds,
        limit,
        offset,
        tx
      );

      // If component IDs provided, filter by compatibility
      if (componentIds && componentIds.length > 0) {
        pcbs = await this.filterByCompatibility(pcbs, componentIds, tx);
      }

      // Get total count
      const total = await this.pcbRepository.countAvailable(tx);

      return {
        data: pcbs,
        total,
        hasMore: offset + pcbs.length < total,
      };
    } catch (error) {
      logger.error('Error getting available PCBs', { error });
      throw new AppError('Failed to get available PCBs', 500);
    }
  }

  /**
   * Story 4.3: Check if PCB is compatible with strap components
   */
  async checkCompatibility(
    pcbComponentId: string,
    strapComponentIds: string[],
    tx?: any
  ): Promise<boolean> {
    // If no strap components, PCB is compatible
    if (!strapComponentIds || strapComponentIds.length === 0) {
      return true;
    }

    const db = tx || this.prisma;

    try {
      // Check for any incompatibilities between PCB component and strap components
      // We need to check both directions (A->B and B->A) since compatibility can be stored either way
      const incompatibilities = await db.componentCompatibility.findMany({
        where: {
          OR: [
            // PCB component as A, strap component as B
            {
              componentAId: pcbComponentId,
              componentBId: { in: strapComponentIds },
              isCompatible: false,
              OR: [
                { effectiveDate: null },
                { effectiveDate: { lte: new Date() } }
              ],
              AND: [
                { OR: [
                  { expiryDate: null },
                  { expiryDate: { gt: new Date() } }
                ]}
              ]
            },
            // PCB component as B, strap component as A
            {
              componentAId: { in: strapComponentIds },
              componentBId: pcbComponentId,
              isCompatible: false,
              OR: [
                { effectiveDate: null },
                { effectiveDate: { lte: new Date() } }
              ],
              AND: [
                { OR: [
                  { expiryDate: null },
                  { expiryDate: { gt: new Date() } }
                ]}
              ]
            }
          ]
        }
      });

      // If any incompatibility found, PCB is not compatible
      if (incompatibilities.length > 0) {
        logger.debug(`PCB component ${pcbComponentId} incompatible with strap components`, {
          strapComponentIds,
          incompatibilities: incompatibilities.map((i: any) => ({
            componentA: i.componentAId,
            componentB: i.componentBId,
            notes: i.notes
          }))
        });
        return false;
      }

      // Also check component's own compatibility rules if defined
      const pcbComponent = await db.component.findUnique({
        where: { id: pcbComponentId },
        select: { compatibilityRules: true }
      });

      if (pcbComponent?.compatibilityRules) {
        const rules = pcbComponent.compatibilityRules as any;

        // Check if any strap components are in the incompatible list
        if (rules.incompatibleWith && Array.isArray(rules.incompatibleWith)) {
          const hasIncompatible = strapComponentIds.some(id =>
            rules.incompatibleWith.includes(id)
          );
          if (hasIncompatible) {
            logger.debug(`PCB component ${pcbComponentId} has compatibility rules preventing use`, {
              incompatibleWith: rules.incompatibleWith,
              strapComponentIds
            });
            return false;
          }
        }

        // Check if strap components meet required compatibility
        if (rules.requiresAll && Array.isArray(rules.requiresAll)) {
          const hasAllRequired = rules.requiresAll.every((reqId: string) =>
            strapComponentIds.includes(reqId)
          );
          if (!hasAllRequired) {
            logger.debug(`PCB component ${pcbComponentId} requires components not present`, {
              requiresAll: rules.requiresAll,
              strapComponentIds
            });
            return false;
          }
        }
      }

      // If no incompatibilities found, components are compatible
      return true;
    } catch (error) {
      logger.error('Error checking PCB compatibility:', error);
      // On error, assume incompatible for safety
      return false;
    }
  }

  /**
   * Story 4.3: Filter PCBs by compatibility with strap components
   */
  private async filterByCompatibility(
    pcbs: PCB[],
    strapComponentIds: string[],
    tx?: any
  ): Promise<PCB[]> {
    const compatiblePCBs: PCB[] = [];

    for (const pcb of pcbs) {
      const isCompatible = await this.checkCompatibility(
        pcb.componentId,
        strapComponentIds,
        tx
      );
      if (isCompatible) {
        compatiblePCBs.push(pcb);
      }
    }

    return compatiblePCBs;
  }

  /**
   * Story 4.3: Find PCB by serial number
   */
  async findBySerial(
    serialNumber: string,
    tx?: any
  ): Promise<PCB | null> {
    return this.pcbRepository.findBySerial(serialNumber, tx);
  }

  /**
   * Story 4.3: Update PCB status and add history entry
   */
  async updateStatus(
    pcbId: string,
    status: PCBStatus,
    strapId: string | null,
    userId: string,
    tx?: any
  ): Promise<PCB> {
    try {
      const historyEntry = {
        timestamp: new Date().toISOString(),
        action: status === PCBStatus.Assigned ? 'assigned' : 'salvaged',
        strapId,
        userId,
      };

      // Update PCB with new status and current strap ID
      const client = tx || this.prisma;
      const pcb = await client.pCB.update({
        where: { id: pcbId },
        data: {
          status,
          currentStrapId: strapId,
        },
        include: {
          component: true,
        },
      });

      // Append history entry
      await this.pcbRepository.appendHistory(pcbId, historyEntry, tx);

      return pcb;
    } catch (error) {
      logger.error('Error updating PCB status', { error, pcbId });
      throw new AppError('Failed to update PCB status', 500);
    }
  }
}

// Export standalone functions for compatibility with tests
export const getAvailablePCBs = async (
  componentIds?: string[],
  limit: number = 100,
  offset: number = 0
): Promise<any[]> => {
  const pcbService = new PCBService(require('../utils/prisma').prisma);
  const result = await pcbService.getAvailable(componentIds, limit, offset);
  return result.data;
};

export const detectPCBConflict = async (
  pcbSerialNumber: string
): Promise<any> => {
  const pcbService = new PCBService(require('../utils/prisma').prisma);
  const pcb = await pcbService.findBySerial(pcbSerialNumber);

  if (!pcb) {
    return null;
  }

  // Check if PCB is already assigned to a strap
  if (pcb.currentStrapId && pcb.status === 'Assigned') {
    return {
      pcbId: pcb.id,
      currentStrapId: pcb.currentStrapId,
      status: pcb.status,
    };
  }

  return null;
};

export const validatePCBCompatibility = async (
  pcb: any,
  strapComponents: any[]
): Promise<boolean> => {
  // If PCB has no compatibility rules, it's compatible
  if (!pcb.compatibilityRules) {
    return true;
  }

  const rules = pcb.compatibilityRules;
  const strapComponentIds = strapComponents.map(c => c.componentId);

  // Check firmware requirements
  if (rules.minFirmwareVersion && pcb.firmwareVersion < rules.minFirmwareVersion) {
    return false;
  }

  // Check incompatible components
  if (rules.incompatibleWith && Array.isArray(rules.incompatibleWith)) {
    const hasIncompatible = strapComponentIds.some(id =>
      rules.incompatibleWith.includes(id)
    );
    if (hasIncompatible) {
      return false;
    }
  }

  // Check required components
  if (rules.requiresAll && Array.isArray(rules.requiresAll)) {
    const hasAllRequired = rules.requiresAll.every((reqId: string) =>
      strapComponentIds.includes(reqId)
    );
    if (!hasAllRequired) {
      return false;
    }
  }

  return true;
};
