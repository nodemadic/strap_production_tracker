# Testing

## Testing Standards

[Source: architecture/testing-strategy.md]

### Testing Pyramid
- Backend Unit Tests: 30%
- Frontend Unit Tests: 30%
- Integration Tests: 30%
- E2E Tests: 10%

### Test File Locations

**Frontend Tests:**
```
apps/web/tests/
├── unit/
│   ├── components/
│   │   └── workflow/
│   │       ├── WorkflowCanvas.test.tsx
│   │       ├── StepBlock.test.tsx
│   │       ├── StepLibrary.test.tsx
│   │       ├── StepConfigPanel.test.tsx
│   │       └── ValidationPanel.test.tsx
│   ├── hooks/
│   │   ├── useAutoSave.test.ts
│   │   └── useWorkflowValidation.test.ts
│   └── stores/
│       └── workflowStore.test.ts
└── integration/
    └── WorkflowBuilder.test.tsx
```

**Backend Tests:**
```
apps/api/tests/
├── unit/
│   └── services/
│       ├── workflow.service.test.ts
│       └── workflow-validation.service.test.ts
├── integration/
│   └── api/
│       └── workflow.test.ts
└── fixtures/
    └── workflows.ts
```

**E2E Tests:**
```
e2e/tests/
└── workflow-builder.spec.ts
```

## Test Framework and Tools

**Frontend:**
- Framework: Vitest 1.2+
- React Testing: @testing-library/react
- Mocking: vi.mock() from Vitest

**Backend:**
- Framework: Jest 29.7+
- HTTP Testing: supertest
- Database: Docker containers for integration tests

**E2E:**
- Framework: Playwright 1.41+
- Browsers: Chromium, Firefox, WebKit

## Testing Requirements by Acceptance Criteria

### AC 1: Drag-and-drop interface
**Unit Tests:**
- Test StepLibrary renders available step types
- Test StepBlock is draggable
- Test WorkflowCanvas accepts dropped steps
- Test step positioning on canvas

**Integration Tests:**
- Test complete drag-drop flow from palette to canvas

**E2E Tests:**
- Test drag step from library to canvas
- Test multiple step additions
- Test step reordering

### AC 2: Visual connections between steps
**Unit Tests:**
- Test ConnectionLine component renders SVG paths
- Test connections update when steps are moved
- Test connection arrows point in correct direction

### AC 3: Step configuration panels
**Unit Tests:**
- Test StepConfigPanel form validation
- Test resource consumption configuration
- Test form submission updates step in store

**Integration Tests:**
- Test saving step configuration via API

**E2E Tests:**
- Test opening step config panel
- Test adding component to step
- Test saving step configuration

### AC 4: Live validation
**Unit Tests:**
- Test useWorkflowValidation hook calls API
- Test validation results update UI
- Test error highlighting on canvas

**Integration Tests:**
- Test validation API with various workflow configurations

**E2E Tests:**
- Test validation errors appear on canvas
- Test validation updates as workflow changes

### AC 5: Workflow testing mode
**Unit Tests:**
- Test TestModeDialog component
- Test test execution displays results

**Integration Tests:**
- Test workflow test API endpoint

**E2E Tests:**
- Test opening test mode dialog
- Test running workflow simulation
- Test viewing test results

### AC 6: Copy/duplicate functionality
**Unit Tests:**
- Test duplicate button calls correct API

**Integration Tests:**
- Test workflow duplicate API endpoint
- Test duplicated workflow has new name

**E2E Tests:**
- Test duplicating workflow from list
- Test editing duplicated workflow

### AC 7: Auto-save
**Unit Tests:**
- Test useAutoSave hook debounces saves
- Test auto-save status indicators
- Test save error handling

**Integration Tests:**
- Test auto-save API endpoint
- Test partial updates

**E2E Tests:**
- Test auto-save triggers after changes
- Test save status indicator updates
- Test workflow persists after auto-save

## Test Data and Fixtures

### Workflow Test Data
```typescript
// apps/api/tests/fixtures/workflows.ts
export const mockWorkflow: Workflow = {
  id: '123e4567-e89b-12d3-a456-426614174000',
  name: 'Respiration Strap Assembly',
  version: 1,
  productLine: 'Respiration',
  description: 'Standard assembly workflow',
  steps: [
    {
      id: 'step-1',
      order: 0,
      name: 'Enclosure Selection',
      type: 'ResourceConsumption',
      requiredComponents: [
        {
          componentId: 'comp-1',
          quantity: 1,
          consumeOnComplete: true
        }
      ],
      estimatedDuration: 300,
      instructions: 'Select appropriate enclosure'
    }
  ],
  isActive: true,
  isDefault: false,
  createdAt: new Date('2024-01-01'),
  createdBy: 'user-1',
  updatedAt: new Date('2024-01-01')
};
```

## Mock API Responses

For frontend unit tests, mock API responses using Vitest:

```typescript
import { vi } from 'vitest';
import * as workflowService from '@/services/workflowService';

vi.mock('@/services/workflowService', () => ({
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  validate: vi.fn(),
  test: vi.fn(),
  autoSave: vi.fn()
}));
```

## Integration Test Setup

**Database Setup:**
- Use Docker containers for PostgreSQL
- Run migrations before tests
- Seed test data
- Clean up after tests

**Example Setup:**
```typescript
// apps/api/tests/setup.ts
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

beforeAll(async () => {
  // Run migrations
  await prisma.$executeRaw`TRUNCATE TABLE workflows CASCADE`;
});

afterEach(async () => {
  // Clean up test data
  await prisma.workflow.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});
```

## Code Coverage Requirements

**Minimum Coverage:**
- Backend: 80% line coverage
- Frontend: 75% line coverage
- Critical paths: 100% coverage

**Critical Paths:**
- Workflow creation and validation
- Auto-save functionality
- Drag-and-drop operations
- Step configuration

## Performance Testing

**Requirements:**
- Workflow with 50 steps should render in <500ms
- Auto-save should complete in <1s
- Validation should complete in <2s
- Drag operations should have <16ms frame time (60fps)

## Accessibility Testing

**Requirements:**
- Keyboard navigation for all drag-drop operations
- Screen reader support for workflow structure
- ARIA labels for all interactive elements
- Focus management in modals and panels

Use @axe-core/react for automated accessibility testing:
```typescript
import { axe, toHaveNoViolations } from 'jest-axe';
expect.extend(toHaveNoViolations);

test('WorkflowCanvas should have no accessibility violations', async () => {
  const { container } = render(<WorkflowCanvas />);
  const results = await axe(container);
  expect(results).toHaveNoViolations();
});
```
