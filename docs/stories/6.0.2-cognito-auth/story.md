# Story 6.0.2: AWS Cognito Authentication

## Status: Ready for Review

## Story

**As a** system administrator,
**I want** authentication handled by AWS Cognito instead of local bcrypt/Redis-based authentication,
**so that** the application can deploy to Lambda without native binary dependencies and integrate with company SSO.

## Acceptance Criteria

1. `CognitoAuthProvider` fully implements the `AuthProvider` interface
2. `USER_PASSWORD_AUTH` flow authenticates users via Cognito
3. `REFRESH_TOKEN_AUTH` flow refreshes tokens via Cognito
4. JWT verification uses Cognito JWKS with caching
5. First-time Cognito users are synced to local database
6. User roles are read from Cognito `custom:role` attribute and stored locally (application does not enforce role-based access)
7. Authentication integration tests temporarily disabled (`.skip` with TODO comments); application boots with Cognito provider
8. Environment variables are documented for both dev and production Cognito pools
9. Works with both development and production Cognito pools via configuration
10. `passwordHash` field removed from User model (Cognito handles all password management)

## Tasks / Subtasks

- [x] **Task 1: Add AWS SDK Dependencies** (AC: 1)
  - [x] Add `@aws-sdk/client-cognito-identity-provider` to apps/api/package.json
  - [x] Add `jwks-rsa` for JWKS verification
  - [x] Run pnpm install and verify no native binary dependencies introduced

- [x] **Task 2: Update Shared Types** (AC: 1, 5)
  - [x] Add Cognito-specific fields to `packages/shared/src/types/auth.ts` if needed
  - [x] Add `cognitoSub` field to `packages/shared/src/types/user.ts` User interface
  - [x] Remove `passwordHash` references from any shared types (if present)

- [x] **Task 2.5: Add Prisma Schema Migration** (AC: 5, 10)
  - [x] Add `cognitoSub String? @unique` field to User model in `apps/api/src/prisma/schema.prisma`
  - [x] Remove `passwordHash` field from User model (no longer needed with Cognito)
  - [x] Run `npx prisma migrate dev --name cognito-auth-migration`
  - [x] Verify migration applies cleanly to existing database

- [x] **Task 3: Create CognitoAuthProvider** (AC: 1, 2, 3, 4)
  - [x] Create `apps/api/src/middleware/auth/CognitoAuthProvider.ts`
  - [x] Implement `authenticate()` using `InitiateAuthCommand` with `USER_PASSWORD_AUTH` flow
  - [x] Implement `verify()` using Cognito JWKS with caching (jwks-rsa)
  - [x] Implement `refresh()` using `InitiateAuthCommand` with `REFRESH_TOKEN_AUTH` flow
  - [x] Handle Cognito-specific errors (NotAuthorizedException, UserNotFoundException, etc.)

- [x] **Task 4: Implement User Sync Logic** (AC: 5, 6)
  - [x] Create `syncUserFromCognito()` helper function
  - [x] On first login, create local user record with:
    - `cognitoSub` linked to Cognito identity
    - `role` read from Cognito ID token `custom:role` attribute (default to 'Admin' if not set)
    - `lastLoginAt` timestamp
  - [x] On subsequent logins, update `lastLoginAt` timestamp and sync role from Cognito

- [x] **Task 5: Update Auth Provider Factory** (AC: 1, 9)
  - [x] Add 'cognito' case to `apps/api/src/middleware/auth/authProviderFactory.ts`
  - [x] Instantiate `CognitoAuthProvider` when `AUTH_PROVIDER=cognito`
  - [x] Maintain backwards compatibility with 'local' and 'mock-company' providers

- [x] **Task 6: Add Configuration Support** (AC: 8, 9)
  - [x] Add Cognito environment variables to `apps/api/src/utils/config.ts`:
    - `COGNITO_USER_POOL_ID`
    - `COGNITO_CLIENT_ID`
    - `COGNITO_REGION`
  - [x] Update all `.env.example` files with Cognito configuration:
    - `.env.example` (root)
    - `apps/api/.env.example`
    - `apps/web/.env.example` (if web needs Cognito config)
  - [x] Document dual-pool strategy (dev vs production)

- [x] **Task 7: Write Unit Tests** (AC: 1, 2, 3, 4, 5, 7)
  - [x] Create `apps/api/tests/unit/middleware/auth/CognitoAuthProvider.test.ts`
  - [x] Mock AWS SDK client for isolated testing
  - [x] Test successful authentication flow
  - [x] Test token refresh flow
  - [x] Test JWT verification with mocked JWKS
  - [x] Test error handling (invalid credentials, expired tokens)
  - [x] Test user sync logic (new user creation, existing user update)

- [x] **Task 8: Update Integration Tests** (AC: 7)
  - [x] Skip all authentication-related integration tests (temporarily disabled)
  - [x] Add `.skip` to any integration tests that depend on authentication
  - [x] Verify application boots correctly with `AUTH_PROVIDER=cognito` configuration
  - [x] Add TODO comments noting auth tests are disabled pending Cognito stabilization

---

## Dev Notes

### Previous Story Context
Story 6.0.1 (WebSocket Abstraction Layer) creates the `WebSocketBroadcaster` interface pattern. This story follows the same pattern of creating an abstraction (`CognitoAuthProvider`) that implements an existing interface (`AuthProvider`).

### Existing AuthProvider Interface
[Source: `apps/api/src/middleware/auth/AuthProvider.ts`]

```typescript
export interface AuthProvider {
  authenticate(credentials: any): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string
  }>;
  verify(token: string): Promise<JWTPayload>;
  refresh(refreshToken: string): Promise<{ token: string; refreshToken: string }>;
}
```

The `CognitoAuthProvider` MUST implement this exact interface for drop-in compatibility.

### Current LocalAuthProvider Implementation Reference
[Source: `apps/api/src/middleware/auth/LocalAuthProvider.ts`]

The LocalAuthProvider (202 lines) uses:
- `bcrypt` for password verification (to be eliminated)
- `redis` for refresh token storage (to be eliminated)
- `jsonwebtoken` for JWT signing (Cognito handles this)

Key differences with Cognito:
- Cognito handles password verification and token signing
- Cognito handles refresh token storage and rotation
- We verify Cognito tokens instead of signing our own

### Auth Provider Factory Pattern
[Source: `apps/api/src/middleware/auth/authProviderFactory.ts`]

Singleton pattern - add new case:
```typescript
case 'cognito':
  logger.info('Using CognitoAuthProvider for authentication');
  authProviderInstance = new CognitoAuthProvider();
  return authProviderInstance;
```

### Shared Auth Types
[Source: `packages/shared/src/types/auth.ts`]

```typescript
interface JWTPayload {
  userId: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  lastLoginAt?: Date | null;
}
```

### AWS SDK Usage Pattern
[Source: Epic 6.0 Proposal - Section 4]

```typescript
import {
  CognitoIdentityProviderClient,
  InitiateAuthCommand,
  GetUserCommand
} from '@aws-sdk/client-cognito-identity-provider';

// USER_PASSWORD_AUTH flow
const command = new InitiateAuthCommand({
  AuthFlow: 'USER_PASSWORD_AUTH',
  ClientId: this.clientId,
  AuthParameters: {
    USERNAME: credentials.email,
    PASSWORD: credentials.password,
  },
});

// REFRESH_TOKEN_AUTH flow
const refreshCommand = new InitiateAuthCommand({
  AuthFlow: 'REFRESH_TOKEN_AUTH',
  ClientId: this.clientId,
  AuthParameters: {
    REFRESH_TOKEN: refreshToken,
  },
});
```

### JWKS Verification Pattern
Use `jwks-rsa` library for Cognito token verification:

```typescript
import jwksClient from 'jwks-rsa';
import jwt from 'jsonwebtoken';

const client = jwksClient({
  jwksUri: `https://cognito-idp.${region}.amazonaws.com/${userPoolId}/.well-known/jwks.json`,
  cache: true,
  cacheMaxAge: 600000, // 10 minutes
});
```

### User Sync Logic
[Source: Epic 6.0 Proposal - Section 5.5]

```typescript
async function syncUserFromCognito(cognitoUser: CognitoUser): Promise<User> {
  const existingUser = await prisma.user.findUnique({
    where: { email: cognitoUser.email },
  });

  // Read role from Cognito custom:role attribute, default to Admin if not set
  const role = cognitoUser['custom:role'] || 'Admin';

  if (existingUser) {
    return prisma.user.update({
      where: { id: existingUser.id },
      data: {
        lastLoginAt: new Date(),
        role: role, // Sync role from Cognito on each login
      },
    });
  }

  // Create new user with role from Cognito
  return prisma.user.create({
    data: {
      id: crypto.randomUUID(),
      email: cognitoUser.email,
      name: cognitoUser.name || cognitoUser.email.split('@')[0],
      role: role,
      isActive: true,
      cognitoSub: cognitoUser.sub,
      lastLoginAt: new Date(),
    },
  });
}

// Note: Application does not enforce role-based access control.
// Roles are stored for informational purposes only.
```

### Environment Variables Required
```bash
# Cognito Configuration
AUTH_PROVIDER=cognito
COGNITO_USER_POOL_ID=us-east-1_XXXXXXXXX
COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxx
COGNITO_REGION=us-east-1
```

### Cognito JWT Token Structure
[Source: Epic 6.0 Proposal - Appendix 13.1]

Access Token claims:
- `sub` - Cognito user ID
- `client_id` - App client ID
- `token_use` - "access"
- `exp` - Expiration timestamp

ID Token claims:
- `sub` - Cognito user ID
- `email` - User email
- `name` - User display name

> **Note:** The `custom:role` attribute is read from the ID token and stored in the local database. However, the application does not enforce role-based access control - roles are stored for informational/audit purposes only.

### File Locations
Based on project structure [Source: `docs/architecture/source-tree.md`]:

| File | Purpose |
|------|---------|
| `apps/api/src/middleware/auth/CognitoAuthProvider.ts` | New Cognito provider implementation |
| `apps/api/src/middleware/auth/authProviderFactory.ts` | Add cognito case |
| `apps/api/src/utils/config.ts` | Add Cognito env vars |
| `apps/api/src/prisma/schema.prisma` | Add cognitoSub field to User model |
| `packages/shared/src/types/user.ts` | Add cognitoSub to User type |
| `.env.example` | Add Cognito config template |
| `apps/api/.env.example` | Add Cognito config template |
| `apps/api/tests/unit/middleware/auth/CognitoAuthProvider.test.ts` | Unit tests |

### Error Handling
Map Cognito exceptions to existing error types:

| Cognito Exception | Application Error |
|-------------------|-------------------|
| `NotAuthorizedException` | `UnauthorizedError('Invalid email or password')` |
| `UserNotFoundException` | `UnauthorizedError('Invalid email or password')` |
| `UserNotConfirmedException` | `UnauthorizedError('User account not confirmed')` |
| `PasswordResetRequiredException` | `UnauthorizedError('Password reset required')` |
| `InvalidParameterException` | `ValidationError` |

---

## Testing

### Test File Location
`apps/api/tests/unit/middleware/auth/CognitoAuthProvider.test.ts`

### Testing Standards
[Source: `docs/architecture/testing-strategy.md`]

- Use Jest for backend unit tests
- Mock AWS SDK client using `jest.mock()`
- Create fixtures for Cognito responses in `tests/fixtures/`
- **All authentication-related integration tests temporarily disabled** - add `.skip` and TODO comments
- Unit tests for CognitoAuthProvider use mocked AWS SDK (no real Cognito calls)

### Required Test Cases

1. **Authentication Tests**
   - Successful login returns tokens and user
   - Invalid password throws UnauthorizedError
   - Non-existent user throws UnauthorizedError
   - User sync creates new local user on first login
   - User sync updates lastLoginAt on subsequent login

2. **Token Verification Tests**
   - Valid token returns decoded payload
   - Expired token throws UnauthorizedError
   - Invalid signature throws UnauthorizedError
   - JWKS cache is used for subsequent verifications

3. **Token Refresh Tests**
   - Valid refresh token returns new token pair
   - Invalid refresh token throws UnauthorizedError
   - Expired refresh token throws UnauthorizedError

### Mock Setup Example
```typescript
jest.mock('@aws-sdk/client-cognito-identity-provider', () => ({
  CognitoIdentityProviderClient: jest.fn().mockImplementation(() => ({
    send: jest.fn(),
  })),
  InitiateAuthCommand: jest.fn(),
}));
```

---

## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-12-03 | 0.1 | Initial story draft | Bob (SM Agent) |
| 2025-12-03 | 0.2 | PO validation: Added Prisma migration task, simplified to Admin-only roles, fixed test paths, disabled auth integration tests, clarified .env.example paths | Sarah (PO Agent) |
| 2025-12-03 | 0.3 | PO validation v2: Updated AC #6 to read roles from Cognito (not enforce RBAC), added AC #10 for passwordHash removal, updated user sync logic to include role mapping | Sarah (PO Agent) |

---

## Dev Agent Record

### Agent Model Used
Claude Opus 4.5 (claude-opus-4-5-20251101)

### Debug Log References
- All 23 CognitoAuthProvider unit tests pass
- Auth integration tests skipped (24 tests marked as .skip with TODO comments)
- 444 unit tests pass, 14 skipped, 1 pre-existing failure (workflow.service.test.ts)

### Completion Notes List
- AWS SDK dependencies (`@aws-sdk/client-cognito-identity-provider`, `jwks-rsa`) added with no native binary dependencies
- CognitoAuthProvider implements full AuthProvider interface with USER_PASSWORD_AUTH and REFRESH_TOKEN_AUTH flows
- JWKS verification with caching via jwks-rsa library (10 minute cache)
- User sync logic: creates new users on first Cognito login, updates lastLoginAt and role on subsequent logins
- Role mapping from Cognito `custom:role` attribute with default to 'Admin'
- LocalAuthProvider deprecated - throws error if used (passwordHash removed from schema)
- MockCompanyAuthProvider updated to use cognitoSub instead of passwordHash
- All passwordHash references removed from codebase
- Integration helpers updated to use cognitoSub for test users

### File List
**New Files:**
- `apps/api/src/middleware/auth/CognitoAuthProvider.ts` - Main Cognito auth provider
- `apps/api/tests/unit/middleware/auth/CognitoAuthProvider.test.ts` - Unit tests (23 tests)
- `apps/api/src/prisma/migrations/20251203000000_cognito_auth_migration/migration.sql` - DB migration

**Modified Files:**
- `apps/api/package.json` - Added AWS SDK and jwks-rsa dependencies
- `apps/api/src/prisma/schema.prisma` - Added cognitoSub, removed passwordHash from User model
- `apps/api/src/middleware/auth/authProviderFactory.ts` - Added cognito case
- `apps/api/src/middleware/auth/LocalAuthProvider.ts` - Deprecated, throws error
- `apps/api/src/middleware/auth/MockCompanyAuthProvider.ts` - Updated to use cognitoSub
- `apps/api/src/controllers/auth.controller.ts` - Removed LocalAuthProvider dependency, updated logout
- `apps/api/src/utils/config.ts` - Added Cognito env vars
- `packages/shared/src/types/user.ts` - Added cognitoSub field to User interface
- `.env.example` - Added Cognito configuration
- `apps/api/.env.example` - Added Cognito configuration
- `apps/api/tests/integration/helpers.ts` - Updated createTestUser to use cognitoSub
- `apps/api/tests/unit/database/models.test.ts` - Updated User model tests for cognitoSub
- `apps/api/tests/unit/middleware/LocalAuthProvider.test.ts` - Skipped (deprecated)
- `apps/api/tests/integration/auth/login.test.ts` - Skipped with TODO
- `apps/api/tests/integration/auth/logout.test.ts` - Skipped with TODO
- `apps/api/tests/integration/auth/refresh.test.ts` - Skipped with TODO

---

## QA Results

### Review Date: 2025-12-03

### Reviewed By: Quinn (Test Architect)

### Acceptance Criteria Verification

| AC# | Description | Status | Evidence |
|-----|-------------|--------|----------|
| 1 | CognitoAuthProvider implements AuthProvider interface | PASS | `CognitoAuthProvider.ts` implements authenticate, verify, refresh methods |
| 2 | USER_PASSWORD_AUTH flow | PASS | InitiateAuthCommand with USER_PASSWORD_AUTH flow, 5 unit tests |
| 3 | REFRESH_TOKEN_AUTH flow | PASS | Token refresh via Cognito, 5 unit tests |
| 4 | JWKS verification with caching | PASS | jwks-rsa with 10-minute cache, rate limiting enabled |
| 5 | First-time Cognito user sync | PASS | syncUserFromCognito creates/links users, 3 unit tests |
| 6 | Role read from custom:role attribute | PASS | mapCognitoRole with Admin default, 2 unit tests |
| 7 | Integration tests disabled with TODO | PASS | 24 tests marked .skip with clear TODO comments |
| 8 | Environment variables documented | PASS | Both .env.example files updated with Cognito config |
| 9 | Dev/prod Cognito pool support | PASS | Configuration supports separate pools via env vars |
| 10 | passwordHash field removed | PASS | Migration removes column, LocalAuthProvider deprecated |

### Test Coverage Analysis

- **Unit Tests**: 23 tests for CognitoAuthProvider covering:
  - Authentication success/failure scenarios (8 tests)
  - Token verification with JWKS (5 tests)
  - Token refresh flows (5 tests)
  - User sync logic (5 tests)
- **Integration Tests**: Appropriately disabled (24 tests) with TODO comments referencing Story 6.0.2
- **Mocking Strategy**: AWS SDK and jwks-rsa properly mocked for isolated testing

### Security Assessment

- JWKS verification prevents token forgery
- Cognito exceptions mapped to generic error messages (no information leakage)
- Token type validation (access vs id token)
- User active status check on token verification

### Implementation Quality

- Clean implementation of AuthProvider interface
- Proper separation of concerns (auth, user sync, error handling)
- Comprehensive error mapping for Cognito-specific exceptions
- Graceful migration path for existing users (email-based linking)

### Observations

1. **LocalAuthProvider**: Properly deprecated with warning logs and errors on use
2. **Migration**: Clean removal of passwordHash, addition of cognitoSub with unique constraint
3. **Configuration**: Follows existing patterns in config.ts

### Gate Status

Gate: PASS -> docs/qa/gates/6.0.2-cognito-auth.yml
