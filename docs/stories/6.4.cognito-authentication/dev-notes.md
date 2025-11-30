# Story 6.4: AWS Cognito Authentication - Developer Notes

## Reference Implementation

The company's existing Python/Flask application uses this authentication pattern:

```python
# Reference from company repo
COGNITO_USER_POOL_ID = 'us-east-1_8HPD2lyJL'
COGNITO_CLIENT_ID = '40j43ehvnoooidb35f6u3o5a9f'
COGNITO_REGION = 'us-east-1'

# Auth flows used:
# - USER_PASSWORD_AUTH: Initial login with username/password
# - REFRESH_TOKEN_AUTH: Token refresh without re-authentication
```

## Key Implementation Details

### 1. AWS SDK v3 Setup

```bash
# Install AWS SDK for Cognito
npm install @aws-sdk/client-cognito-identity-provider
```

### 2. JWT Verification

Cognito JWTs must be verified against the JWKS endpoint:
```
https://cognito-idp.{region}.amazonaws.com/{userPoolId}/.well-known/jwks.json
```

Consider using `aws-jwt-verify` package for simpler verification:
```bash
npm install aws-jwt-verify
```

### 3. Token Structure

Cognito returns three tokens:
- **AccessToken**: Used for API authorization
- **IdToken**: Contains user claims (email, custom attributes)
- **RefreshToken**: Used to get new access/id tokens

### 4. User Synchronization Strategy

On first Cognito login:
1. Parse IdToken for email claim
2. Check if user exists in local database
3. If not, create user with default role (Technician)
4. Update `lastLoginAt` timestamp

### 5. Role Management Options

**Option A: Cognito Custom Attributes**
- Store role as custom attribute in Cognito
- Sync to local database on login
- Single source of truth

**Option B: Local Database Only**
- Cognito handles auth only
- Local database is source of truth for roles
- More flexible for app-specific permissions

**Recommendation:** Option B for flexibility - Cognito for auth, local DB for roles.

## Files to Modify

1. `apps/api/src/middleware/auth/CognitoAuthProvider.ts` - New file
2. `apps/api/src/middleware/auth/authProviderFactory.ts` - Add cognito case
3. `apps/api/src/utils/config.ts` - Add Cognito config vars
4. `apps/api/.env.example` - Document new env vars
5. `packages/shared/src/types/index.ts` - Extend types if needed

## Testing Strategy

### Unit Tests
- Mock `CognitoIdentityProviderClient`
- Test happy path authentication
- Test token refresh
- Test error handling (invalid credentials, expired tokens)

### Integration Tests
- Use Cognito test user (or create sandbox user pool)
- Test full authentication flow
- Test token expiry and refresh

### Manual Testing
- Login via UI with Cognito credentials
- Verify protected routes work
- Test logout and session cleanup
- Test token refresh (wait for expiry or force)

## Security Considerations

1. Never log tokens or credentials
2. Use HTTPS in production
3. Validate token audience (aud) and issuer (iss)
4. Handle token expiry gracefully on client
5. Clear tokens on logout (client-side)

## Environment Variables

```env
# Cognito Configuration
AUTH_PROVIDER=cognito
COGNITO_USER_POOL_ID=us-east-1_8HPD2lyJL
COGNITO_CLIENT_ID=40j43ehvnoooidb35f6u3o5a9f
COGNITO_REGION=us-east-1
```

## Useful Resources

- [AWS Cognito Developer Guide](https://docs.aws.amazon.com/cognito/latest/developerguide/)
- [AWS SDK v3 CognitoIdentityProvider](https://docs.aws.amazon.com/AWSJavaScriptSDK/v3/latest/client/cognito-identity-provider/)
- [aws-jwt-verify package](https://github.com/awslabs/aws-jwt-verify)
- [Cognito Token Structure](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-with-identity-providers.html)
