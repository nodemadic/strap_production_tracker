import { apiClient } from './client';

interface HealthCheckResponse {
  status: string;
  timestamp: string;
  version?: string;
}

/**
 * Health check service
 */
export const healthService = {
  /**
   * Get system health status
   * @returns Health check response
   */
  async getHealth(): Promise<HealthCheckResponse> {
    const response = await apiClient.get<HealthCheckResponse>('/health');
    return response.data;
  },
};
