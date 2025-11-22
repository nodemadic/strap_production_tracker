/**
 * Authentication Routes
 *
 * Defines API endpoints for authentication:
 * POST   /api/v1/auth/login    - User login
 * POST   /api/v1/auth/refresh  - Refresh access token
 * POST   /api/v1/auth/logout   - User logout
 * GET    /api/v1/auth/me       - Get current user
 */

import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

// Rate limiter for login endpoint - prevents brute force attacks
// Disabled in test environment to prevent interference with test suite
const loginLimiter = process.env.NODE_ENV === 'test'
  ? (_req: any, _res: any, next: any) => next() // No-op in test mode
  : rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 5, // 5 login attempts per window
      message: 'Too many login attempts, please try again later',
      standardHeaders: true, // Return rate limit info in RateLimit-* headers
      legacyHeaders: false, // Disable X-RateLimit-* headers
    });

// Public routes (no authentication required)
router.post('/login', loginLimiter, authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

// Protected routes (authentication required)
router.get('/me', authenticate, authController.getCurrentUser);

export default router;
