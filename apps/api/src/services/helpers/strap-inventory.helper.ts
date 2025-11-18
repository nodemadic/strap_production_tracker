/**
 * Strap Inventory Helper
 * Handles inventory availability checks for strap creation
 */

import { prisma } from '../../utils/prisma';
import { Prisma } from '@prisma/client';

/**
 * Check if components are available in inventory
 * Story 4.2 - AC #5
 */
export async function checkInventoryAvailability(
  components: { componentId: string; quantity: number }[]
): Promise<{ available: boolean; missing?: { componentId: string; shortfall: number }[] }> {
  const missing: { componentId: string; shortfall: number }[] = [];

  for (const { componentId, quantity } of components) {
    const component = await prisma.component.findUnique({
      where: { id: componentId },
      select: { currentStock: true },
    });

    if (!component) {
      missing.push({ componentId, shortfall: quantity });
      continue;
    }

    const available = Number(component.currentStock);
    if (available < quantity) {
      missing.push({ componentId, shortfall: quantity - available });
    }
  }

  return {
    available: missing.length === 0,
    missing: missing.length > 0 ? missing : undefined,
  };
}

/**
 * Check inventory availability within a transaction with locking
 * Story 4.2 - AC #5 (RISK-002 fix)
 */
export async function checkInventoryAvailabilityWithTx(
  components: { componentId: string; quantity: number }[],
  tx: Prisma.TransactionClient
): Promise<{ available: boolean; missing?: { componentId: string; shortfall: number }[] }> {
  const missing: { componentId: string; shortfall: number }[] = [];

  for (const { componentId, quantity } of components) {
    // Use SELECT ... FOR UPDATE to lock the row for this transaction
    const result = await tx.$queryRaw<{ id: string; current_stock: bigint }[]>`
      SELECT id, current_stock
      FROM components
      WHERE id = ${componentId}
      FOR UPDATE
    `;

    const component = result[0];
    if (!component) {
      missing.push({ componentId, shortfall: quantity });
      continue;
    }

    const available = Number(component.current_stock);
    if (available < quantity) {
      missing.push({ componentId, shortfall: quantity - available });
    }
  }

  return {
    available: missing.length === 0,
    missing: missing.length > 0 ? missing : undefined,
  };
}

/**
 * Format missing component names for error messages
 */
export async function formatMissingComponents(
  missing: { componentId: string; shortfall: number }[],
  tx?: Prisma.TransactionClient
): Promise<string> {
  const client = tx || prisma;

  const componentNames = await Promise.all(
    missing.map(async (m: { componentId: string; shortfall: number }) => {
      const comp = await client.component.findUnique({
        where: { id: m.componentId },
        select: { name: true },
      });
      return comp?.name || m.componentId;
    })
  );

  return componentNames.join(', ');
}
