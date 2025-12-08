/**
 * Rate Limiting Middleware
 *
 * Configures rate limiting for API endpoints to prevent abuse
 */

import rateLimit from 'express-rate-limit';
import { config } from '../utils/config';

/**
 * General API rate limiter
 * - Test: Disabled (tests make many rapid requests)
 * - Development: 100 requests per minute (generous for testing)
 * - Production: Configurable via API_RATE_LIMIT environment variable
 */
export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: config.apiRateLimit,
  message: {
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP, please try again later.',
      timestamp: new Date().toISOString(),
      requestId: 'rate-limit',
    },
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  // Use IP address as the key
  keyGenerator: (req) => {
    return req.ip || 'unknown';
  },
  // Skip rate limiting in test environment
  skip: () => config.nodeEnv === 'test',
});

/**
 * Stricter rate limiter for authentication endpoints
 * Prevents brute force attacks on login/register
 * - Development: More lenient (50 requests per 15 minutes)
 * - Production: Strict (5 requests per 15 minutes)
 */
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.nodeEnv === 'production' ? 5 : 50, // Lenient in dev for testing
  message: {
    error: {
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication attempts, please try again later.',
      timestamp: new Date().toISOString(),
      requestId: 'auth-rate-limit',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return req.ip || 'unknown';
  },
  skipSuccessfulRequests: true, // Don't count successful auth requests
  // Skip rate limiting in test environment
  skip: () => config.nodeEnv === 'test',
});
