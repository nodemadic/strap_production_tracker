# Testing Requirements

[Source: architecture/testing-strategy.md]

## Backend Testing
- **Unit Tests:** Test services in isolation using Jest
  - Location: `apps/api/tests/unit/services/`
  - Mock dependencies (Prisma, other services)
  - Test edge cases for formula evaluation, conditional logic
  - Test consumption calculations with various scenarios

- **Integration Tests:** Test API endpoints with real database
  - Location: `apps/api/tests/integration/api/`
  - Use test database fixtures
  - Test complete request/response flow
  - Verify database state changes

## Frontend Testing
- **Unit Tests:** Test components in isolation using Vitest
  - Location: `apps/web/tests/unit/components/`
  - Mock API calls and services
  - Test user interactions and state updates
  - Test validation logic

- **Integration Tests:** Test component interactions
  - Location: `apps/web/tests/integration/`
  - Test workflow builder integration
  - Test form submissions and API integration
