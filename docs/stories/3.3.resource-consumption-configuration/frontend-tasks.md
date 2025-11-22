# Frontend Tasks

- [ ] **Task 9: Create Resource Consumption Configuration Component** (AC: 1, 2, 5)
  - [ ] Create `apps/web/src/components/workflow/ResourceConsumptionConfig.tsx`
  - [ ] Build UI for adding/removing consumed components per step
  - [ ] Add quantity input with support for both fixed values and formulas
  - [ ] Implement conditional consumption rule builder (parameter-based, step-based)
  - [ ] Add formula builder/editor with validation feedback
  - [ ] Integrate with component selection (dropdown/search)

- [ ] **Task 10: Create Consumption Preview Panel** (AC: 3)
  - [ ] Create `apps/web/src/components/workflow/ConsumptionPreview.tsx`
  - [ ] Display total resources needed across all workflow steps
  - [ ] Show component breakdown with quantities
  - [ ] Highlight insufficient inventory warnings
  - [ ] Support preview for parameterized workflows (e.g., different quantities)

- [ ] **Task 11: Create Bulk Resource Allocation Check UI** (AC: 4)
  - [ ] Create `apps/web/src/components/workflow/ResourceAllocationCheck.tsx`
  - [ ] Add "Check Resources" button in workflow builder
  - [ ] Call validation API and display results
  - [ ] Show available vs required quantities
  - [ ] Display warnings/errors for insufficient resources

- [ ] **Task 12: Add Consumption Override Interface** (AC: 6)
  - [ ] Update strap advancement UI to support consumption override
  - [ ] Create override input modal/panel for step completion
  - [ ] Show planned consumption vs actual consumption side-by-side
  - [ ] Add reason/notes field for override justification
  - [ ] Validate override values before submission

- [ ] **Task 13: Create Consumption Report Component** (AC: 7)
  - [ ] Create `apps/web/src/components/workflow/ConsumptionReport.tsx` or page
  - [ ] Display planned vs actual consumption data
  - [ ] Show variance analysis (over/under consumption)
  - [ ] Add filtering by workflow, date range, component
  - [ ] Visualize data with charts (bar/line charts for trends)

- [ ] **Task 14: Integrate with Workflow Builder** (AC: 1, 2, 3, 4, 5)
  - [ ] Update existing workflow builder page to include resource consumption configuration
  - [ ] Add resource consumption tab/section to step configuration panel
  - [ ] Wire up consumption preview panel to update on configuration changes
  - [ ] Add bulk resource check trigger before workflow save/publish
  - [ ] Ensure proper validation and error display

- [ ] **Task 15: Create Workflow Service Methods** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [ ] Update or create `apps/web/src/services/api/workflowService.ts`
  - [ ] Add method for consumption preview API call
  - [ ] Add method for bulk resource validation API call
  - [ ] Add method for consumption report API call
  - [ ] Add method for consumption override during strap advancement
  - [ ] Ensure proper TypeScript types from shared package

- [ ] **Task 16: Update Workflow Store** (AC: 1, 2, 3, 4)
  - [ ] Update `apps/web/src/stores/workflowStore.ts` to manage consumption configuration state
  - [ ] Add actions for updating step resource consumption rules
  - [ ] Add state for consumption preview data
  - [ ] Add state for resource validation results
  - [ ] Ensure proper state synchronization with backend

- [ ] **Task 17: Write Frontend Unit Tests** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [ ] Test ResourceConsumptionConfig component in `apps/web/tests/unit/components/workflow/`
  - [ ] Test ConsumptionPreview component
  - [ ] Test ResourceAllocationCheck component
  - [ ] Test ConsumptionReport component
  - [ ] Test workflowStore actions and state updates
  - [ ] Test formula validation logic

- [ ] **Task 18: Write Frontend Integration Tests** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [ ] Test complete resource consumption configuration workflow
  - [ ] Test consumption preview updates on configuration changes
  - [ ] Test bulk resource validation integration
  - [ ] Test consumption override flow during production
  - [ ] Test consumption report data fetching and display

---
