# Previous Story Insights

**Story 3.1 (Workflow Data Model and Engine):**
- Established core workflow execution engine with basic resource consumption
- Workflow steps defined in `packages/shared/src/types/workflow.ts`
- WorkflowStep interface includes type, requiredComponents, and validationRules
- Inventory consumption handled transactionally during step advancement

**Story 3.2 (Drag-and-Drop Workflow Builder UI):**
- Workflow builder UI exists at `apps/web/src/pages/Workflows/`
- Visual workflow designer implemented with drag-and-drop
- Step configuration panels available for workflow design

**Story 3.3 (Resource Consumption Configuration):**
- Advanced resource consumption with formulas and conditional logic
- Formula evaluation using `expr-eval` library for safe expression evaluation
- Conditional consumption based on workflow parameters and previous steps
- Workflow validation service created at `apps/api/src/services/workflow-validation.service.ts`
- This story (3.4) will EXTEND the existing validation service with additional validation types
