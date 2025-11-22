# Testing

## Test File Locations
[Source: architecture/testing-strategy.md#test-organization]
- Integration tests: `apps/api/tests/integration/api/`
- Middleware unit tests: `apps/api/tests/unit/middleware/`
- Test setup: `apps/api/tests/setup.ts`

## Testing Standards
- Use Jest 29.7+ as the testing framework
- Use supertest for HTTP endpoint testing
- Follow the testing pyramid: 30% backend unit tests, 30% integration tests
- All error scenarios must be tested
- Verify response formats match specifications
- Mock external dependencies appropriately

## Testing Requirements for This Story
1. Integration test for health check endpoint
2. Integration test for error handling (various error types)
3. Integration test for request validation (valid/invalid payloads)
4. Integration test for CORS headers
5. Integration test for rate limiting behavior
6. Unit tests for custom error classes
7. Unit tests for validation middleware
