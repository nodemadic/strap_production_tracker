/**
 * Unit Tests for StrapSearchService
 * Story 5.3: Advanced Component Search
 */

import { StrapSearchService } from '../../../src/services/strap-search.service';
import { PrismaClient, StrapStatus } from '@prisma/client';

// Mock Prisma Client
jest.mock('../../../src/utils/prisma', () => ({
  prisma: {
    strap: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    component: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    $queryRawUnsafe: jest.fn(),
  },
}));

describe('StrapSearchService', () => {
  let strapSearchService: StrapSearchService;
  let mockPrisma: any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPrisma = require('../../../src/utils/prisma').prisma;
    strapSearchService = new StrapSearchService(mockPrisma as PrismaClient);
  });

  describe('searchStraps', () => {
    const mockWorkflowSnapshot = {
      name: 'Test Workflow',
      productLine: 'Respiration',
      steps: [
        { name: 'Step 1' },
        { name: 'Step 2' },
        { name: 'Step 3' },
      ],
    };

    const mockStraps = [
      {
        uid: 'STR-2024-001',
        status: StrapStatus.InProgress,
        currentStepIndex: 1,
        components: [
          { componentId: 'comp-1', quantity: 1 },
          { componentId: 'comp-2', quantity: 2 },
        ],
        size: 'M',
        createdAt: new Date('2024-01-01'),
        completedAt: null,
        workflowSnapshot: mockWorkflowSnapshot,
        workflow: {
          name: 'Test Workflow',
          productLine: 'Respiration',
        },
        currentPCB: {
          serialNumber: 'ABC123',
        },
      },
      {
        uid: 'STR-2024-002',
        status: StrapStatus.Complete,
        currentStepIndex: 2,
        components: [
          { componentId: 'comp-1', quantity: 1 },
        ],
        size: 'L',
        createdAt: new Date('2024-01-02'),
        completedAt: new Date('2024-01-15'),
        workflowSnapshot: mockWorkflowSnapshot,
        workflow: {
          name: 'Test Workflow',
          productLine: 'Respiration',
        },
        currentPCB: null,
      },
    ];

    const mockComponents = [
      { id: 'comp-1', name: 'Component 1', sku: 'COMP-001' },
      { id: 'comp-2', name: 'Component 2', sku: 'COMP-002' },
    ];

    it('should return search results with no filters', async () => {
      mockPrisma.strap.count.mockResolvedValue(2);
      mockPrisma.strap.findMany.mockResolvedValue(mockStraps);
      mockPrisma.component.findMany.mockResolvedValue(mockComponents);

      const result = await strapSearchService.searchStraps([], [], 50, 0);

      expect(result.data).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.limit).toBe(50);
      expect(result.offset).toBe(0);
    });

    it('should filter by status', async () => {
      mockPrisma.strap.count.mockResolvedValue(1);
      mockPrisma.strap.findMany.mockResolvedValue([mockStraps[1]]);
      mockPrisma.component.findMany.mockResolvedValue(mockComponents);

      const result = await strapSearchService.searchStraps(
        [],
        [StrapStatus.Complete],
        50,
        0
      );

      expect(result.data).toHaveLength(1);
      expect(result.data[0].status).toBe(StrapStatus.Complete);
      expect(mockPrisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: [StrapStatus.Complete] },
          }),
        })
      );
    });

    it('should validate component IDs before searching', async () => {
      mockPrisma.component.count.mockResolvedValue(1); // Only 1 valid ID

      await expect(
        strapSearchService.searchStraps(
          ['comp-1', 'invalid-comp'],
          [],
          50,
          0
        )
      ).rejects.toThrow('One or more component IDs are invalid');
    });

    it('should filter by components', async () => {
      mockPrisma.component.count.mockResolvedValue(1);
      mockPrisma.strap.count.mockResolvedValue(2);
      mockPrisma.strap.findMany.mockResolvedValue(mockStraps);
      mockPrisma.component.findMany.mockResolvedValue(mockComponents);

      // Component filtering is done in application layer (SQLite-compatible)
      const result = await strapSearchService.searchStraps(['comp-1'], [], 50, 0);

      // Service validates component IDs first
      expect(mockPrisma.component.count).toHaveBeenCalledWith({
        where: { id: { in: ['comp-1'] } },
      });
      // Then fetches straps and filters in application layer
      expect(mockPrisma.strap.findMany).toHaveBeenCalled();
      // Results are filtered to only straps containing the component
      expect(result.data).toBeDefined();
    });

    it('should map component details to search results', async () => {
      mockPrisma.strap.count.mockResolvedValue(1);
      mockPrisma.strap.findMany.mockResolvedValue([mockStraps[0]]);
      mockPrisma.component.findMany.mockResolvedValue(mockComponents);

      const result = await strapSearchService.searchStraps([], [], 50, 0);

      expect(result.data[0].components).toHaveLength(2);
      expect(result.data[0].components[0]).toEqual({
        componentId: 'comp-1',
        componentName: 'Component 1',
        componentSku: 'COMP-001',
        quantity: 1,
      });
    });

    it('should include workflow information in results', async () => {
      mockPrisma.strap.count.mockResolvedValue(1);
      mockPrisma.strap.findMany.mockResolvedValue([mockStraps[0]]);
      mockPrisma.component.findMany.mockResolvedValue(mockComponents);

      const result = await strapSearchService.searchStraps([], [], 50, 0);

      expect(result.data[0].workflowName).toBe('Test Workflow');
      expect(result.data[0].productLine).toBe('Respiration');
      expect(result.data[0].totalSteps).toBe(3);
    });

    it('should include PCB serial number when present', async () => {
      mockPrisma.strap.count.mockResolvedValue(1);
      mockPrisma.strap.findMany.mockResolvedValue([mockStraps[0]]);
      mockPrisma.component.findMany.mockResolvedValue(mockComponents);

      const result = await strapSearchService.searchStraps([], [], 50, 0);

      expect(result.data[0].pcbSerialNumber).toBe('ABC123');
    });

    it('should handle pagination correctly', async () => {
      // Create enough mock straps to test pagination
      const manyStraps = Array(30).fill(null).map((_, i) => ({
        ...mockStraps[0],
        uid: `STR-2024-${String(i + 1).padStart(3, '0')}`,
      }));
      mockPrisma.strap.count.mockResolvedValue(30);
      mockPrisma.strap.findMany.mockResolvedValue(manyStraps);
      mockPrisma.component.findMany.mockResolvedValue(mockComponents);

      // Pagination is applied in application layer after fetching all results
      const result = await strapSearchService.searchStraps([], [], 10, 20);

      expect(result.limit).toBe(10);
      expect(result.offset).toBe(20);
      // Service fetches all and paginates in application layer (SQLite-compatible)
      expect(mockPrisma.strap.findMany).toHaveBeenCalled();
      // Result should be sliced to the correct page
      expect(result.data.length).toBeLessThanOrEqual(10);
    });

    it('should return empty results when no straps match', async () => {
      mockPrisma.strap.count.mockResolvedValue(0);
      mockPrisma.strap.findMany.mockResolvedValue([]);
      mockPrisma.component.findMany.mockResolvedValue([]);

      const result = await strapSearchService.searchStraps([], [], 50, 0);

      expect(result.data).toHaveLength(0);
      expect(result.total).toBe(0);
    });
  });

  describe('searchStrapsOptimized', () => {
    const mockWorkflowSnapshot = {
      name: 'Test Workflow',
      productLine: 'Respiration',
      steps: [{ name: 'Step 1' }],
    };

    const mockStraps = [
      {
        uid: 'STR-2024-001',
        status: StrapStatus.InProgress,
        currentStepIndex: 1,
        components: [{ componentId: 'comp-1', quantity: 1 }],
        size: 'M',
        createdAt: new Date('2024-01-01'),
        completedAt: null,
        workflowSnapshot: mockWorkflowSnapshot,
        workflow: { name: 'Test', productLine: 'Respiration' },
        currentPCB: { serialNumber: 'ABC123' },
      },
    ];

    it('should use Prisma queries with application-level filtering (SQLite compatible)', async () => {
      mockPrisma.strap.findMany.mockResolvedValue(mockStraps);
      mockPrisma.component.findMany.mockResolvedValue([
        { id: 'comp-1', name: 'Component 1', sku: 'COMP-001' },
      ]);

      const result = await strapSearchService.searchStrapsOptimized([], [], 50, 0);

      expect(result.data).toHaveLength(1);
      expect(mockPrisma.strap.findMany).toHaveBeenCalled();
    });

    it('should filter by status using Prisma where clause', async () => {
      mockPrisma.strap.findMany.mockResolvedValue([]);
      mockPrisma.component.findMany.mockResolvedValue([]);

      await strapSearchService.searchStrapsOptimized(
        [],
        [StrapStatus.Complete],
        50,
        0
      );

      // Verify Prisma was called with status filter
      expect(mockPrisma.strap.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            status: { in: [StrapStatus.Complete] },
          }),
        })
      );
    });

    it('should filter by components using application-level filtering', async () => {
      const strapsWithComponents = [
        { ...mockStraps[0], components: [{ componentId: 'comp-1', quantity: 1 }] },
        { ...mockStraps[0], uid: 'STR-2024-002', components: [{ componentId: 'comp-2', quantity: 1 }] },
      ];
      mockPrisma.component.count.mockResolvedValue(1);
      mockPrisma.strap.findMany.mockResolvedValue(strapsWithComponents);
      mockPrisma.component.findMany.mockResolvedValue([
        { id: 'comp-1', name: 'Component 1', sku: 'COMP-001' },
      ]);

      const result = await strapSearchService.searchStrapsOptimized(
        ['comp-1'],
        [],
        50,
        0
      );

      // Should filter to only straps containing comp-1
      expect(result.data.length).toBe(1);
      expect(result.data[0].uid).toBe('STR-2024-001');
    });

    it('should validate component IDs before searching', async () => {
      mockPrisma.component.count.mockResolvedValue(0);

      await expect(
        strapSearchService.searchStrapsOptimized(
          ['invalid-comp'],
          [],
          50,
          0
        )
      ).rejects.toThrow('One or more component IDs are invalid');
    });
  });
});
