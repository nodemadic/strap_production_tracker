# Components

## Frontend Component Architecture

The application contains **68 component files** organized into functional domains. This document provides a comprehensive inventory of all major components.

---

## Page Components (`apps/web/src/pages/`)

### Production Pages
- **KanbanBoard** (`/Production/KanbanBoard.tsx`)
  - Main production kanban board with drag-and-drop workflow management
  - Integrates real-time WebSocket updates for strap status changes
  - Props: workflowId (optional)
  - Dependencies: KanbanColumn, StrapCard, BoardSettingsMenu, KanbanFilters, PCBAssignmentDialog, PCBConflictDialog, ManualStrapEntryDialog, BatchStrapCreateDialog

- **ProductionPage** (`/Production/ProductionPage.tsx`)
  - Production dashboard and workflow selection interface

### Workflow Pages
- **WorkflowBuilder** (`/Workflows/WorkflowBuilder.tsx`)
  - Visual workflow designer with drag-and-drop step configuration
  - Dependencies: WorkflowCanvas, StepLibrary, StepConfigPanel, WorkflowValidationPanel

- **WorkflowsPage** (`/Workflows/WorkflowsPage.tsx`)
  - Workflow listing and management interface

- **WorkflowLibrary** (`/Workflows/WorkflowLibrary.tsx`)
  - Pre-built workflow templates and sharing

- **WorkflowImport** (`/Workflows/WorkflowImport.tsx`)
  - Import workflows from JSON definitions

### Inventory Pages
- **InventoryDashboard** (`/Inventory/InventoryDashboard.tsx`)
  - Component inventory overview and management

- **FinishedInventory** (`/Inventory/FinishedInventory.tsx`)
  - Completed strap inventory and shipment tracking

- **CompatibilityMatrix** (`/Inventory/Compatibility/index.tsx`)
  - Component compatibility rules management interface

- **PCBFlashing** (`/Inventory/PCBFlashing/index.tsx`)
  - PCB flashing and serial assignment interface

### Order Pages
- **OrderList** (`/Orders/OrderList.tsx`)
  - Order listing and status tracking

- **OrderDetail** (`/Orders/OrderDetail.tsx`)
  - Detailed order view with fulfillment tracking

### Component Management Pages
- **ComponentListPage** (`/Components/ComponentListPage.tsx`)
  - Component catalog listing

- **CreateComponentPage** (`/Components/CreateComponentPage.tsx`)
  - New component entry form

- **EditComponentPage** (`/Components/EditComponentPage.tsx`)
  - Component editing interface

### Other Pages
- **DashboardPage** (`/Dashboard/DashboardPage.tsx`)
  - Main application dashboard with production metrics

- **LoginPage** (`/Login/LoginPage.tsx`)
  - User authentication interface

---

## Kanban Components (`apps/web/src/components/kanban/`)

**Core Kanban Components (13 files)**

- **StrapCard** (`StrapCard.tsx`)
  - Individual strap card display with status, priority, and time tracking
  - Props: strap, workflowStep, productLine, isDragOverlay
  - Features: Color-coded status, duration warnings, PCB assignment indicators
  - Dependencies: @dnd-kit/core (draggable), StepActionMenu

- **KanbanColumn** (`KanbanColumn.tsx`)
  - Workflow step column with droppable area
  - Props: step, stepIndex, straps, width, onWidthChange, productLine
  - Features: Resizable columns, strap count, estimated duration display
  - Dependencies: @dnd-kit/core (droppable), StrapCard

- **KanbanFilters** (`KanbanFilters.tsx`)
  - Filter controls for kanban board (status, priority, assigned user)
  - Props: filters, onFiltersChange, onClearFilters

- **BoardSettingsMenu** (`BoardSettingsMenu.tsx`)
  - Board preferences and display settings menu

**Strap Action Components**

- **StepActionMenu** (`StepActionMenu.tsx`)
  - Context menu for strap actions (advance, skip, block, quality check, etc.)
  - Props: strap, stepName, undoTimeWindowMinutes

- **SkipStepDialog** (`SkipStepDialog.tsx`)
  - Dialog for skipping workflow steps with reason

- **UndoStepDialog** (`UndoStepDialog.tsx`)
  - Undo recent step progression within time window

- **BlockStrapDialog** (`BlockStrapDialog.tsx`)
  - Block strap with reason and resolution tracking

- **ChangeStatusDialog** (`ChangeStatusDialog.tsx`)
  - Manual status override dialog

- **QualityCheckDialog** (`QualityCheckDialog.tsx`)
  - Quality inspection form with pass/fail results

- **QuarantineDialog** (`QuarantineDialog.tsx`)
  - Move strap to quarantine with reason

- **StepNotesDialog** (`StepNotesDialog.tsx`)
  - Add notes to specific workflow step

- **CompletionMetricsDialog** (`CompletionMetricsDialog.tsx`)
  - Display strap completion statistics and metrics

---

## Workflow Builder Components (`apps/web/src/components/workflow/`)

**Core Workflow Components (20 files)**

- **WorkflowCanvas** (`WorkflowCanvas.tsx`)
  - Main drag-and-drop canvas for workflow design
  - Props: workflowId, steps, onStepClick, onStepDelete, validationErrors
  - Dependencies: @dnd-kit/core, @dnd-kit/sortable, StepBlock, ConnectionLine

- **StepLibrary** (`StepLibrary.tsx`)
  - Draggable step type library (Manual, PCBAssignment, QualityCheck, etc.)

- **StepBlock** (`StepBlock.tsx`)
  - Individual workflow step visualization
  - Props: step, onClick, onDelete, hasError, isSortable

- **ConnectionLine** (`ConnectionLine.tsx`)
  - Visual connection between workflow steps
  - Props: fromStepId, toStepId

- **StepConfigPanel** (`StepConfigPanel.tsx`)
  - Step property editor (name, type, instructions, duration, components)
  - Props: stepId
  - Dependencies: ResourceConsumptionConfig

**Resource & Consumption Management**

- **ResourceConsumptionConfig** (`ResourceConsumptionConfig.tsx`)
  - Component consumption rules editor
  - Props: stepId, requiredComponents, conditionalComponents

- **ConsumptionPreview** (`ConsumptionPreview.tsx`)
  - Preview component consumption for workflow execution

- **ConsumptionReport** (`ConsumptionReport.tsx`)
  - Detailed consumption analysis and reporting

- **ConsumptionOverrideDialog** (`ConsumptionOverrideDialog.tsx`)
  - Override consumption rules for specific straps

- **ResourceAllocationCheck** (`ResourceAllocationCheck.tsx`)
  - Validate sufficient inventory for workflow execution

- **SizeConfigurationField** (`SizeConfigurationField.tsx`)
  - Size-based conditional consumption configuration

**Workflow Validation & Testing**

- **WorkflowValidationPanel** (`WorkflowValidationPanel.tsx`)
  - Real-time workflow validation results display

- **ValidationHistory** (`ValidationHistory.tsx`)
  - Historical validation results tracking

- **DryRunDebugger** (`DryRunDebugger.tsx`)
  - Test workflow execution without consuming resources

- **TestDataGenerator** (`TestDataGenerator.tsx`)
  - Generate test data for workflow validation

**Workflow Management**

- **WorkflowVersionHistory** (`WorkflowVersionHistory.tsx`)
  - Version control and rollback interface

- **WorkflowImportDialog** (`WorkflowImportDialog.tsx`)
  - Import workflows from JSON files

- **WorkflowDocumentationEditor** (`WorkflowDocumentationEditor.tsx`)
  - Rich text documentation editor for workflows

- **WorkflowAnalytics** (`WorkflowAnalytics.tsx`)
  - Workflow performance metrics and analytics

- **PerformanceAnalysis** (`PerformanceAnalysis.tsx`)
  - Detailed performance analysis and bottleneck detection

---

## Inventory Components (`apps/web/src/components/inventory/`)

**Inventory Management (7 files)**

- **AdjustmentDialog** (`AdjustmentDialog.tsx`)
  - Single component inventory adjustment
  - Props: componentId, currentQuantity, onSuccess

- **BulkAdjustmentDialog** (`BulkAdjustmentDialog.tsx`)
  - Batch inventory adjustments via CSV import

- **AdjustmentHistory** (`AdjustmentHistory.tsx`)
  - Audit trail of inventory changes
  - Props: componentId

- **SnapshotDialog** (`SnapshotDialog.tsx`)
  - Create inventory snapshot for reporting

- **CompletedInventoryTable** (`CompletedInventoryTable.tsx`)
  - Finished goods inventory table with filtering

**Compatibility Matrix (`/inventory/CompatibilityMatrix/`)**

- **CompatibilityMatrixGrid** (`CompatibilityMatrixGrid.tsx`)
  - Visual compatibility matrix with color-coded cells
  - Features: Category filtering, search, optimistic updates

- **RuleEditor** (`RuleEditor.tsx`)
  - Create/edit compatibility rules
  - Props: componentAId, componentBId, existingRule

- **BulkRuleCreator** (`BulkRuleCreator.tsx`)
  - Create multiple compatibility rules at once

- **ImportExportPanel** (`ImportExportPanel.tsx`)
  - CSV import/export for compatibility rules

- **index.ts** - Exports all compatibility matrix components

---

## Production Components (`apps/web/src/components/production/`)

**Production Management (11 files)**

- **StrapCreateForm** (`StrapCreateForm.tsx`)
  - New strap creation form
  - Props: workflows, onSuccess, onCancel
  - Features: Workflow selection, priority, size, order linking

- **BatchStrapCreateDialog** (`BatchStrapCreateDialog.tsx`)
  - Create multiple straps in batch

- **ManualStrapEntryDialog** (`ManualStrapEntryDialog.tsx`)
  - Manual strap UID entry for existing straps

**PCB Assignment**

- **PCBAssignmentDialog** (`PCBAssignmentDialog.tsx`)
  - Assign PCB to strap with serial validation
  - Props: strapUid, onSuccess, onConflict

- **BulkPCBAssignmentDialog** (`BulkPCBAssignmentDialog.tsx`)
  - Batch PCB assignments

- **PCBConflictDialog** (`PCBConflictDialog.tsx`)
  - Resolve PCB reuse conflicts
  - Props: conflict, pcbSerialNumber, onResolve

**Production Monitoring**

- **WorkflowSelector** (`WorkflowSelector.tsx`)
  - Workflow selection dropdown
  - Props: selectedWorkflowId, onChange, workflows

- **WorkflowMetrics** (`WorkflowMetrics.tsx`)
  - Real-time workflow performance metrics

- **StandingInventorySection** (`StandingInventorySection.tsx`)
  - Display component inventory status on production page

- **StandingInventoryCard** (`StandingInventoryCard.tsx`)
  - Individual component inventory card
  - Props: component, quantity, onAdjust

- **InventoryAdjustmentModal** (`InventoryAdjustmentModal.tsx`)
  - Quick inventory adjustment from production page

---

## Order Components (`apps/web/src/components/orders/`)

**Order Management (4 files)**

- **OrderEntryDialog** (`OrderEntryDialog.tsx`)
  - Create new orders with line items
  - Features: Multi-item orders, size selection, availability checking, lead time calculation
  - Props: open, onClose, onSuccess

- **OrderEditDialog** (`OrderEditDialog.tsx`)
  - Edit existing order details
  - Props: orderId, open, onClose, onSuccess

- **CancelOrderDialog** (`CancelOrderDialog.tsx`)
  - Cancel order with reason
  - Props: orderId, open, onClose, onSuccess

- **OrderStatusStepper** (`OrderStatusStepper.tsx`)
  - Visual order fulfillment progress stepper
  - Props: status, steps

---

## PCB Components (`apps/web/src/components/pcb/`)

**PCB Management (3 files)**

- **SerialAssignment** (`SerialAssignment.tsx`)
  - Assign serial numbers to flashed PCBs
  - Props: pcbId, onSuccess

- **BulkSerialAssignment** (`BulkSerialAssignment.tsx`)
  - Batch serial number assignment
  - Props: pcbIds, onSuccess

- **PCBAssignmentHistory** (`PCBAssignmentHistory.tsx`)
  - Historical PCB assignment tracking
  - Props: pcbId

---

## Strap Components (`apps/web/src/components/strap/`)

**Strap Lifecycle (2 files)**

- **ScrapStrapDialog** (`ScrapStrapDialog.tsx`)
  - Scrap strap with reason and salvage options
  - Props: strapUid, open, onClose, onSuccess

- **UndoScrapDialog** (`UndoScrapDialog.tsx`)
  - Undo strap scrap within time window
  - Props: strapUid, open, onClose, onSuccess

---

## Common Components (`apps/web/src/components/common/`)

**Utility Components (2 files)**

- **PlaceholderPage** (`PlaceholderPage.tsx`)
  - Generic placeholder for unimplemented pages
  - Props: title, description

- **DevBadge** (`DevBadge.tsx`)
  - Development environment indicator badge

---

## Root-Level Components

- **ComponentForm** (`ComponentForm.tsx`)
  - Shared component CRUD form
  - Props: componentId (for edit), onSuccess, onCancel

- **BulkImportDialog** (`BulkImportDialog.tsx`)
  - Generic CSV bulk import dialog
  - Props: entityType, templateUrl, onImport

---

## Component Summary

### By Category
- **Kanban Components:** 13 files
- **Workflow Components:** 20 files
- **Inventory Components:** 5 files + 5 compatibility matrix files = 10 files
- **Production Components:** 11 files
- **Order Components:** 4 files
- **PCB Components:** 3 files
- **Strap Components:** 2 files
- **Common Components:** 2 files
- **Root Components:** 2 files
- **Page Components:** 18 files

**Total: 68 component files**

### Key Technologies
- **UI Framework:** React with TypeScript, Material-UI (MUI)
- **State Management:** Zustand stores, TanStack Query for server state
- **Forms:** React Hook Form with Zod validation
- **Drag & Drop:** @dnd-kit/core and @dnd-kit/sortable
- **Real-time:** Socket.io client for WebSocket connections
- **Date Handling:** date-fns

### Component Naming Conventions
- **Dialogs:** Suffix with `Dialog` (e.g., OrderEntryDialog)
- **Forms:** Suffix with `Form` (e.g., StrapCreateForm)
- **Cards:** Suffix with `Card` (e.g., StrapCard)
- **Pages:** Suffix with `Page` (e.g., DashboardPage)
- **Menus:** Suffix with `Menu` (e.g., StepActionMenu)

## Backend Components

**API Gateway Service**
- **Responsibility:** Route requests, handle authentication, rate limiting, and request validation
- **Key Interfaces:** JWT validation middleware, OpenAPI request/response validation, Rate limiting per user/endpoint, CORS and security headers
- **Dependencies:** Express middleware stack, JWT library, Redis for rate limit tracking
- **Technology Stack:** Express, express-rate-limit, express-jwt, swagger-jsdoc

**Workflow Engine**
- **Responsibility:** Execute workflow steps, validate transitions, manage resource consumption calculations
- **Key Interfaces:** Step execution API, Resource consumption triggers, State machine for step transitions, Workflow versioning and migration
- **Dependencies:** Database service, Inventory manager, Event emitter for notifications
- **Technology Stack:** Node.js state machine, Prisma for data access, Bull for async jobs

**Inventory Manager**
- **Responsibility:** Track component stock levels, process consumption, handle adjustments with audit trail
- **Key Interfaces:** Atomic inventory operations, Consumption calculation based on workflow rules, Reorder threshold monitoring, Transaction history API
- **Dependencies:** Database service, Workflow engine for consumption rules, Event bus for notifications
- **Technology Stack:** PostgreSQL transactions, Prisma, Redis for caching current levels

**PCB Registry**
- **Responsibility:** Manage PCB lifecycle, enforce serial uniqueness, track assignment history
- **Key Interfaces:** Serial number generation and validation, PCB state transitions with business rules, Salvage and quarantine operations, History tracking for audit
- **Dependencies:** Database service, Strap manager for assignments
- **Technology Stack:** PostgreSQL with unique constraints, Prisma, State machine pattern

**Real-time Sync Service**
- **Responsibility:** Manage WebSocket connections, broadcast updates, handle room subscriptions
- **Key Interfaces:** Socket.io server with room management, Event subscription/publishing, Connection state management, Message queuing for offline clients
- **Dependencies:** Redis for pub/sub, API services for data validation
- **Technology Stack:** Socket.io, Redis adapter, JWT for socket authentication

**Order Fulfillment Service**
- **Responsibility:** Manage orders, allocate inventory, track fulfillment status
- **Key Interfaces:** Order CRUD operations, Strap allocation logic, Fulfillment workflow management, Shipping integration preparation
- **Dependencies:** Inventory manager, Strap production service
- **Technology Stack:** Express routes, Prisma, Business logic layer

## Shared Components

**Authentication Provider**
- **Responsibility:** Pluggable authentication with JWT for current implementation, ready for SSO
- **Key Interfaces:** Login/logout endpoints, Token generation and refresh, Role-based access control, Session management
- **Dependencies:** User database, Redis for session storage
- **Technology Stack:** Passport.js with strategies, jsonwebtoken, bcrypt

**Data Access Layer**
- **Responsibility:** Abstract database operations with repository pattern
- **Key Interfaces:** Repository interfaces for each entity, Transaction management, Query builders with filters, Migration runner
- **Dependencies:** PostgreSQL database, Prisma ORM
- **Technology Stack:** Prisma with custom repository wrappers, PostgreSQL

## Component Interaction Diagram

```mermaid
graph TB
    subgraph "Frontend Components"
        KB[Kanban Board]
        WB[Workflow Builder]
        CM[Component Manager]
        PM[PCB Manager]
    end

    subgraph "API Layer"
        AG[API Gateway]
        RT[Real-time Sync]
    end

    subgraph "Backend Services"
        WE[Workflow Engine]
        IM[Inventory Manager]
        PR[PCB Registry]
        OF[Order Fulfillment]
    end

    subgraph "Data Layer"
        DAL[Data Access Layer]
        CACHE[Redis Cache]
        DB[(PostgreSQL)]
    end

    subgraph "Shared"
        AUTH[Auth Provider]
    end

    KB <--> AG
    WB <--> AG
    CM <--> AG
    PM <--> AG

    KB <--> RT
    CM <--> RT

    AG --> AUTH
    AG --> WE
    AG --> IM
    AG --> PR
    AG --> OF

    RT <--> CACHE

    WE --> DAL
    IM --> DAL
    PR --> DAL
    OF --> DAL

    DAL --> DB
    IM --> CACHE
    AUTH --> CACHE
```
