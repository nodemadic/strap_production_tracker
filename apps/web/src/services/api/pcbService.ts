import { apiClient } from './client';
import type {
  PCB,
  CreatePCBRequest,
  CreatePCBBulkRequest,
  NextSerialResponse,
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
   */
  async createPCB(data: CreatePCBRequest): Promise<PCB> {
    const response = await apiClient.post<PCB>('/pcbs', data);
    return response.data;
  },

  /**
   * Bulk register multiple PCBs (max 100 per batch)
   * Uses atomic transaction - all succeed or all fail
   * @param pcbs - Array of PCB creation data
   * @returns Array of created PCB records
   */
  async createBulkPCBs(pcbs: CreatePCBBulkRequest): Promise<PCB[]> {
    const response = await apiClient.post<PCB[]>('/pcbs/bulk', pcbs);
    return response.data;
  },
};
