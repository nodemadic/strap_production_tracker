# Testing Strategy

## Testing Pyramid
```text
        E2E Tests (10%)
        /              \
    Integration Tests (30%)
    /                      \
Frontend Unit (30%)  Backend Unit (30%)
```

## Test Organization

**Frontend Tests:**
```text
apps/web/tests/
├── unit/
│   ├── components/
│   ├── hooks/
│   └── stores/
├── integration/
└── setup.ts
```

**Backend Tests:**
```text
apps/api/tests/
├── unit/
│   ├── services/
│   └── utils/
├── integration/
│   ├── api/
│   └── database/
└── fixtures/
```

**E2E Tests:**
```text
e2e/tests/
├── production-flow.spec.ts
├── inventory-management.spec.ts
├── pcb-lifecycle.spec.ts
└── order-fulfillment.spec.ts
```
