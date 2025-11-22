# Tasks / Subtasks

- [x] **Task 1: Configure Express Server with TypeScript** (AC: 1)
  - [x] Install required dependencies: express, @types/express, cors, helmet
  - [x] Create `apps/api/src/app.ts` with Express application setup
  - [x] Configure TypeScript compilation for Express server
  - [x] Add middleware stack: JSON body parsing, CORS, helmet security headers
  - [x] Verify server starts in Docker container successfully

- [x] **Task 2: Implement API Versioning Structure** (AC: 6)
  - [x] Create versioned route structure: `apps/api/src/routes/v1/`
  - [x] Create index router that mounts v1 routes at `/api/v1` prefix
  - [x] Create example health check endpoint at `/api/v1/health`
  - [x] Ensure versioning allows future v2, v3 additions

- [x] **Task 3: Implement Error Handling Middleware** (AC: 3)
  - [x] Create custom `AppError` class in `apps/api/src/utils/errors.ts`
  - [x] Create error handler middleware in `apps/api/src/middleware/errorHandler.middleware.ts`
  - [x] Implement standardized error response format with code, message, details, timestamp, requestId
  - [x] Add error middleware as last middleware in Express stack
  - [x] Test error responses return consistent format

- [x] **Task 4: Implement Request Validation Middleware** (AC: 4)
  - [x] Install Zod validation library
  - [x] Create validation middleware factory in `apps/api/src/middleware/validation.middleware.ts`
  - [x] Create example schema in `apps/api/src/schemas/` for testing
  - [x] Add validation middleware to example route
  - [x] Test that invalid requests return proper validation errors

- [x] **Task 5: Configure CORS for Local Development** (AC: 5)
  - [x] Install cors package
  - [x] Configure CORS middleware with development origins (localhost:5173)
  - [x] Enable credentials support for future cookie-based auth
  - [x] Test CORS headers present in API responses
  - [x] Document CORS configuration for production environment

- [x] **Task 6: Implement Rate Limiting Middleware** (AC: 7)
  - [x] Install express-rate-limit package
  - [x] Create rate limit middleware in `apps/api/src/middleware/rateLimit.middleware.ts`
  - [x] Configure generous limits for development (100 req/min per IP)
  - [x] Add rate limiting to all API routes
  - [x] Test rate limit headers included in responses

- [x] **Task 7: Setup OpenAPI/Swagger Documentation** (AC: 2)
  - [x] Install swagger-ui-express and related dependencies
  - [x] Create OpenAPI 3.0 specification file: `apps/api/src/openapi.yaml`
  - [x] Configure Swagger UI to serve at `/api-docs` endpoint
  - [x] Document health check endpoint in OpenAPI spec
  - [x] Verify Swagger UI accessible at http://localhost:3000/api-docs
  - [x] Include security scheme definition for JWT Bearer auth (for future use)

- [x] **Task 8: Write Integration Tests for API Framework** (AC: All)
  - [x] Create test setup file: `apps/api/tests/setup.ts`
  - [x] Write integration test for health check endpoint
  - [x] Write test for error handling middleware
  - [x] Write test for request validation middleware
  - [x] Write test for CORS headers
  - [x] Write test for rate limiting behavior
  - [x] Ensure all tests pass
