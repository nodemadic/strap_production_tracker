# Dev Notes

## Previous Story Insights
- Story 1.2 established the database schema with users table including password_hash field
- Users table includes role field (Engineer, OrderManagement, Technician, Admin) for RBAC
- Audit fields (created_by, updated_by) are set up in schema but population mechanism will be implemented in this story via middleware
- Prisma ORM is configured and ready to use for user queries
- Redis is available in Docker environment for session/token storage

## Architecture Overview
This story implements a pluggable authentication system that separates authentication providers from authorization logic. The system uses JWT tokens for stateless authentication and Redis for refresh token storage. The provider interface allows easy swapping between local auth (for MVP) and future SSO integration without changing application code.

[Source: architecture/backend-architecture.md#authentication-and-authorization]

## AuthProvider Interface Design

**Core Interface:**
```typescript
interface AuthProvider {
  authenticate(credentials: any): Promise<{ user: User; token: string }>;
  verify(token: string): Promise<JWTPayload>;
  refresh(refreshToken: string): Promise<{ token: string; refreshToken: string }>;
}
```

**JWT Payload Structure:**
```typescript
interface JWTPayload {
  userId: string;
  email: string;
  role: string;
}
```

The interface is intentionally generic - `credentials` can be `{email, password}` for local auth or `{ssoToken}` for SSO providers.

[Source: architecture/backend-architecture.md#L413-417, L340-344]

## Local Authentication Implementation

**JWT Configuration:**
- Library: jsonwebtoken 9.0+
- Token expiry: 15 minutes (configurable via JWT_EXPIRY env variable)
- Refresh token expiry: 7 days (stored in Redis)
- Algorithm: HS256 (HMAC with SHA-256)
- Secret: Stored in JWT_SECRET environment variable

**Password Verification:**
- Use bcrypt for password comparison (already installed from Story 1.2 seed data)
- Query users table by email
- Verify password_hash using bcrypt.compare()
- Return 401 if email not found or password incorrect

**Token Storage:**
- Access tokens: Stateless JWT (no server-side storage)
- Refresh tokens: Stored in Redis with key pattern `refresh_token:{userId}:{tokenId}`
- Token rotation: Generate new refresh token on each refresh, invalidate old one

[Source: architecture/tech-stack.md#L17, architecture/backend-architecture.md#L296-331]

## Authentication Middleware Implementation

**Request Flow:**
1. Extract token from Authorization header: `Bearer <token>`
2. Verify token using configured AuthProvider
3. Attach user context to `req.user = { id, email, role }`
4. Call `next()` to proceed to route handler

**Error Handling:**
- No token provided: 401 Unauthorized with message "No authentication token provided"
- Token expired: 401 Unauthorized with message "Token has expired"
- Invalid token: 401 Unauthorized with message "Invalid token"
- Other errors: Pass to Express error handler middleware

**Express Type Extension:**
```typescript
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
      };
    }
  }
}
```

[Source: architecture/backend-architecture.md#L334-391]

## Authorization Middleware (Role-Based Access Control)

**authorize() Middleware Factory:**
```typescript
export const authorize = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError(
        `Role ${req.user.role} is not authorized for this resource`,
        403
      ));
    }
    next();
  };
};
```

**Usage Example:**
```typescript
router.post('/workflows',
  authenticate,
  authorize(['Engineer', 'Admin']),
  workflowController.create
);
```

[Source: architecture/backend-architecture.md#L393-410]

## Auth Provider Factory Pattern

**Factory Function:**
```typescript
export const getAuthProvider = (): AuthProvider => {
  const provider = process.env.AUTH_PROVIDER || 'local';

  switch (provider) {
    case 'sso':
      return new SSOAuthProvider();
    case 'mock-company':
      return new MockCompanyAuthProvider();
    default:
      return new LocalAuthProvider();
  }
};
```

**Environment Configuration:**
- AUTH_PROVIDER: 'local' | 'sso' | 'mock-company' (default: 'local')
- JWT_SECRET: Secret key for signing tokens (required)
- JWT_EXPIRY: Token expiration time (default: '15m')

[Source: architecture/backend-architecture.md#L419-429]

## Data Models

**User Model (from Prisma schema):**
- id: UUID (primary key)
- email: VARCHAR(255) UNIQUE
- name: VARCHAR(255)
- password_hash: VARCHAR(255)
- role: user_role enum (Engineer, OrderManagement, Technician, Admin)
- is_active: BOOLEAN
- created_at: TIMESTAMPTZ
- last_login_at: TIMESTAMPTZ
- updated_at: TIMESTAMPTZ

Query user by email for authentication:
```typescript
const user = await prisma.user.findUnique({
  where: { email, is_active: true }
});
```

[Source: architecture/database-schema.md#L32-42, architecture/data-models.md#L3-23]

## Redis Session Storage

**Refresh Token Storage Pattern:**
- Key format: `refresh_token:{userId}:{tokenId}`
- Value: JSON stringified token metadata `{ userId, email, createdAt }`
- Expiry: 7 days (604800 seconds)
- Token ID: Generated using uuid v4

**Operations:**
- Store: `redis.setex(key, 604800, JSON.stringify(metadata))`
- Retrieve: `redis.get(key)` then JSON.parse
- Delete (logout): `redis.del(key)`

[Source: architecture/tech-stack.md#L15]

## File Locations

Based on unified project structure:
- Auth provider interface: `apps/api/src/middleware/auth/AuthProvider.ts`
- Local provider: `apps/api/src/middleware/auth/LocalAuthProvider.ts`
- Mock provider: `apps/api/src/middleware/auth/MockCompanyAuthProvider.ts`
- Auth middleware: `apps/api/src/middleware/auth.middleware.ts`
- Auth controller: `apps/api/src/controllers/auth.controller.ts`
- Auth routes: `apps/api/src/routes/auth.routes.ts`
- Zod schemas: `apps/api/src/schemas/auth.schema.ts`
- Shared types: `packages/shared/src/types/auth.ts`
- Documentation: `docs/authentication-integration.md`

[Source: architecture/unified-project-structure.md#L26-38]

## API Endpoints Specification

**POST /api/v1/auth/login**
- Request: `{ email: string, password: string }`
- Response: `{ token: string, refreshToken: string, user: { id, email, name, role } }`
- Status Codes: 200 (success), 401 (invalid credentials), 400 (validation error)

**POST /api/v1/auth/refresh**
- Request: `{ refreshToken: string }`
- Response: `{ token: string, refreshToken: string }`
- Status Codes: 200 (success), 401 (invalid/expired token)

**POST /api/v1/auth/logout**
- Request: `{ refreshToken: string }`
- Response: `{ success: true }`
- Status Codes: 200 (success)

**GET /api/v1/auth/me**
- Headers: `Authorization: Bearer <token>`
- Response: `{ id, email, name, role, lastLoginAt }`
- Status Codes: 200 (success), 401 (unauthorized)

[Source: architecture/backend-architecture.md#authentication-and-authorization]

## Critical Coding Standards

- **Type Sharing:** Define auth types in `packages/shared/src/types/auth.ts` for frontend/backend sharing
- **Environment Variables:** Access only through config objects, never process.env directly in business logic
- **Error Handling:** All auth routes must use standard error handler middleware
- **Validation:** Use Zod schemas for all auth endpoint input validation
- **Password Security:** NEVER log or expose password_hash in API responses

[Source: architecture/coding-standards.md#L1-13]

## SSO Integration Points Documentation

The `docs/authentication-integration.md` guide must document:
1. **AuthProvider Interface Contract**: Methods, parameters, return types, error handling
2. **SAML Integration Example**: How to implement SamlAuthProvider with passport-saml
3. **OAuth2 Integration Example**: How to implement OAuth2AuthProvider with passport-oauth2
4. **Custom Company Auth**: Template for integrating proprietary auth systems
5. **Migration Checklist**: Steps to switch from local auth to SSO in production
6. **Environment Variables**: Required configuration for each provider type
7. **User Provisioning**: How to sync external users with local users table

[Source: Epic 1.3 AC #3]

## Testing

**Test Organization:**
```
apps/api/tests/
├── unit/
│   ├── middleware/
│   │   ├── LocalAuthProvider.test.ts
│   │   ├── auth.middleware.test.ts
│   │   └── authProviderFactory.test.ts
│   └── controllers/
│       └── auth.controller.test.ts
├── integration/
│   └── auth/
│       ├── login.test.ts
│       ├── refresh.test.ts
│       ├── logout.test.ts
│       └── protected-routes.test.ts
└── fixtures/
    └── test-users.ts
```

[Source: architecture/testing-strategy.md#L25-35]

**Test Requirements:**
- Backend Unit Tests (30% of pyramid): Test individual provider methods, middleware logic
- Integration Tests (30% of pyramid): Test full auth flow against test Docker containers
- Use Jest 29.7+ as test runner
- Test against test PostgreSQL and Redis instances in Docker
- Mock external providers for SSO tests (use MockCompanyAuthProvider)

[Source: architecture/testing-strategy.md#L3-10, architecture/tech-stack.md#L19]

## Environment Variables

Required in `.env` and `.env.example`:
```bash
# Authentication
AUTH_PROVIDER=local  # local | sso | mock-company
JWT_SECRET=your-secret-key-here  # Use strong random string in production
JWT_EXPIRY=15m  # Token expiration time
REFRESH_TOKEN_EXPIRY=7d  # Refresh token expiration
```

[Source: architecture/backend-architecture.md#L419-429]

## Audit Trail Implementation

This story implements the mechanism to populate `created_by` and `updated_by` fields set up in Story 1.2:

**Audit Middleware:**
Create `apps/api/src/middleware/audit.middleware.ts` that:
1. Runs after authentication middleware (requires req.user)
2. Attaches `req.userId` to be used in Prisma queries
3. Controllers pass `createdBy: req.userId` to create operations

**Note:** Full audit trail for updates (updated_by) will be enhanced in future stories. This story focuses on capturing created_by for new records.

[Source: Story 1.2 Dev Notes#L200-204]
