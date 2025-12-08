import { apiClient, isAsyncWriteResponse, AsyncWriteResponse } from './client';
import type {
  PCB,
  CreatePCBRequest,
  CreatePCBBulkRequest,
  NextSerialResponse,
  AvailablePCBsResponse,
  PCBInventoryQueryParams,
  PCBInventoryResponse,
} from '@shared/types';

/**
 * PCB service for managing PCB serial number assignment and registration
 * Story 2.2: PCB Serial Number Assignment System
 */
export const pcbService = {
  /**
   * Get the next available PCB serial number
   * @returns Next sequential serial number (6-digit zero-padded format)
   */
  async getNextSerial(): Promise<NextSerialResponse> {
    const response = await apiClient.get<NextSerialResponse>('/pcbs/next-serial');
    return response.data;
  },

  /**
   * Register a new PCB after DFU flashing
   * @param data - PCB creation data (serialNumber, firmwareVersion, componentId)
   * @returns Created PCB record
   *
   * Note: In CQRS mode, returns 202 Accepted with placeholder data.
   */
  async createPCB(data: CreatePCBRequest): Promise<PCB> {
    const response = await apiClient.post<PCB | AsyncWriteResponse>('/pcbs', data);

    // Handle 202 Accepted from CQRS async write pattern
    if (isAsyncWriteResponse(response)) {
      return {
        id: response.data.requestId,
        serialNumber: data.serialNumber,
        componentId: data.componentId,
        firmwareVersion: data.firmwareVersion,
        status: 'Flashed',
        testStatus: 'Pending',
        history: [],
        quarantineReason: null,
        flashedAt: new Date().toISOString(),
        testedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    return response.data as PCB;
  },

  /**
   * Bulk register multiple PCBs (max 100 per batch)
   * Uses atomic transaction - all succeed or all fail
   * @param pcbs - Array of PCB creation data
   * @returns Array of created PCB records
   *
   * Note: In CQRS mode, returns 202 Accepted with placeholder data.
   */
  async createBulkPCBs(pcbs: CreatePCBBulkRequest): Promise<PCB[]> {
    const response = await apiClient.post<PCB[] | AsyncWriteResponse>('/pcbs/bulk', pcbs);

    // Handle 202 Accepted from CQRS async write pattern
    if (isAsyncWriteResponse(response)) {
      const now = new Date().toISOString();
      return pcbs.map((data, index) => ({
        id: `${response.data.requestId}-${index}`,
        serialNumber: data.serialNumber,
        componentId: data.componentId,
        firmwareVersion: data.firmwareVersion,
        status: 'Flashed' as const,
        testStatus: 'Pending' as const,
        history: [],
        quarantineReason: null,
        flashedAt: now,
        testedAt: null,
        createdAt: now,
        updatedAt: now,
      }));
    }

    return response.data as PCB[];
  },

  /**
   * Story 4.3: Get available PCBs filtered by compatibility
   * @param componentIds - Optional array of component IDs for compatibility filtering
   * @returns List of available PCBs with pagination info
   */
  async getAvailable(componentIds?: string[]): Promise<AvailablePCBsResponse> {
    const params = componentIds ? { componentIds } : {};
    const response = await apiClient.get<AvailablePCBsResponse>('/pcbs/available', { params });
    return response.data;
  },

  /**
   * Story 4.3: Get PCB by serial number for WebSocket updates
   * @param serialNumber - PCB serial number
   * @returns PCB record
   */
  async getBySerialNumber(serialNumber: string): Promise<{ data: PCB }> {
    const response = await apiClient.get<PCB>(`/pcbs/${serialNumber}`);
    return { data: response.data };
  },

  /**
   * Get all PCBs with pagination, sorting, and filtering
   * @param params - Query parameters for pagination, sorting, and filtering
   * @returns Paginated PCB inventory response
   */
  async getInventory(params: PCBInventoryQueryParams = {}): Promise<PCBInventoryResponse> {
    const queryParams: Record<string, string> = {};

    if (params.page) queryParams.page = params.page.toString();
    if (params.limit) queryParams.limit = params.limit.toString();
    if (params.sortBy) queryParams.sortBy = params.sortBy;
    if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
    if (params.status) queryParams.status = params.status;
    if (params.statuses && params.statuses.length > 0) {
      queryParams.statuses = params.statuses.join(',');
    }
    if (params.search) queryParams.search = params.search;
    if (params.componentId) queryParams.componentId = params.componentId;
    if (params.testStatus) queryParams.testStatus = params.testStatus;

    const response = await apiClient.get<PCBInventoryResponse>('/pcbs', { params: queryParams });
    return response.data;
  },
};
