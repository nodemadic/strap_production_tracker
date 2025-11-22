/**
 * Error Handling Middleware
 *
 * Centralized error handler for Express application
 */

import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ZodError } from 'zod';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

/**
 * Standard API Error Response Format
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
 * Global error handler middleware
 *
 * This should be the last middleware in the Express app
 */
export function errorHandler(
  error: Error | AppError | ZodError,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Generate request ID if not already present
  const requestId = (req as any).id || uuidv4();

  // Determine status code, code, and details
  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Internal server error';
  let details: Record<string, any> | undefined;

  // Handle Zod validation errors
  if (error instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = {
      errors: error.errors.map((err) => ({
        path: err.path.join('.'),
        message: err.message,
      })),
    };
  } else if (error instanceof AppError) {
    statusCode = error.statusCode;
    code = error.code || 'APP_ERROR';
    message = error.message;
    details = error.details;
  }

  // Log error
  logger.error('Error occurred:', {
    requestId,
    code,
    message: error.message,
    stack: error.stack,
    path: req.path,
    method: req.method,
    details,
  });

  // Build standardized error response
  const errorResponse: ApiErrorResponse = {
    success: false,
    error: {
      code,
      message,
      ...(details && { details }),
      timestamp: new Date().toISOString(),
      requestId,
    },
  };

  // Send error response
  res.status(statusCode).json(errorResponse);
}

/**
 * 404 Not Found handler
 */
export function notFoundHandler(
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = (req as any).id || uuidv4();

  const errorResponse: ApiErrorResponse = {
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.path} not found`,
      timestamp: new Date().toISOString(),
      requestId,
    },
  };

  res.status(404).json(errorResponse);
}
