/**
 * MSW Request Handlers
 * Mock API responses for testing
 * Story 3.6: Test Infrastructure Technical Debt - MSW Implementation
 */
import { http, HttpResponse } from 'msw';
import type { NextSerialResponse, PCB, Component } from '@shared/types';

const API_BASE_URL = 'http://localhost:3000/api/v1';

/**
 * Default mock data for PCB endpoints
 */
export const mockPCBData = {
  nextSerial: { serialNumber: '000001' } as NextSerialResponse,
  createdPCB: {
    id: 'pcb-1',
    serialNumber: '000001',
    firmwareVersion: 'v1.0.0',
    componentId: 'comp-1',
    status: 'Flashed' as const,
    flashedAt: '2025-10-21T00:00:00Z',
    flashedBy: 'user-123',
    createdAt: '2025-10-21T00:00:00Z',
    updatedAt: '2025-10-21T00:00:00Z',
  } as PCB,
};

/**
 * Default mock data for Component endpoints
 */
export const mockComponentData = {
  components: [
    {
      id: 'comp-1',
      sku: 'PCB-001',
      name: 'Main PCB Rev A',
      category: 'PCB',
      unitOfMeasure: 'ea',
      currentStock: 100,
      reorderThreshold: 20,
      isActive: true,
      createdAt: '2025-10-21T00:00:00Z',
      updatedAt: '2025-10-21T00:00:00Z',
    },
    {
      id: 'comp-2',
      sku: 'PCB-002',
      name: 'Main PCB Rev B',
      category: 'PCB',
      unitOfMeasure: 'ea',
      currentStock: 50,
      reorderThreshold: 10,
      isActive: true,
      createdAt: '2025-10-21T00:00:00Z',
      updatedAt: '2025-10-21T00:00:00Z',
    },
  ] as Component[],
};

/**
 * MSW Handlers for PCB and Component endpoints
 */
export const handlers = [
  // GET /pcbs/next-serial
  http.get(`${API_BASE_URL}/pcbs/next-serial`, () => {
    return HttpResponse.json(mockPCBData.nextSerial);
  }),

  // POST /pcbs - Create single PCB
  http.post(`${API_BASE_URL}/pcbs`, async ({ request }) => {
    const body = await request.json() as any;
    return HttpResponse.json({
      ...mockPCBData.createdPCB,
      serialNumber: body.serialNumber,
      firmwareVersion: body.firmwareVersion,
      componentId: body.componentId,
    });
  }),

  // POST /pcbs/bulk - Create bulk PCBs
  http.post(`${API_BASE_URL}/pcbs/bulk`, async ({ request }) => {
    const body = await request.json() as any[];
    return HttpResponse.json(
      body.map((pcb, index) => ({
        ...mockPCBData.createdPCB,
        id: `pcb-${index + 1}`,
        serialNumber: pcb.serialNumber,
        firmwareVersion: pcb.firmwareVersion,
        componentId: pcb.componentId,
      }))
    );
  }),

  // GET /components - Get components (with optional query params)
  http.get(`${API_BASE_URL}/components`, ({ request }) => {
    const url = new URL(request.url);
    const category = url.searchParams.get('category');

    let filteredComponents = mockComponentData.components;
    if (category) {
      filteredComponents = mockComponentData.components.filter(
        (c) => c.category === category
      );
    }

    return HttpResponse.json({
      data: filteredComponents,
      pagination: {
        total: filteredComponents.length,
        page: 1,
        limit: 10,
      },
    });
  }),
];

/**
 * Create custom handlers for specific test scenarios
 */
export const createCustomHandlers = {
  /**
   * Handler for next serial with custom value
   */
  nextSerial: (serialNumber: string) =>
    http.get(`${API_BASE_URL}/pcbs/next-serial`, () => {
      return HttpResponse.json({ serialNumber });
    }),

  /**
   * Handler for duplicate serial error
   */
  duplicateSerialError: (serialNumber: string) =>
    http.post(`${API_BASE_URL}/pcbs`, () => {
      return HttpResponse.json(
        {
          error: {
            message: `Serial number ${serialNumber} already exists`,
          },
        },
        { status: 409 }
      );
    }),

  /**
   * Handler for bulk duplicate error
   */
  bulkDuplicateError: (serialNumber: string) =>
    http.post(`${API_BASE_URL}/pcbs/bulk`, () => {
      return HttpResponse.json(
        {
          error: {
            message: `Duplicate serial number in batch: ${serialNumber}`,
          },
        },
        { status: 400 }
      );
    }),

  /**
   * Handler for network error
   */
  networkError: (endpoint: string) =>
    http.get(`${API_BASE_URL}${endpoint}`, () => {
      return HttpResponse.error();
    }),
};
