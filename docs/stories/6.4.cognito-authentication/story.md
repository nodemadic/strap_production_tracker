# Story 6.4: AWS Cognito Authentication Migration

**As a** system administrator,
**I want** to migrate authentication to AWS Cognito using our company's existing auth protocol,
**so that** the Strap Production Tracker integrates seamlessly with company SSO and benefits from managed authentication services.

## Story Context

**Existing System Integration:**
- Integrates with: `AuthProvider` interface in `apps/api/src/middleware/auth/`
- Technology: TypeScript, Express middleware, JWT tokens
- Follows pattern: Factory pattern via `authProviderFactory.ts`
- Touch points: Auth middleware, login/logout flows, token refresh

**Reference Implementation:**
The company's existing Python/Flask application uses AWS Cognito with the following configuration:
- Cognito User Pool: `us-east-1_8HPD2lyJL`
- Client ID: `40j43ehvnoooidb35f6u3o5a9f`
- Region: `us-east-1`

## Why AWS Cognito?

| Aspect | Current (LocalAuthProvider) | AWS Cognito |
|--------|----------------------------|-------------|
| Password Management | Custom bcrypt + database | Managed by AWS |
| Token Refresh | Custom Redis implementation | Managed by Cognito |
| Security Features | Basic | MFA, breached password detection, adaptive auth |
| Scaling | Redis dependency | Fully managed, serverless |
| Company Integration | Standalone | Same user pool as other company apps |
| Maintenance | Custom code | Zero maintenance |

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           CURRENT FLOW                                   │
│                                                                          │
│  Client ──► Auth Controller ──► LocalAuthProvider ──► PostgreSQL        │
│                                       │                                  │
│                                       ▼                                  │
│                                    Redis (refresh tokens)               │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘

                                    ▼

┌─────────────────────────────────────────────────────────────────────────┐
│                           NEW FLOW                                       │
│                                                                          │
│  Client ──► Auth Controller ──► CognitoAuthProvider ──► AWS Cognito     │
│                                       │                                  │
│                                       ▼                                  │
│                              User Pool (us-east-1_8HPD2lyJL)            │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

## Acceptance Criteria

### Functional Requirements

1. **New CognitoAuthProvider implements AuthProvider interface**
   - [ ] `authenticate(credentials)` calls Cognito `initiateAuth` with USER_PASSWORD_AUTH flow
   - [ ] `verify(token)` validates Cognito JWT tokens
   - [ ] `refresh(refreshToken)` calls Cognito `initiateAuth` with REFRESH_TOKEN_AUTH flow

2. **Factory pattern integration**
   - [ ] `authProviderFactory.ts` supports `'cognito'` as AUTH_PROVIDER value
   - [ ] Environment variables configure Cognito pool/client (not hardcoded)
   - [ ] Fallback to LocalAuthProvider for development if Cognito unavailable

3. **Token handling**
   - [ ] Access tokens stored in client (same as current flow)
   - [ ] ID tokens parsed for user claims (email, role, etc.)
   - [ ] Refresh tokens handled via Cognito (no Redis dependency)
   - [ ] Token expiry checked client-side and auto-refreshed

4. **User synchronization**
   - [ ] First login creates local user record if not exists
   - [ ] User role synced from Cognito custom attributes or local database
   - [ ] `lastLoginAt` updated on successful authentication

### Integration Requirements

5. **Existing functionality unaffected**
   - [ ] LocalAuthProvider remains functional for development/testing
   - [ ] Auth middleware works with both providers via interface
   - [ ] All protected routes function identically
   - [ ] WebSocket authentication continues working

6. **Configuration**
   - [ ] `COGNITO_USER_POOL_ID` environment variable
   - [ ] `COGNITO_CLIENT_ID` environment variable
   - [ ] `COGNITO_REGION` environment variable (default: us-east-1)
   - [ ] `AUTH_PROVIDER=cognito` switches to Cognito provider

### Quality Requirements

7. **Testing**
   - [ ] Unit tests for CognitoAuthProvider with mocked AWS SDK
   - [ ] Integration tests with real Cognito (test user pool or sandbox)
   - [ ] E2E test for login → protected route → logout flow

8. **Documentation**
   - [ ] README updated with Cognito setup instructions
   - [ ] Environment variable documentation updated
   - [ ] Migration guide for existing users (if any)

## Technical Implementation

### New Files

```
apps/api/src/middleware/auth/
├── CognitoAuthProvider.ts    # New Cognito implementation
└── (existing files unchanged)
```

### Dependencies

```json
{
  "@aws-sdk/client-cognito-identity-provider": "^3.x"
}
```

### CognitoAuthProvider Interface Implementation

```typescript
// apps/api/src/middleware/auth/CognitoAuthProvider.ts
import { CognitoIdentityProviderClient, InitiateAuthCommand } from '@aws-sdk/client-cognito-identity-provider';
import { AuthProvider } from './AuthProvider';

export class CognitoAuthProvider implements AuthProvider {
  private client: CognitoIdentityProviderClient;
  private userPoolId: string;
  private clientId: string;

  constructor() {
    this.client = new CognitoIdentityProviderClient({
      region: process.env.COGNITO_REGION || 'us-east-1'
    });
    this.userPoolId = process.env.COGNITO_USER_POOL_ID!;
    this.clientId = process.env.COGNITO_CLIENT_ID!;
  }

  async authenticate(credentials: { email: string; password: string }) {
    const command = new InitiateAuthCommand({
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: this.clientId,
      AuthParameters: {
        USERNAME: credentials.email,
        PASSWORD: credentials.password,
      },
    });

    const response = await this.client.send(command);
    // Parse tokens, sync user, return AuthenticatedUser
  }

  async verify(token: string) {
    // Verify JWT signature against Cognito JWKS
    // Return JWTPayload
  }

  async refresh(refreshToken: string) {
    const command = new InitiateAuthCommand({
      AuthFlow: 'REFRESH_TOKEN_AUTH',
      ClientId: this.clientId,
      AuthParameters: {
        REFRESH_TOKEN: refreshToken,
      },
    });
    // Return new token pair
  }
}
```

### Factory Update

```typescript
// authProviderFactory.ts addition
case 'cognito':
  logger.info('Using CognitoAuthProvider for authentication');
  authProviderInstance = new CognitoAuthProvider();
  return authProviderInstance;
```

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `AUTH_PROVIDER` | Yes | `local` | Set to `cognito` to enable |
| `COGNITO_USER_POOL_ID` | When cognito | - | AWS Cognito User Pool ID |
| `COGNITO_CLIENT_ID` | When cognito | - | AWS Cognito App Client ID |
| `COGNITO_REGION` | No | `us-east-1` | AWS Region for Cognito |

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Cognito service outage | Very Low | High | LocalAuthProvider fallback available |
| Token format incompatibility | Low | Medium | Thorough testing with real tokens |
| User pool permission issues | Medium | Medium | Document required IAM permissions |
| Cold start latency | Low | Low | Connection reuse, minimal SDK import |

## Rollback Plan

1. Set `AUTH_PROVIDER=local` in environment
2. No database changes required (additive only)
3. LocalAuthProvider remains fully functional

## Dependencies

- AWS account access with Cognito permissions
- Cognito User Pool already exists (company shared pool)
- AWS SDK v3 package installation

## Story Points

**Estimate: 5 points** (Medium complexity - new provider implementation with existing abstraction)

## Definition of Done

- [ ] CognitoAuthProvider fully implements AuthProvider interface
- [ ] All unit tests passing
- [ ] Integration tests with Cognito working
- [ ] Authentication flows verified end-to-end
- [ ] LocalAuthProvider still works (no regression)
- [ ] Documentation updated
- [ ] Code reviewed and merged
- [ ] Environment variables documented
