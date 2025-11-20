/**
 * User role enumeration
 */
export type UserRole = 'Engineer' | 'OrderManagement' | 'Technician' | 'Admin';
/**
 * User entity
 */
export interface User {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    createdAt: Date;
    lastLoginAt: Date | null;
}
//# sourceMappingURL=user.d.ts.map