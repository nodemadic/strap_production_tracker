/**
 * Simple test to verify allocation logic
 */

import { prisma } from '../../../src/utils/prisma';

jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    component: {
      findUnique: jest.fn(),
    },
  },
}));

import { checkInventoryAvailability } from '../../../src/services/helpers/strap-inventory.helper';

describe('Simple Allocation Test', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should calculate available correctly', async () => {
    (prisma.component.findUnique as jest.Mock).mockResolvedValue({
      currentStock: 5,
      allocatedQuantity: 0
    });

    const result = await checkInventoryAvailability([
      { componentId: 'test', quantity: 10 }
    ]);

    expect(result.available).toBe(false);
    expect(result.missing).toEqual([
      { componentId: 'test', shortfall: 5 }
    ]);
  });

  it('should account for allocation', async () => {
    (prisma.component.findUnique as jest.Mock).mockResolvedValue({
      currentStock: 100,
      allocatedQuantity: 80
    });

    const result = await checkInventoryAvailability([
      { componentId: 'test', quantity: 30 }
    ]);

    expect(result.available).toBe(false);
    expect(result.missing).toEqual([
      { componentId: 'test', shortfall: 10 }
    ]);
  });
});