/**
 * Test user fixtures for authentication tests
 * Note: Auth is now external via Cognito/MockAuth - no passwordHash in User model
 */

export const testUsers = {
  admin: {
    username: 'test-admin',
    email: 'admin@test.com',
    password: 'Admin123!', // Used for login, not stored
    name: 'Test Admin',
    role: 'Admin' as const,
    isActive: true,
  },
  engineer: {
    username: 'test-engineer',
    email: 'engineer@test.com',
    password: 'Engineer123!',
    name: 'Test Engineer',
    role: 'Engineer' as const,
    isActive: true,
  },
  technician: {
    username: 'test-technician',
    email: 'technician@test.com',
    password: 'Tech123!',
    name: 'Test Technician',
    role: 'Technician' as const,
    isActive: true,
  },
};

/**
 * Get user data suitable for database creation (excludes password)
 */
export function getDbUserData(userKey: keyof typeof testUsers) {
  const { password, ...dbUser } = testUsers[userKey];
  return dbUser;
}

/**
 * Get all users for database creation
 */
export function getAllDbUsers() {
  return Object.keys(testUsers).map((key) =>
    getDbUserData(key as keyof typeof testUsers)
  );
}
