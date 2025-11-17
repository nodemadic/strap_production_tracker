# Previous Story Insights

Story 3.1 (Workflow Data Model and Engine) established the core workflow execution engine with basic resource consumption support. Story 3.2 (Drag-and-Drop Workflow Builder UI) created the visual workflow designer. This story (3.3) builds upon both by adding advanced resource consumption configuration capabilities.

**Key Context from Story 3.1:**
- Workflow step schema already includes `requiredComponents` with basic structure
- Inventory consumption is handled transactionally during step advancement
- WorkflowStep interface is defined in `packages/shared/src/types/workflow.ts`

**Key Context from Story 3.2:**
- Workflow builder UI exists at `apps/web/src/pages/Workflows/` (or similar location)
- Step configuration panels are already implemented for basic workflow design
- Drag-and-drop workflow designer is functional
