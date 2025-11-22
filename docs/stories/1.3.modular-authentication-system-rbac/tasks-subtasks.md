# Tasks / Subtasks

- [x] Define pluggable authentication provider interface (AC: 1)
  - [x] Create `apps/api/src/middleware/auth/AuthProvider.ts` interface
  - [x] Define `authenticate(credentials)` method returning `{ user, token }`
  - [x] Define `verify(token)` method returning JWT payload
  - [x] Define `refresh(refreshToken)` method returning new token pair
  - [x] Add TypeScript types for AuthProvider in `packages/shared/src/types/auth.ts`

- [x] Implement Local JWT authentication provider (AC: 2)
  - [x] Create `apps/api/src/middleware/auth/LocalAuthProvider.ts` implementing AuthProvider
  - [x] Implement `authenticate()` with bcrypt password verification from users table
  - [x] Implement `verify()` with JWT signature and expiry validation
  - [x] Implement `refresh()` with Redis refresh token storage and rotation
  - [x] Generate JWT tokens with payload: `{ userId, email, role }` (15min expiry)
  - [x] Store refresh tokens in Redis with 7-day expiry

- [x] Create auth provider factory and environment configuration (AC: 7)
  - [x] Create `apps/api/src/middleware/auth/authProviderFactory.ts`
  - [x] Implement factory function `getAuthProvider()` reading `AUTH_PROVIDER` env variable
  - [x] Support providers: 'local' (default), 'sso', 'mock-company'
  - [x] Add AUTH_PROVIDER, JWT_SECRET, JWT_EXPIRY to `.env.example`

- [x] Implement authentication middleware for Express (AC: 8)
  - [x] Create `apps/api/src/middleware/auth.middleware.ts`
  - [x] Implement `authenticate` middleware extracting Bearer token from Authorization header
  - [x] Call `authProvider.verify(token)` and attach `req.user = { id, email, role }`
  - [x] Handle JWT errors: TokenExpiredError (401), JsonWebTokenError (401)
  - [x] Extend Express Request type globally with `user?: { id, email, role }`

- [x] Implement authorization middleware for role-based access (AC: 4)
  - [x] Create `authorize(roles: string[])` middleware factory in `auth.middleware.ts`
  - [x] Check `req.user.role` against allowed roles array
  - [x] Return 403 Forbidden if role not authorized
  - [x] Return 401 Unauthorized if no user context exists

- [x] Create authentication controller and routes (AC: 2, 5)
  - [x] Create `apps/api/src/controllers/auth.controller.ts`
  - [x] Implement POST `/api/v1/auth/login` endpoint (email, password)
  - [x] Implement POST `/api/v1/auth/refresh` endpoint (refreshToken)
  - [x] Implement POST `/api/v1/auth/logout` endpoint (clear Redis refresh token)
  - [x] Implement GET `/api/v1/auth/me` endpoint (returns current user info)
  - [x] Add input validation using Zod schemas in `apps/api/src/schemas/auth.schema.ts`

- [x] Create mock company auth provider for testing (AC: 6)
  - [x] Create `apps/api/src/middleware/auth/MockCompanyAuthProvider.ts` implementing AuthProvider
  - [x] Simulate external auth API with hardcoded success/failure logic
  - [x] Return same token structure as LocalAuthProvider for consistency
  - [x] Document integration points for real SSO in provider comments

- [x] Document SSO integration points and migration guide (AC: 3)
  - [x] Create `docs/authentication-integration.md` guide
  - [x] Document AuthProvider interface contract
  - [x] Provide examples for SAML, OAuth2, and custom company auth implementations
  - [x] Document environment variable configuration for provider switching
  - [x] Include migration checklist from local auth to SSO

- [x] Write unit tests for authentication system
  - [x] Test LocalAuthProvider: authenticate with valid/invalid credentials
  - [x] Test LocalAuthProvider: verify with valid/expired/malformed tokens
  - [x] Test LocalAuthProvider: refresh token rotation and Redis storage
  - [x] Test auth middleware: token extraction and user context attachment
  - [x] Test authorize middleware: role-based access control logic
  - [x] Test authProviderFactory: provider selection based on env variable

- [x] Write integration tests for auth endpoints
  - [x] Test POST /auth/login: successful login returns token and user
  - [x] Test POST /auth/login: invalid credentials returns 401
  - [x] Test POST /auth/refresh: valid refresh token returns new token pair
  - [x] Test POST /auth/refresh: invalid/expired refresh token returns 401
  - [x] Test POST /auth/logout: clears refresh token from Redis
  - [x] Test GET /auth/me: returns current user when authenticated
  - [x] Test protected endpoint: requires valid JWT token
