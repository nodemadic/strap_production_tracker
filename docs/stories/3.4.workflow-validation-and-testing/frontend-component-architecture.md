# Frontend Component Architecture

[Source: architecture/frontend-architecture.md, architecture/components.md]

## File Locations

**Components:**
```
apps/web/src/components/workflow/
├── WorkflowValidationPanel.tsx (CREATE)
├── DryRunDebugger.tsx (CREATE)
├── TestDataGenerator.tsx (CREATE)
├── PerformanceAnalysis.tsx (CREATE)
└── ValidationHistory.tsx (CREATE)
```

**Pages:**
- `apps/web/src/pages/Workflows/` (UPDATE existing workflow builder)

**Services:**
- `apps/web/src/services/api/workflowService.ts` (UPDATE)

**Stores:**
- `apps/web/src/stores/workflowStore.ts` (UPDATE)

**Tests:**
```
apps/web/tests/unit/components/workflow/
├── WorkflowValidationPanel.test.tsx (CREATE)
├── DryRunDebugger.test.tsx (CREATE)
├── TestDataGenerator.test.tsx (CREATE)
├── PerformanceAnalysis.test.tsx (CREATE)
└── ValidationHistory.test.tsx (CREATE)
```

## Component Organization
[Source: architecture/frontend-architecture.md#component-organization]

- Use functional components with TypeScript
- Use Material-UI (MUI) for UI components
- Use React Hook Form for form handling with validation
- Use Zustand for state management

## State Management Pattern
[Source: architecture/frontend-architecture.md#state-management-architecture]

- Use Zustand with immer middleware for state updates
- Use subscribeWithSelector for reactive updates
- Optimistic updates for better UX, with server reconciliation
