/**
 * Test user fixtures for authentication tests
 */

import bcrypt from 'bcrypt';

export const testUsers = {
  admin: {
    email: 'admin@test.com',
    password: 'Admin123!',
    passwordHash: '', // Will be generated
    name: 'Test Admin',
    role: 'Admin',
  },
  engineer: {
    email: 'engineer@test.com',
    password: 'Engineer123!',
    passwordHash: '',
    name: 'Test Engineer',
    role: 'Engineer',
  },
  technician: {
    email: 'technician@test.com',
    password: 'Tech123!',
    passwordHash: '',
    name: 'Test Technician',
    role: 'Technician',
  },
};

/**
 * Generate password hashes for test users
 */
export async function generateTestPasswordHashes(): Promise<typeof testUsers> {
  const users = { ...testUsers };

  for (const key of Object.keys(users) as (keyof typeof users)[]) {
    users[key].passwordHash = await bcrypt.hash(users[key].password, 10);
  }

  return users;
}
