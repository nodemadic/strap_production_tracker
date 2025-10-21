import { PrismaClient, PCB, Prisma } from '@prisma/client';
import { BaseRepository } from './base.repository';

/**
 * Repository for PCB data access
 */
export class PCBRepository extends BaseRepository<PCB> {
  constructor(prisma: PrismaClient) {
    super(prisma, 'pCB' as Prisma.ModelName);
  }

  /**
   * Get next available sequential serial number using database function
   */
  async getNextSerial(tx?: Prisma.TransactionClient): Promise<string> {
    const client = (tx || this.prisma) as PrismaClient;
    const result = await client.$queryRaw<{ get_next_pcb_serial: string }[]>`
      SELECT get_next_pcb_serial()
    `;
    return result[0].get_next_pcb_serial;
  }

  /**
   * Find PCB by serial number (for uniqueness validation)
   */
  async findBySerial(
    serialNumber: string,
    tx?: Prisma.TransactionClient
  ): Promise<PCB | null> {
    const client = (tx || this.prisma) as PrismaClient;
    return client.pCB.findUnique({
      where: { serialNumber },
    });
  }

  /**
   * Create a new PCB record
   */
  async createPCB(
    data: Prisma.PCBCreateInput,
    tx?: Prisma.TransactionClient
  ): Promise<PCB> {
    const client = (tx || this.prisma) as PrismaClient;
    return client.pCB.create({
      data,
      include: {
        component: true,
      },
    });
  }

  /**
   * Create multiple PCBs in bulk within a transaction
   */
  async createBulkPCBs(
    pcbArray: Prisma.PCBCreateManyInput[],
    tx?: Prisma.TransactionClient
  ): Promise<PCB[]> {
    const client = (tx || this.prisma) as PrismaClient;

    // Use createMany for efficient bulk insert
    await client.pCB.createMany({
      data: pcbArray,
      skipDuplicates: false, // Throw error on duplicate serial numbers
    });

    // Fetch the created PCBs with their component relations
    const serialNumbers = pcbArray.map((pcb) => pcb.serialNumber);
    return client.pCB.findMany({
      where: {
        serialNumber: {
          in: serialNumbers,
        },
      },
      include: {
        component: true,
      },
    });
  }
}
