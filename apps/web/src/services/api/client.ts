import axios, { AxiosResponse } from 'axios';
import { useAuthStore } from '@/stores/authStore';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

/**
 * CQRS Async Write Response (202 Accepted)
 * Returned when write operations are queued for async processing
 */
export interface AsyncWriteResponse {
  status: 'accepted';
  message: string;
  requestId: string;
  queuedAt: string;
}

/**
 * Check if response is a CQRS async write response (202 Accepted)
 */
export function isAsyncWriteResponse(response: AxiosResponse): response is AxiosResponse<AsyncWriteResponse> {
  return response.status === 202 && response.data?.status === 'accepted';
}

/**
 * Axios client configured with base URL and interceptors
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Request interceptor to add JWT Bearer token to all requests
 */
apiClient.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

/**
 * Response interceptor for error handling and token refresh
 */
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    // If 401 Unauthorized, logout user
    if (error.response?.status === 401) {
      const { logout } = useAuthStore.getState();
      logout();
      // Redirect to login page
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Export alias for backward compatibility
export const api = apiClient;
