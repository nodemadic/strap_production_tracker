/**
 * Jest Setup File
 * Runs before each test file
 *
 * Provides global utilities and setup for all tests
 */

import { cleanupDatabase, cleanupTestDataByPrefix, cleanupTestUsers } from '../utils/database-cleanup';

// Make cleanup utilities available globally
(global as any).cleanupDatabase = cleanupDatabase;
(global as any).cleanupTestDataByPrefix = cleanupTestDataByPrefix;
(global as any).cleanupTestUsers = cleanupTestUsers;

// Increase timeout for integration tests
jest.setTimeout(30000); // 30 seconds

// Suppress console logs during tests (optional)
// Uncomment to reduce test output noise
// global.console = {
//   ...console,
//   log: jest.fn(),
//   debug: jest.fn(),
//   info: jest.fn(),
//   warn: jest.fn(),
// };
