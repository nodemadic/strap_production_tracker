# Testing
- Test file locations per architecture/testing-strategy.md
- Use Jest for backend, Vitest for frontend
- All tests must run in Docker containers
- Follow testing pyramid: 60% unit, 30% integration, 10% E2E
- Test files must be colocated in proper test directories
- Use fixtures for test data
- Mock external dependencies appropriately
- Ensure proper cleanup after each test
