/**
 * Error Handling Utilities
 *
 * Provides consistent error message extraction from API responses
 */

import { AxiosError } from 'axios';

/**
 * API Error Response shape from backend
 */
interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
    timestamp: string;
    requestId: string;
  };
}

/**
 * Extract a user-friendly error message from an error object
 *
 * Handles:
 * - Axios errors with API error response format
 * - Standard Error objects
 * - Unknown error types
 *
 * @param error - The error to extract message from
 * @param fallback - Fallback message if extraction fails
 * @returns User-friendly error message
 */
export function getApiErrorMessage(
  error: unknown,
  fallback: string = 'An unexpected error occurred'
): string {
  // Handle Axios errors
  if (isAxiosError(error)) {
    const data = error.response?.data as ApiErrorResponse | undefined;

    // Check for API error response format
    if (data?.error?.message) {
      return data.error.message;
    }

    // Check for validation error details
    if (data?.error?.details?.errors) {
      const validationErrors = data.error.details.errors as Array<{
        path: string;
        message: string;
      }>;
      if (validationErrors.length > 0) {
        return validationErrors.map((e) => `${e.path}: ${e.message}`).join(', ');
      }
    }

    // Fall back to axios error message
    if (error.message) {
      return error.message;
    }
  }

  // Handle standard Error objects
  if (error instanceof Error) {
    return error.message;
  }

  // Handle string errors
  if (typeof error === 'string') {
    return error;
  }

  return fallback;
}

/**
 * Type guard to check if an error is an AxiosError
 */
function isAxiosError(error: unknown): error is AxiosError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'isAxiosError' in error &&
    (error as AxiosError).isAxiosError === true
  );
}

/**
 * Extract error code from API error response
 */
export function getApiErrorCode(error: unknown): string | null {
  if (isAxiosError(error)) {
    const data = error.response?.data as ApiErrorResponse | undefined;
    return data?.error?.code || null;
  }
  return null;
}
