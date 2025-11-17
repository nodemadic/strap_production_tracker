# Testing Requirements

[Source: architecture/testing-strategy.md]

## Test Organization

**Backend Tests:**
```
apps/api/tests/
├── unit/
│   └── services/
│       ├── strap.service.test.ts (extend)
│       └── metrics.service.test.ts (new)
└── integration/
    └── api/
        └── strap.test.ts (extend)
```

**Frontend Tests:**
```
apps/web/tests/
├── unit/
│   ├── components/
│   │   └── kanban/
│   │       ├── QualityCheckDialog.test.tsx (new)
│   │       ├── QuarantineDialog.test.tsx (new)
│   │       └── CompletionMetricsDialog.test.tsx (new)
│   ├── pages/
│   │   └── Inventory/
│   │       └── FinishedInventory.test.tsx (new)
│   └── stores/
│       └── kanbanStore.test.ts (extend)
```

## Testing Standards

- Backend: Use Jest with Prisma test database
- Frontend: Use Vitest with React Testing Library
- Coverage: Maintain 30% unit test coverage per testing pyramid
- Mocking: Mock external dependencies (API calls, WebSocket, database)
- Integration: Use Docker containers for API integration tests
- Accessibility: Test Material-UI components with proper ARIA labels using jest-axe

## Test Data Fixtures

Create the following test fixtures for comprehensive testing:
- **Straps on final workflow step:** Ready for completion
- **Straps mid-workflow:** Should fail completion
- **Completed straps:** For finished inventory queries
- **Quarantined straps:** For filtering tests
- **Straps with various durations:** For metrics calculation tests
- **Quality check configurations:** Different workflow quality requirements
