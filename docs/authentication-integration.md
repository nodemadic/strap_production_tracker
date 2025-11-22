# Authentication Integration Guide

This guide explains how to integrate external authentication providers (SSO, SAML, OAuth2, custom company systems) with the Strap Production Tracker authentication system.

## Table of Contents

1. [AuthProvider Interface Contract](#authprovider-interface-contract)
2. [SAML Integration Example](#saml-integration-example)
3. [OAuth2 Integration Example](#oauth2-integration-example)
4. [Custom Company Auth Integration](#custom-company-auth-integration)
5. [Environment Variable Configuration](#environment-variable-configuration)
6. [User Provisioning](#user-provisioning)
7. [Migration Checklist](#migration-checklist-from-local-to-sso)

---

## AuthProvider Interface Contract

All authentication providers must implement the `AuthProvider` interface:

```typescript
interface AuthProvider {
  authenticate(credentials: any): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string;
  }>;

  verify(token: string): Promise<JWTPayload>;

  refresh(refreshToken: string): Promise<{
    token: string;
    refreshToken: string;
  }>;
}
```

### Method Specifications

#### `authenticate(credentials)`

**Purpose:** Verify user credentials and issue JWT tokens.

**Parameters:**
- `credentials`: Object with authentication data (structure varies by provider)
  - Local: `{ email: string, password: string }`
  - SSO: `{ ssoToken: string }` or `{ authCode: string, redirectUri: string }`

**Returns:**
- `user`: User object with `{ id, email, name, role, lastLoginAt }`
- `token`: JWT access token (15min expiry)
- `refreshToken`: Refresh token for obtaining new access tokens (7 day expiry)

**Throws:**
- `UnauthorizedError`: If credentials are invalid

**Implementation Notes:**
- Must provision user in local database (see [User Provisioning](#user-provisioning))
- Must update `lastLoginAt` timestamp
- External user roles must be mapped to internal roles: `Engineer`, `OrderManagement`, `Technician`, `Admin`

#### `verify(token)`

**Purpose:** Validate and decode JWT access token.

**Parameters:**
- `token`: JWT access token string

**Returns:**
- `JWTPayload`: `{ userId, email, role, iat, exp }`

**Throws:**
- `UnauthorizedError` with message "Token has expired" if token expired
- `UnauthorizedError` with message "Invalid token" if token signature invalid

**Implementation Notes:**
- Use the same JWT secret across all providers
- Token format and structure must be consistent

#### `refresh(refreshToken)`

**Purpose:** Exchange refresh token for new access token.

**Parameters:**
- `refreshToken`: Refresh token string

**Returns:**
- `token`: New JWT access token
- `refreshToken`: New refresh token (token rotation)

**Throws:**
- `UnauthorizedError`: If refresh token is invalid or expired

**Implementation Notes:**
- Implement token rotation (invalidate old refresh token)
- Store refresh tokens in Redis with same key pattern: `refresh_token:{userId}:{tokenId}`

---

## SAML Integration Example

SAML (Security Assertion Markup Language) is commonly used for enterprise SSO.

### Installation

```bash
npm install passport-saml express-session
npm install --save-dev @types/passport-saml
```

### Implementation

```typescript
// apps/api/src/middleware/auth/SamlAuthProvider.ts

import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { Strategy as SamlStrategy } from 'passport-saml';
import { AuthProvider } from './AuthProvider';
import { JWTPayload, AuthenticatedUser } from '@shared/types';
import { UnauthorizedError } from '../../utils/errors';
import { redisClient } from '../../utils/redis';
import { config } from '../../utils/config';
import { prisma } from '../../utils/prisma';

interface SamlProfile {
  email: string;
  displayName: string;
  role?: string;
}

export class SamlAuthProvider implements AuthProvider {
  private readonly jwtSecret: string;
  private readonly jwtExpiry: string;
  private readonly refreshTokenExpiry: number = 7 * 24 * 60 * 60;
  private samlStrategy: SamlStrategy;

  constructor() {
    this.jwtSecret = config.jwtSecret;
    this.jwtExpiry = config.jwtExpiry;

    // Configure SAML strategy
    this.samlStrategy = new SamlStrategy(
      {
        entryPoint: process.env.SAML_ENTRY_POINT || '',
        issuer: process.env.SAML_ISSUER || '',
        callbackUrl: process.env.SAML_CALLBACK_URL || '',
        cert: process.env.SAML_CERT || '',
      },
      (profile: SamlProfile, done: any) => {
        done(null, profile);
      }
    );
  }

  async authenticate(credentials: { samlAssertion: string }): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string;
  }> {
    // Validate SAML assertion
    const profile = await this.validateSamlAssertion(credentials.samlAssertion);

    // Provision user in local database
    const user = await this.provisionUser(profile);

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Generate JWT tokens
    const token = this.generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const refreshToken = await this.generateRefreshToken(user.id, user.email);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        lastLoginAt: user.lastLoginAt,
      },
      token,
      refreshToken,
    };
  }

  async verify(token: string): Promise<JWTPayload> {
    try {
      return jwt.verify(token, this.jwtSecret) as JWTPayload;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError('Token has expired');
      }
      throw new UnauthorizedError('Invalid token');
    }
  }

  async refresh(refreshToken: string): Promise<{ token: string; refreshToken: string }> {
    // Same implementation as LocalAuthProvider
    // (See LocalAuthProvider.ts for reference)
  }

  private async validateSamlAssertion(assertion: string): Promise<SamlProfile> {
    // Implement SAML assertion validation using passport-saml
    // Return user profile from assertion
  }

  private async provisionUser(profile: SamlProfile): Promise<any> {
    // See User Provisioning section below
  }

  private generateAccessToken(payload: JWTPayload): string {
    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiry,
      algorithm: 'HS256',
    });
  }

  private async generateRefreshToken(userId: string, email: string): Promise<string> {
    const tokenId = uuidv4();
    const refreshToken = `${userId}:${tokenId}`;
    const redisKey = `refresh_token:${userId}:${tokenId}`;

    await redisClient.setEx(
      redisKey,
      this.refreshTokenExpiry,
      JSON.stringify({ userId, email, createdAt: new Date().toISOString() })
    );

    return refreshToken;
  }
}
```

### Environment Variables

```bash
# .env
AUTH_PROVIDER=saml
SAML_ENTRY_POINT=https://sso.company.com/saml/login
SAML_ISSUER=strap-production-tracker
SAML_CALLBACK_URL=https://app.company.com/api/v1/auth/saml/callback
SAML_CERT="-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----"
```

### Router Integration

```typescript
// apps/api/src/routes/auth.routes.ts

router.post('/saml/login', (req, res) => {
  // Redirect to SAML IdP
  res.redirect(samlAuthProvider.getLoginUrl());
});

router.post('/saml/callback', async (req, res, next) => {
  // Handle SAML assertion
  const { samlResponse } = req.body;
  const result = await authProvider.authenticate({ samlAssertion: samlResponse });
  res.json(result);
});
```

---

## OAuth2 Integration Example

OAuth2 is commonly used for social logins (Google, Microsoft, GitHub, etc.).

### Installation

```bash
npm install passport-oauth2 axios
npm install --save-dev @types/passport-oauth2
```

### Implementation

```typescript
// apps/api/src/middleware/auth/OAuth2AuthProvider.ts

import jwt from 'jsonwebtoken';
import axios from 'axios';
import { AuthProvider } from './AuthProvider';
// ... similar structure to SAML example above

export class OAuth2AuthProvider implements AuthProvider {
  async authenticate(credentials: {
    authCode: string;
    redirectUri: string;
  }): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string;
  }> {
    // Exchange auth code for access token
    const tokenResponse = await axios.post(
      process.env.OAUTH2_TOKEN_ENDPOINT || '',
      {
        code: credentials.authCode,
        client_id: process.env.OAUTH2_CLIENT_ID,
        client_secret: process.env.OAUTH2_CLIENT_SECRET,
        redirect_uri: credentials.redirectUri,
        grant_type: 'authorization_code',
      }
    );

    // Fetch user profile
    const profileResponse = await axios.get(
      process.env.OAUTH2_USERINFO_ENDPOINT || '',
      {
        headers: {
          Authorization: `Bearer ${tokenResponse.data.access_token}`,
        },
      }
    );

    // Provision user and generate local tokens
    // (Similar to SAML example)
  }

  // verify() and refresh() same as SAML example
}
```

### Environment Variables

```bash
# .env
AUTH_PROVIDER=oauth2
OAUTH2_CLIENT_ID=your-client-id
OAUTH2_CLIENT_SECRET=your-client-secret
OAUTH2_AUTH_ENDPOINT=https://auth.provider.com/oauth/authorize
OAUTH2_TOKEN_ENDPOINT=https://auth.provider.com/oauth/token
OAUTH2_USERINFO_ENDPOINT=https://auth.provider.com/oauth/userinfo
```

---

## Custom Company Auth Integration

For proprietary company authentication systems.

### Example: REST API Authentication

```typescript
// apps/api/src/middleware/auth/CompanyAuthProvider.ts

import jwt from 'jsonwebtoken';
import axios from 'axios';
import { AuthProvider } from './AuthProvider';

export class CompanyAuthProvider implements AuthProvider {
  async authenticate(credentials: {
    email: string;
    password: string;
  }): Promise<{
    user: AuthenticatedUser;
    token: string;
    refreshToken: string;
  }> {
    // Call company's auth API
    const response = await axios.post(
      process.env.COMPANY_AUTH_URL || '',
      {
        username: credentials.email,
        password: credentials.password,
      },
      {
        headers: {
          'X-API-Key': process.env.COMPANY_AUTH_API_KEY,
        },
        timeout: 5000, // 5 second timeout
      }
    );

    if (!response.data.success) {
      throw new UnauthorizedError('Company authentication failed');
    }

    // Map company response to our user model
    const externalUser = response.data.user;

    // Provision user locally
    const user = await this.provisionUser({
      email: externalUser.email,
      name: externalUser.full_name,
      role: this.mapExternalRole(externalUser.department),
    });

    // Generate local JWT tokens
    const token = this.generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    const refreshToken = await this.generateRefreshToken(user.id, user.email);

    return { user, token, refreshToken };
  }

  private mapExternalRole(department: string): string {
    // Map company departments to internal roles
    const roleMap: { [key: string]: string } = {
      'Engineering': 'Engineer',
      'Production': 'Technician',
      'Orders': 'OrderManagement',
      'Management': 'Admin',
    };

    return roleMap[department] || 'Technician';
  }

  // verify(), refresh(), provisionUser(), etc. same as examples above
}
```

---

## Environment Variable Configuration

### Provider Selection

Set `AUTH_PROVIDER` to switch between authentication systems:

```bash
# Local JWT authentication (default)
AUTH_PROVIDER=local

# SAML SSO
AUTH_PROVIDER=saml

# OAuth2
AUTH_PROVIDER=oauth2

# Custom company auth
AUTH_PROVIDER=company

# Mock company auth (for testing)
AUTH_PROVIDER=mock-company
```

### Complete Configuration Example

```bash
# .env

# Server
NODE_ENV=production
PORT=3000

# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/strap_tracker

# Redis
REDIS_URL=redis://localhost:6379

# Authentication - SHARED ACROSS ALL PROVIDERS
AUTH_PROVIDER=saml
JWT_SECRET=your-secret-key-minimum-32-chars
JWT_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d

# SAML-specific
SAML_ENTRY_POINT=https://sso.company.com/saml/login
SAML_ISSUER=strap-production-tracker
SAML_CALLBACK_URL=https://app.company.com/api/v1/auth/saml/callback
SAML_CERT="-----BEGIN CERTIFICATE-----..."

# OAuth2-specific
# OAUTH2_CLIENT_ID=...
# OAUTH2_CLIENT_SECRET=...

# Company Auth-specific
# COMPANY_AUTH_URL=...
# COMPANY_AUTH_API_KEY=...
```

---

## User Provisioning

All external authentication providers must provision users in the local database.

### Implementation

```typescript
// Import Prisma singleton at top of file
import { prisma } from '../../utils/prisma';

private async provisionUser(externalProfile: {
  email: string;
  name: string;
  role: string;
}): Promise<User> {
  // Check if user exists
  let user = await prisma.user.findUnique({
    where: { email: externalProfile.email },
  });

  if (!user) {
    // Create new user from external profile
    user = await prisma.user.create({
      data: {
        email: externalProfile.email,
        name: externalProfile.name,
        passwordHash: '', // No password for SSO users
        role: externalProfile.role as UserRole,
        isActive: true,
      },
    });
    logger.info(`Provisioned new user from external auth: ${user.email}`);
  } else {
    // Update existing user with latest info from external source
    user = await prisma.user.update({
      where: { email: externalProfile.email },
      data: {
        name: externalProfile.name,
        role: externalProfile.role as UserRole,
        isActive: true,
      },
    });
    logger.debug(`Updated existing user from external auth: ${user.email}`);
  }

  return user;
}
```

### Role Mapping

Map external roles to internal roles:

| Internal Role | Description | Common External Mappings |
|---------------|-------------|--------------------------|
| `Engineer` | Production line engineers | "Engineering", "Developer", "Production Engineer" |
| `OrderManagement` | Order processing staff | "Orders", "Sales", "Customer Service" |
| `Technician` | Floor technicians | "Production", "Manufacturing", "Technician" |
| `Admin` | System administrators | "Management", "Admin", "IT", "Supervisor" |

---

## Migration Checklist: From Local to SSO

Use this checklist when migrating from local authentication to SSO in production.

### Pre-Migration (Development/Staging)

- [ ] Install and configure SSO provider (`SamlAuthProvider` or `OAuth2AuthProvider`)
- [ ] Update `authProviderFactory.ts` to support new provider
- [ ] Configure environment variables for SSO provider
- [ ] Implement user provisioning logic with correct role mapping
- [ ] Test SSO authentication flow in staging environment
- [ ] Test token refresh flow still works
- [ ] Test authorization (role-based access control) still works
- [ ] Verify audit trail (`created_by`, `updated_by`) still populates correctly
- [ ] Test logout flow
- [ ] Test SSO failure scenarios (network timeout, invalid credentials, etc.)
- [ ] Document any custom configuration for operations team

### Data Migration

- [ ] Export list of current users from local database
- [ ] Map local user emails to SSO user identities
- [ ] Verify all users exist in SSO system
- [ ] Plan for users who don't exist in SSO (create accounts or disable)
- [ ] Backup user table before migration

### Production Deployment

- [ ] Schedule maintenance window with stakeholders
- [ ] Deploy code with new SSO provider
- [ ] Update production environment variables (`AUTH_PROVIDER=saml`)
- [ ] Restart API services
- [ ] Test SSO login with test account
- [ ] Monitor logs for authentication errors
- [ ] Test with real user accounts

### Post-Migration

- [ ] Monitor error rates for 24 hours
- [ ] Verify all users can authenticate successfully
- [ ] Update user documentation with new login process
- [ ] Remove local passwords from database (optional, for security)
  ```sql
  UPDATE users SET password_hash = '' WHERE password_hash != '';
  ```
- [ ] Disable local auth provider in code (optional)
- [ ] Archive old authentication documentation

### Rollback Plan

If SSO migration fails:

1. **Immediate rollback:**
   ```bash
   # Revert AUTH_PROVIDER to local
   export AUTH_PROVIDER=local
   # Restart API services
   systemctl restart strap-tracker-api
   ```

2. **Restore passwords (if cleared):**
   - Restore from pre-migration database backup
   - Force password reset for all users

3. **Communication:**
   - Notify users of rollback
   - Provide updated login instructions

---

## Testing Your Provider

After implementing a custom auth provider:

1. **Unit tests** (see `apps/api/tests/unit/middleware/`)
   ```typescript
   describe('CustomAuthProvider', () => {
     it('should authenticate valid credentials', async () => {
       const provider = new CustomAuthProvider();
       const result = await provider.authenticate({ email: 'test@company.com', password: 'pass' });
       expect(result.user.email).toBe('test@company.com');
       expect(result.token).toBeTruthy();
     });
   });
   ```

2. **Integration tests** (see `apps/api/tests/integration/auth/`)
   ```typescript
   describe('POST /api/v1/auth/login with Custom provider', () => {
     it('should return tokens on successful login', async () => {
       const response = await request(app)
         .post('/api/v1/auth/login')
         .send({ email: 'test@company.com', password: 'pass' });

       expect(response.status).toBe(200);
       expect(response.body.token).toBeTruthy();
     });
   });
   ```

3. **Manual testing checklist:**
   - [ ] Login with valid credentials
   - [ ] Login with invalid credentials (should fail)
   - [ ] Access protected endpoint with token
   - [ ] Refresh token
   - [ ] Logout
   - [ ] Role-based access control works

---

## Support

For questions or issues with authentication integration:

- Review `MockCompanyAuthProvider.ts` for a complete working example
- Check application logs for detailed error messages
- Contact the development team via [internal support channel]

---

**Last Updated:** 2025-10-16
**Version:** 1.0
