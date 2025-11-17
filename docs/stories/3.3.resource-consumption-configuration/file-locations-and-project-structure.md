# File Locations and Project Structure

[Source: architecture/unified-project-structure.md]

**Backend:**
```
apps/api/src/
├── controllers/workflow.controller.ts (UPDATE)
├── services/workflow.service.ts (UPDATE)
├── services/workflow-validation.service.ts (CREATE)
├── routes/v1/workflow.routes.ts (UPDATE)
└── schemas/workflow.schema.ts (UPDATE/CREATE)
```

**Frontend:**
```
apps/web/src/
├── components/workflow/
│   ├── ResourceConsumptionConfig.tsx (CREATE)
│   ├── ConsumptionPreview.tsx (CREATE)
│   ├── ResourceAllocationCheck.tsx (CREATE)
│   └── ConsumptionReport.tsx (CREATE)
├── pages/Workflows/ (UPDATE existing pages)
├── services/api/workflowService.ts (UPDATE)
└── stores/workflowStore.ts (UPDATE)
```

**Shared Types:**
```
packages/shared/src/types/workflow.ts (UPDATE)
```

**Tests:**
```
apps/api/tests/
├── unit/services/workflow-validation.service.test.ts (CREATE)
└── integration/api/workflow.test.ts (UPDATE)

apps/web/tests/
├── unit/components/workflow/ (CREATE test files)
└── integration/ (CREATE test files)
```
