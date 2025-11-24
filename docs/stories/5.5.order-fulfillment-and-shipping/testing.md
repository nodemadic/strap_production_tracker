# Testing

### Backend Testing
- Location: `apps/api/tests/unit/services/order.service.test.ts`
- Location: `apps/api/tests/integration/api/order-fulfillment.test.ts`
- Framework: Jest 29.7+
- Coverage: Unit tests for service methods, integration tests for API endpoints
- Mock Prisma for unit tests, use test database for integration tests

### Frontend Testing
- Location: `apps/web/tests/unit/components/orders/`
- Location: `apps/web/tests/integration/OrderFulfillment.test.tsx`
- Framework: Vitest 1.2+
- Coverage: Component rendering, form validation, user interactions
- Use MSW to mock API calls

### E2E Testing
- Location: `e2e/tests/order-fulfillment.spec.ts`
- Framework: Playwright 1.41+
- Coverage: Complete fulfillment workflow from preparation to shipping confirmation

### Test Requirements
- Test atomic transaction behavior (rollback on failure)
- Test order status validation (only 'ReadyToShip' → 'Shipped')
- Test inventory removal triggers correctly
- Test WebSocket event broadcasting
- Test concurrent fulfillment scenarios
- Test error scenarios (invalid tracking, missing straps, etc.)
