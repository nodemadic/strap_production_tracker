/**
 * MSW Server Setup for Node Environment (Vitest)
 * Story 3.6: Test Infrastructure Technical Debt - MSW Implementation
 */
import { setupServer } from 'msw/node';
import { handlers } from './handlers';

/**
 * Create MSW server instance with default handlers
 * This server will intercept HTTP requests during tests
 */
export const server = setupServer(...handlers);
