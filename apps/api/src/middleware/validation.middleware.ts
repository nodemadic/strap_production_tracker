/**
 * Request Validation Middleware
 *
 * Factory function that creates validation middleware using Zod schemas
 */

import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { AppError } from '../utils/errors';

/**
 * Validation target (where to validate from the request)
 */
export type ValidationTarget = 'body' | 'query' | 'params';

/**
 * Creates a validation middleware for the specified Zod schema
 *
 * @param schema - Zod schema to validate against
 * @param target - Which part of the request to validate (default: 'body')
 * @returns Express middleware function
 *
 * @example
 * router.post('/login', validate(loginSchema), authController.login);
 */
export const validate = (schema: ZodSchema, target: ValidationTarget = 'body') => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      // Validate the specified part of the request
      const validated = await schema.parseAsync(req[target]);

      // Replace the request data with validated data (properly typed and sanitized)
      req[target] = validated;

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        // Transform Zod errors into a more user-friendly format
        const details = error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
          code: err.code,
        }));

        next(
          new AppError(
            'Validation failed',
            400,
            'VALIDATION_ERROR',
            { errors: details }
          )
        );
      } else {
        next(error);
      }
    }
  };
};
