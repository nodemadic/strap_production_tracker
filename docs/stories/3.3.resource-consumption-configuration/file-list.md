# File List

## Modified Files (Frontend)

1. **`apps/web/package.json`**
   - Added dependencies: `expr-eval@^2.0.2`, `recharts@^2.10.4`
   - Added devDependency: `@types/expr-eval@^1.1.2`

2. **`apps/web/src/services/api/workflowService.ts`**
   - Added imports for consumption-related types
   - Added `previewConsumption()` method for AC #3
   - Added `validateResources()` method for AC #4
   - Added `getConsumptionReport()` method for AC #7
   - Updated service export object

3. **`apps/web/src/stores/workflowStore.ts`**
   - Added consumption-related state: `consumptionPreview`, `resourceValidation`, `isLoadingConsumption`
   - Added consumption actions: `setConsumptionPreview`, `setResourceValidation`, `setLoadingConsumption`
   - Updated initialState to include consumption state

## New Files (Frontend)

4. **`apps/web/src/components/workflow/ResourceConsumptionConfig.tsx`** (Task 9)
   - Full-featured component for configuring resource consumption
   - Support for required components and conditional components
   - Formula validation using expr-eval
   - Component selection dropdown integration
   - Real-time formula validation feedback

5. **`apps/web/src/components/workflow/ConsumptionPreview.tsx`** (Task 10)
   - Displays total resource requirements for workflow
   - Shows component breakdown with stock levels
   - Highlights insufficient inventory warnings
   - Auto-refresh capability
   - Real-time API integration

6. **`apps/web/src/components/workflow/ResourceAllocationCheck.tsx`** (Task 11)
   - Batch size input for bulk validation
   - Calls `validateResources` API endpoint
   - Shows max batch size calculation
   - Component-level shortfall analysis
   - Status indicators for each component

7. **`apps/web/src/components/workflow/ConsumptionOverrideDialog.tsx`** (Task 12)
   - Dialog for overriding planned consumption
   - Side-by-side planned vs actual comparison
   - Variance calculation and display
   - Per-component reason field
   - Global reason field for all overrides

8. **`apps/web/src/components/workflow/ConsumptionReport.tsx`** (Task 13)
   - Planned vs actual consumption analysis
   - Variance analysis with trend icons
   - Date range and component filtering
   - Bar chart visualization using Recharts
   - Detailed component breakdown table

---
