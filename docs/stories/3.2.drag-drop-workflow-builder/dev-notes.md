# Dev Notes

## Previous Story Insights

Story 3.1 (Workflow Data Model and Engine) is currently in Draft status and has not been implemented yet. This story (3.2) implements the UI layer for the workflow system, so coordination with 3.1 implementation is required if 3.1 is completed first.

## Data Models

### Workflow Data Model
[Source: architecture/data-models.md#Workflow]

The Workflow model defines production workflows with steps and resource consumption rules:

```typescript
interface Workflow {
  id: string;
  name: string;
  version: number;
  productLine: 'Respiration' | 'Blast' | 'Internal';
  description: string;
  steps: WorkflowStep[];
  isActive: boolean;
  isDefault: boolean;
  createdAt: Date;
  createdBy: string;
  updatedAt: Date;
}

interface WorkflowStep {
  id: string;
  order: number;
  name: string;
  type: 'Manual' | 'ResourceConsumption' | 'QualityGate' | 'PCBAssignment';
  requiredComponents: {
    componentId: string;
    quantity: number;
    consumeOnComplete: boolean;
  }[];
  estimatedDuration: number;
  instructions?: string;
  validationRules?: Record<string, any>;
}
```

**Key Relationships:**
- Workflow has many WorkflowSteps
- Workflow is created by one User
- Workflow is used by many Straps

### Component Data Model
[Source: architecture/data-models.md#Component]

```typescript
interface Component {
  id: string;
  sku: string;
  name: string;
  category: {
    type: 'Enclosure' | 'PCB' | 'Fiber' | 'Material' | 'Other';
    subCategory?: string;
  };
  unitOfMeasure: string;
  currentStock: number;
  reorderThreshold: number;
  compatibilityRules: Record<string, boolean>;
  isActive: boolean;
}
```

## API Specifications

### Workflow Management Endpoints
[Source: architecture/api-specification.md#Workflow Management]

**Base URL:** `http://localhost:3000/api/v1` (development)

**Authentication:** All endpoints require Bearer JWT token in Authorization header

#### Core Workflow CRUD

**GET /workflows**
- Summary: List available workflows
- Query Parameters:
  - `productLine` (optional): Filter by product line
  - `isActive` (optional): Filter by active status
- Response: 200 with array of Workflow objects

**POST /workflows**
- Summary: Create new workflow
- Request Body: Workflow creation payload (name, productLine, description, steps)
- Response: 201 with created Workflow object
- Authorization: Engineer role required

**GET /workflows/:id**
- Summary: Get workflow by ID
- Response: 200 with Workflow object

**PUT /workflows/:id**
- Summary: Update workflow
- Request Body: Full workflow update payload
- Response: 200 with updated Workflow object
- Authorization: Engineer role required

**DELETE /workflows/:id**
- Summary: Soft delete workflow (sets isActive to false)
- Response: 204 No Content
- Authorization: Engineer role required

**POST /workflows/:id/duplicate**
- Summary: Duplicate existing workflow
- Response: 201 with new duplicated Workflow object
- Note: Creates copy with incremented version or " (Copy)" suffix

#### Validation and Testing

**POST /workflows/:id/validate**
[Source: architecture/api-specification.md#Workflow Management]
- Summary: Validate workflow configuration
- Response: 200 with validation results object
  ```typescript
  {
    valid: boolean;
    errors: Array<{
      type: string;
      message: string;
      stepId?: string;
    }>;
    warnings: Array<{
      type: string;
      message: string;
      stepId?: string;
    }>;
  }
  ```

**POST /workflows/:id/test**
- Summary: Test workflow execution in dry-run mode
- Request Body: Test parameters (optional mock data)
- Response: 200 with test execution results
- Note: Does NOT commit changes to database or inventory

**PATCH /workflows/:id/autosave**
- Summary: Auto-save workflow draft
- Request Body: Partial workflow updates
- Response: 200 with updated workflow and timestamp
- Note: Skips validation for draft saves

## Component Specifications

### Frontend Components

#### WorkflowCanvas Component
[Source: architecture/frontend-architecture.md#Component Template, architecture/components.md#Workflow Builder Canvas]

**Location:** `apps/web/src/components/workflow/WorkflowCanvas.tsx`

**Responsibilities:**
- Render workflow steps and connections
- Handle drag-and-drop operations for step placement
- Provide zoom and pan controls
- Display validation errors on canvas

**Key Dependencies:**
- `@dnd-kit/core` for drag-and-drop (DndContext, useDroppable)
- `zustand` for workflow state management via workflowStore
- MUI components for UI elements

**Props Interface:**
```typescript
interface WorkflowCanvasProps {
  workflowId: string;
  onStepClick: (stepId: string) => void;
  validationErrors?: ValidationError[];
}
```

#### StepBlock Component
[Source: architecture/components.md#Workflow Builder Canvas]

**Location:** `apps/web/src/components/workflow/StepBlock.tsx`

**Responsibilities:**
- Render individual workflow step as draggable block
- Display step type icon and metadata
- Show validation status indicators

**Key Dependencies:**
- `@dnd-kit/core` (useDraggable hook)
- MUI Card and Chip components

#### StepLibrary Component

**Location:** `apps/web/src/components/workflow/StepLibrary.tsx`

**Responsibilities:**
- Display palette of available step types
- Provide draggable step templates
- Show step type descriptions

**Step Types to Support:**
1. Manual Action - Manual task performed by technician
2. Resource Consumption - Automatic component usage
3. Quality Gate - Inspection or testing checkpoint
4. PCB Assignment - PCB assignment to strap

#### StepConfigPanel Component

**Location:** `apps/web/src/components/workflow/StepConfigPanel.tsx`

**Responsibilities:**
- Form for editing step properties
- Resource consumption configuration with component selector
- Validation rules editor

**Key Dependencies:**
- `react-hook-form` for form management
- `zod` for client-side validation
- MUI form components (TextField, Select, Autocomplete)

### Backend Components

#### Workflow Controller
[Source: architecture/backend-architecture.md#Controller Template]

**Location:** `apps/api/src/controllers/workflow.controller.ts`

**Pattern to Follow:**
```typescript
export class WorkflowController {
  constructor(
    private workflowService: WorkflowService,
    private validationService: WorkflowValidationService
  ) {}

  async createWorkflow(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user!.id;
      const workflow = await this.workflowService.create({
        ...req.body,
        createdBy: userId
      });
      res.status(201).json(workflow);
    } catch (error) {
      next(error);
    }
  }
  // Additional methods...
}
```

**Key Patterns:**
- Use try-catch with next(error) for error handling
- Extract user ID from req.user (populated by auth middleware)
- Return consistent JSON responses
- Use appropriate HTTP status codes (201 for creation, 200 for success)

#### Workflow Service
[Source: architecture/backend-architecture.md#Service Architecture]

**Location:** `apps/api/src/services/workflow.service.ts`

**Responsibilities:**
- Business logic for workflow operations
- Workflow versioning management
- Integration with workflow repository

**Pattern:**
```typescript
export class WorkflowService {
  constructor(
    private workflowRepository: WorkflowRepository,
    private prisma: PrismaClient
  ) {}

  async create(data: WorkflowCreate): Promise<Workflow> {
    // Business logic here
    return this.workflowRepository.create(data);
  }

  async duplicate(id: string): Promise<Workflow> {
    const original = await this.workflowRepository.findById(id);
    if (!original) throw new AppError('Workflow not found', 404);

    const duplicated = {
      ...original,
      id: undefined,
      name: `${original.name} (Copy)`,
      version: original.version + 1,
      createdAt: new Date()
    };

    return this.workflowRepository.create(duplicated);
  }
}
```

#### Workflow Validation Service

**Location:** `apps/api/src/services/workflow-validation.service.ts`

**Validation Checks Required:**
1. All steps are connected (no orphaned steps)
2. No circular dependencies in step order
3. Required components exist in component catalog
4. Component compatibility rules are satisfied
5. Step types are valid
6. Resource consumption quantities are positive numbers

**Validation Error Type Constants:**

Use these exact error type values in ValidationError.type field:

```typescript
// Critical Errors (block workflow save/publish)
'CIRCULAR_DEPENDENCY'        // Step order creates circular dependency
'ORPHANED_STEP'              // Step has no connections to other steps
'MISSING_COMPONENT'          // Required component does not exist in catalog
'INCOMPATIBLE_COMPONENT'     // Component violates compatibility matrix rules
'INVALID_STEP_TYPE'          // Step type is not one of: Manual, ResourceConsumption, QualityGate, PCBAssignment
'NEGATIVE_QUANTITY'          // Resource consumption quantity is <= 0
'MISSING_REQUIRED_FIELD'     // Required field (name, type, order) is empty

// Warnings (allow save but show warnings)
'LOW_STOCK_COMPONENT'        // Component stock below reorder threshold
'NO_INSTRUCTIONS'            // Manual step has no instructions field
'UNUSED_STEP'                // Step defined but not used in any workflow path
'LONG_DURATION'              // Estimated duration exceeds threshold (>3600s)
```

**Validation Error Display Pattern:**

- **Inline on Canvas:** Show red border + error icon on StepBlock components with errors
- **ValidationPanel Sidebar:** Display grouped errors in collapsible sections by category
- **Click-to-Highlight:** Clicking error in ValidationPanel highlights corresponding step on canvas
- **Toast Notifications:** Show critical validation failures (e.g., "Cannot save: 3 critical errors found")

## State Management

### Workflow Store
[Source: architecture/frontend-architecture.md#State Management Architecture]

**Location:** `apps/web/src/stores/workflowStore.ts`

**Structure:**
```typescript
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

interface WorkflowState {
  currentWorkflow: Workflow | null;
  steps: Map<string, WorkflowStep>;
  validationErrors: ValidationError[];
  isDirty: boolean;
  lastSaved: Date | null;

  // Actions
  loadWorkflow: (id: string) => Promise<void>;
  addStep: (step: WorkflowStep) => void;
  updateStep: (stepId: string, updates: Partial<WorkflowStep>) => void;
  removeStep: (stepId: string) => void;
  reorderSteps: (newOrder: string[]) => void;
  validateWorkflow: () => Promise<void>;
  saveWorkflow: () => Promise<void>;
  autoSave: () => Promise<void>;
}

export const useWorkflowStore = create<WorkflowState>()(
  subscribeWithSelector(
    immer((set, get) => ({
      // State initialization
      currentWorkflow: null,
      steps: new Map(),
      validationErrors: [],
      isDirty: false,
      lastSaved: null,

      // Action implementations
      loadWorkflow: async (id) => {
        const workflow = await workflowService.getById(id);
        set(state => {
          state.currentWorkflow = workflow;
          state.steps.clear();
          workflow.steps.forEach(step => {
            state.steps.set(step.id, step);
          });
        });
      },

      addStep: (step) => {
        set(state => {
          state.steps.set(step.id, step);
          state.isDirty = true;
        });
      },

      // Additional actions...
    }))
  )
);
```

**Key Patterns:**
- Use `immer` middleware for immutable updates with mutable syntax
- Use `subscribeWithSelector` for granular subscriptions
- Store steps in Map for O(1) lookups
- Track isDirty flag for auto-save logic

**Undo/Redo Implementation Pattern:**

```typescript
// Add to WorkflowState interface:
interface WorkflowState {
  // ... existing state
  history: WorkflowSnapshot[];
  historyIndex: number;
  maxHistorySize: number; // Set to 20

  // Actions
  undo: () => void;
  redo: () => void;
  captureSnapshot: () => void;
}

interface WorkflowSnapshot {
  currentWorkflow: Workflow | null;
  steps: Map<string, WorkflowStep>;
  timestamp: Date;
}

// Implementation approach:
// 1. Debounce snapshot captures (1 second) to avoid capturing every keystroke
// 2. Capture snapshot before each significant action (addStep, removeStep, updateStep, reorderSteps)
// 3. Maintain circular buffer of max 20 snapshots
// 4. Reset history on workflow load
// 5. Clear redo stack when new action performed after undo
```

**Recommended Library:** Consider using `zustand-middleware-undo` or implement custom history stack as shown above

## File Locations and Project Structure

[Source: architecture/source-tree.md]

### Frontend File Organization

**Components:**
- `apps/web/src/components/workflow/` - All workflow-related components
  - `WorkflowCanvas.tsx` - Main canvas component
  - `StepBlock.tsx` - Individual step rendering
  - `StepLibrary.tsx` - Step palette
  - `StepConfigPanel.tsx` - Step configuration form
  - `ConnectionLine.tsx` - SVG line rendering
  - `ValidationPanel.tsx` - Validation results display
  - `TestModeDialog.tsx` - Testing mode UI

**Hooks:**
- `apps/web/src/hooks/useWorkflowValidation.ts` - Validation logic
- `apps/web/src/hooks/useAutoSave.ts` - Auto-save implementation
- `apps/web/src/hooks/useDragDrop.ts` - Drag-drop utilities (if needed)

**Services:**
- `apps/web/src/services/api/workflowService.ts` - API client

**Store:**
- `apps/web/src/stores/workflowStore.ts` - Workflow state management

**Pages:**
- `apps/web/src/pages/Workflows/WorkflowBuilder.tsx` - Main page
- `apps/web/src/pages/Workflows/WorkflowList.tsx` - Workflow list (if needed)

### Backend File Organization

**Controllers:**
- `apps/api/src/controllers/workflow.controller.ts`

**Services:**
- `apps/api/src/services/workflow.service.ts`
- `apps/api/src/services/workflow-validation.service.ts`

**Routes:**
- `apps/api/src/routes/workflow.routes.ts`

**Schemas:**
- `apps/api/src/schemas/workflow.schema.ts` - Zod validation schemas

**Repositories:**
- `apps/api/src/repositories/workflow.repository.ts` (extends BaseRepository)

### Shared Types

**Location:** `packages/shared/src/types/workflow.ts`

All TypeScript interfaces for Workflow and WorkflowStep MUST be defined here and imported by both frontend and backend.

[Source: architecture/source-tree.md#Shared, architecture/coding-standards.md]

```typescript
// packages/shared/src/types/workflow.ts
export interface Workflow {
  id: string;
  name: string;
  version: number;
  productLine: 'Respiration' | 'Blast' | 'Internal';
  description: string;
  steps: WorkflowStep[];
  isActive: boolean;
  isDefault: boolean;
  createdAt: Date;
  createdBy: string;
  updatedAt: Date;
}

export interface WorkflowStep {
  id: string;
  order: number;
  name: string;
  type: 'Manual' | 'ResourceConsumption' | 'QualityGate' | 'PCBAssignment';
  requiredComponents: {
    componentId: string;
    quantity: number;
    consumeOnComplete: boolean;
  }[];
  estimatedDuration: number;
  instructions?: string;
  validationRules?: Record<string, any>;
}

export interface WorkflowValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  type: string;
  message: string;
  stepId?: string;
}

export interface ValidationWarning {
  type: string;
  message: string;
  stepId?: string;
}
```

## Database Schema

[Source: architecture/database-schema.md#Workflows table]

The `workflows` table structure:

```sql
CREATE TABLE workflows (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    product_line VARCHAR(100) NOT NULL,
    description TEXT,
    steps JSONB NOT NULL,  -- Store WorkflowStep[] as JSONB
    is_active BOOLEAN DEFAULT true,
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    created_by UUID REFERENCES users(id),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(name, version)
);
```

**Key Indexes:**
- `idx_workflows_active` on (product_line) WHERE is_active = true
- `idx_workflows_default` on (product_line) WHERE is_default = true

**Note:** Workflow steps are stored as JSONB for flexibility. Use Prisma to handle JSON serialization/deserialization.

## Import Path Rules

[Source: architecture/source-tree.md#Import Path Rules]

**Frontend:**
- Use `@/` alias for local imports: `import { WorkflowCanvas } from '@/components/workflow/WorkflowCanvas'`
- Shared types: `import { Workflow } from '@shared/types/workflow'`

**Backend:**
- Shared types: `import { Workflow } from '@shared/types/workflow'`
- Local imports: Use relative paths `import { logger } from '../utils/logger'`

## Critical Coding Standards

[Source: architecture/coding-standards.md]

1. **Type Sharing:** ALL data types crossing the API boundary MUST be defined in `packages/shared` and imported from there
2. **API Calls:** NEVER make direct HTTP calls - always use the service layer (`workflowService.ts`)
3. **Validation:** Use Zod schemas for all user input validation (both frontend and backend)
4. **State Updates:** NEVER mutate state directly - use Zustand actions with immer middleware
5. **Error Handling:** All API routes must use the standard error handler (try-catch with next(error))
6. **Async Operations:** Always handle loading and error states in UI components
7. **Component Naming:** Use PascalCase for React components (e.g., `WorkflowCanvas.tsx`)
8. **WebSocket Events:** All real-time events must be typed in shared package

## Drag-and-Drop Implementation

[Source: architecture/tech-stack.md#Additional Key Libraries]

**Library:** @dnd-kit v6.1+

**Key Features:**
- Modern, accessible, touch-friendly
- Performant for complex UIs
- Built-in support for collision detection

**Basic Setup:**
```typescript
import { DndContext, useDraggable, useDroppable } from '@dnd-kit/core';

// In WorkflowCanvas
<DndContext onDragEnd={handleDragEnd}>
  <StepLibrary />
  <DroppableCanvas>
    {steps.map(step => (
      <StepBlock key={step.id} step={step} />
    ))}
  </DroppableCanvas>
</DndContext>

// In StepBlock
const { attributes, listeners, setNodeRef, transform } = useDraggable({
  id: step.id,
  data: { type: 'step', step }
});

// In DroppableCanvas
const { setNodeRef } = useDroppable({
  id: 'canvas',
  data: { accepts: ['step'] }
});
```

## Auto-Save Implementation

**Requirements:**
- Debounce workflow changes with 5 second delay
- Display save status (Saving/Saved/Error)
- Store last saved timestamp
- Handle network errors gracefully

**Recommended Pattern:**
```typescript
import { useEffect, useRef } from 'react';
import { debounce } from 'lodash';

export const useAutoSave = (workflow: Workflow, isDirty: boolean) => {
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  const autoSave = useRef(
    debounce(async (wf: Workflow) => {
      setSaveStatus('saving');
      try {
        await workflowService.autoSave(wf.id, wf);
        setSaveStatus('saved');
        setTimeout(() => setSaveStatus('idle'), 2000);
      } catch (error) {
        setSaveStatus('error');
      }
    }, 5000)
  ).current;

  useEffect(() => {
    if (isDirty && workflow) {
      autoSave(workflow);
    }
  }, [workflow, isDirty, autoSave]);

  return { saveStatus };
};
```

## Real-time Updates (Future Consideration)

[Source: architecture/core-workflows.md#Workflow 2]

While not required for this story, the workflow builder should be designed to support future WebSocket integration for collaborative editing. Consider:
- Store design that can receive external updates
- Conflict resolution for concurrent edits
- Visual indicators for other users' cursors/selections

## Technical Constraints

[Source: architecture/tech-stack.md]

**Frontend:**
- TypeScript 5.3+
- React 18.2+
- Material-UI 5.15+ for UI components
- Vite for build tool
- Vitest for unit tests

**Backend:**
- TypeScript 5.3+
- Express 4.18+
- Prisma 5.7+ for database access
- PostgreSQL 15+ with JSONB support
- Jest for unit tests

**Browser Support:**
- Modern browsers with ES2020 support
- Touch device support for drag-and-drop

## Performance Considerations

1. **Large Workflows:** Use virtualization if workflow has >50 steps
2. **Validation:** Debounce validation API calls (500ms)
3. **Auto-save:** Debounce auto-save (5 seconds)
4. **Canvas Rendering:** Use memo() for StepBlock components to prevent unnecessary re-renders
5. **State Updates:** Use Map-based storage for O(1) step lookups

## Security Considerations

1. **Authorization:** Only Engineers can create/edit workflows
2. **Validation:** Always validate workflow structure on backend before saving
3. **SQL Injection:** Use Prisma parameterized queries (automatic)
4. **XSS:** Sanitize workflow names and descriptions if displaying user input
5. **CSRF:** Use JWT tokens for authentication (stateless)

## Dependencies on Story 3.1

Story 3.1 (Workflow Data Model and Engine) must define:
- Database schema for workflows table (Prisma migration)
- Workflow execution engine (for test mode simulation)
- Workflow versioning logic

**Coordination Required:** Ensure shared types in `packages/shared/src/types/workflow.ts` are aligned between Story 3.1 and 3.2 implementations.

If Story 3.1 is incomplete, this story can proceed with mock data and API stubs for the workflow execution and validation endpoints.
