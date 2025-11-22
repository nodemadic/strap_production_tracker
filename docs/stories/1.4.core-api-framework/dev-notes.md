# Dev Notes

## Previous Story Insights
No previous story files exist. This is the first formally tracked story, though Stories 1.1-1.3 have been implemented (Docker environment, database schema, authentication system are in place).

## Tech Stack & Dependencies
[Source: architecture/tech-stack.md#technology-stack-table]
- **Backend Framework**: Express 4.18+
- **Backend Language**: TypeScript 5.3+
- **API Style**: REST with OpenAPI 3.0
- **Validation**: Zod 3.22+ (TypeScript-first, works frontend and backend)
- **Backend Testing**: Jest 29.7+
- **API Documentation**: Swagger UI Express 5.0+
- **Logging**: winston 3.11+ with CloudWatch integration

## Project Structure
[Source: architecture/unified-project-structure.md]
```
apps/api/
├── src/
│   ├── controllers/      # Route controllers (exists)
│   ├── services/         # Business logic layer (needs creation)
│   ├── repositories/     # Data access layer (needs creation)
│   ├── middleware/       # Express middleware (exists)
│   ├── routes/           # Route definitions (exists)
│   ├── schemas/          # Zod validation schemas (exists)
│   ├── utils/            # Utility functions (exists)
│   ├── websocket/        # WebSocket handlers (needs creation)
│   ├── jobs/             # Background jobs (needs creation)
│   ├── prisma/           # Prisma schema and migrations (exists)
│   └── app.ts            # Express app setup (needs creation)
├── tests/                # Test files
│   ├── unit/
│   ├── integration/
│   └── setup.ts
```

## API Specifications
[Source: architecture/api-specification.md#rest-api-specification]
- **Base URL (Local)**: `http://localhost:3000/api/v1`
- **Base URL (Production)**: `https://api.straptracker.com/v1`
- **Authentication**: Bearer JWT tokens (to be added to headers in future stories)
- **API Versioning**: All endpoints prefixed with `/api/v1`

**Example Health Check Endpoint**:
```yaml
/api/v1/health:
  get:
    summary: Health check endpoint
    responses:
      200:
        description: Service is healthy
        content:
          application/json:
            schema:
              type: object
              properties:
                status: { type: string }
                timestamp: { type: string }
                version: { type: string }
```

## Error Handling Standards
[Source: architecture/error-handling-strategy.md#error-response-format]
All API errors must follow this standardized format:
```typescript
interface ApiError {
  error: {
    code: string;           // e.g., "VALIDATION_ERROR", "NOT_FOUND"
    message: string;        // Human-readable error message
    details?: Record<string, any>;  // Additional error context
    timestamp: string;      // ISO 8601 timestamp
    requestId: string;      // Unique request identifier for tracing
  };
}
```

**Error Handler Implementation Pattern**:
```typescript
// middleware/errorHandler.middleware.ts
export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const errorResponse: ApiError = {
    error: {
      code: err.name || 'INTERNAL_ERROR',
      message: err.message,
      details: err instanceof AppError ? err.details : undefined,
      timestamp: new Date().toISOString(),
      requestId: req.id || uuidv4()
    }
  };
  res.status(statusCode).json(errorResponse);
};
```

## Security Requirements
[Source: architecture/security-and-performance.md#security-requirements]
- **Input Validation**: Zod schemas on all endpoints
- **Rate Limiting**: 100 req/min per user (generous for development)
- **CORS Policy**:
  - Development: `http://localhost:5173` (Vite dev server)
  - Production: Strict origin validation for production domains
  - Credentials support enabled for cookie-based refresh tokens

## Performance Standards
[Source: architecture/security-and-performance.md#performance-optimization]
- **Response Time Target**: p50 < 100ms, p95 < 500ms, p99 < 1s
- **Connection Pooling**: Database connections via Prisma (configured in Story 1.2)

## Validation Approach
[Source: architecture/coding-standards.md#critical-fullstack-rules]
- **CRITICAL**: Use Zod schemas for all user input validation
- **Pattern**: Create reusable validation middleware that accepts Zod schema
- **Error Handling**: Validation failures must use standard error response format

**Validation Middleware Pattern**:
```typescript
// middleware/validation.middleware.ts
export const validate = (schema: ZodSchema) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      req.body = await schema.parseAsync(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(new AppError('Validation failed', 400, error.errors));
      } else {
        next(error);
      }
    }
  };
};
```

## File Locations
[Source: architecture/unified-project-structure.md]
- **Main App File**: `apps/api/src/app.ts` (create this)
- **Server Entry**: `apps/api/src/index.ts` (already exists)
- **Middleware**: `apps/api/src/middleware/`
- **Routes**: `apps/api/src/routes/v1/` (create v1 subdirectory)
- **OpenAPI Spec**: `apps/api/src/openapi.yaml` (create this)
- **Utils**: `apps/api/src/utils/errors.ts` (create custom error classes)

## Testing Requirements
[Source: architecture/testing-strategy.md#test-organization]
**Test Location**: `apps/api/tests/`
```
apps/api/tests/
├── unit/
│   ├── middleware/       # Unit tests for middleware
│   └── utils/            # Unit tests for utilities
├── integration/
│   └── api/              # Integration tests for endpoints
└── setup.ts              # Test configuration
```

**Testing Framework**: Jest 29.7+

**Test Patterns**:
- Integration tests should test the full request/response cycle
- Use supertest for HTTP testing
- Mock external dependencies (database, Redis)
- Test all error scenarios and edge cases
- Verify error response format matches specification

**Example Integration Test Structure**:
```typescript
// tests/integration/api/health.test.ts
import request from 'supertest';
import app from '../../../src/app';

describe('GET /api/v1/health', () => {
  it('should return 200 with health status', async () => {
    const response = await request(app).get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('status');
    expect(response.body).toHaveProperty('timestamp');
  });
});
```

## Environment Configuration
[Source: architecture/development-workflow.md#environment-configuration]
No specific guidance found in architecture docs for API framework environment variables. Standard Express variables apply (PORT, NODE_ENV).

## Technical Constraints
[Source: architecture/coding-standards.md#critical-fullstack-rules]
- **Environment Variables**: Access only through config objects, never `process.env` directly
- **Error Handling**: All API routes must use the standard error handler
- **Type Sharing**: Always define types in `packages/shared` and import from there

## Additional Notes
The existing codebase already has:
- Docker environment configured (Story 1.1)
- Database schema with Prisma (Story 1.2)
- Authentication system in place (Story 1.3)

This story focuses on establishing the core Express API framework patterns that all future API endpoints will follow. The patterns established here (error handling, validation, versioning) are foundational for Stories 1.5+ which will build actual feature endpoints.
