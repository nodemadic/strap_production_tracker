# Tasks / Subtasks

## Backend Implementation

- [x] **Task 1: Create Component Data Model and Schema (AC: 1, 2, 5, 7)**
  - [x] Define Prisma schema for Component model with fields: id, sku, name, category, subCategory, unitOfMeasure, currentStock, reorderThreshold, compatibilityRules, metadata, isActive, createdAt, createdBy, updatedAt
  - [x] Create migration for components table with proper indexes and constraints
  - [x] Add unique constraint on SKU field at database level
  - [x] Implement component_category enum with values: Enclosure, PCB, Fiber, Material, Other
  - [x] Run migration to apply schema changes
  - [Source: docs/architecture/database-schema.md#Components, docs/architecture/data-models.md#Component]

- [x] **Task 2: Create Component Repository (AC: 1, 3, 6)**
  - [x] Create `component.repository.ts` in `apps/api/src/repositories/` extending BaseRepository
  - [x] Implement `findAll()` with pagination, filtering by category/subCategory, and sorting
  - [x] Implement `findByCategory()` for category-based queries
  - [x] Implement `findLowStock()` for components at or below reorder threshold
  - [x] Implement soft delete via `update()` setting isActive=false
  - [x] Implement `findBySku()` for SKU uniqueness validation
  - [Source: docs/architecture/backend-architecture.md#Data Access Layer]

- [x] **Task 3: Create Component Service Layer (AC: 1, 4, 5, 6, 7)**
  - [x] Create `component.service.ts` in `apps/api/src/services/`
  - [x] Implement `create()` with Zod validation for all required fields
  - [x] Implement SKU uniqueness check before creation (throw AppError if duplicate)
  - [x] Implement `update()` with validation
  - [x] Implement `delete()` as soft delete (set isActive=false)
  - [x] Implement `getAll()` with search, filter, sort support
  - [x] Implement `bulkImport()` for CSV data processing with validation
  - [x] Add error handling for all operations using AppError
  - [Source: docs/architecture/backend-architecture.md#Service Architecture, docs/architecture/coding-standards.md#Error Handling]

- [x] **Task 4: Create Zod Validation Schemas (AC: 2, 7)**
  - [x] Create `component.schema.ts` in `apps/api/src/schemas/`
  - [x] Define `CreateComponentSchema` with required fields: name, sku, category, unitOfMeasure, reorderThreshold
  - [x] Define `UpdateComponentSchema` allowing partial updates
  - [x] Define `BulkImportSchema` for CSV data validation
  - [x] Add validation rules: SKU must be unique, reorderThreshold >= 0, currentStock >= 0
  - [Source: docs/architecture/coding-standards.md#Validation]

- [x] **Task 5: Create Component Controller and Routes (AC: 1, 3, 4)**
  - [x] Create `component.controller.ts` in `apps/api/src/controllers/`
  - [x] Implement POST `/api/v1/components` - Create component
  - [x] Implement GET `/api/v1/components` - List with query params: category, search, lowStock, page, limit, sortBy
  - [x] Implement GET `/api/v1/components/:id` - Get single component
  - [x] Implement PUT `/api/v1/components/:id` - Update component
  - [x] Implement DELETE `/api/v1/components/:id` - Soft delete component
  - [x] Implement POST `/api/v1/components/bulk-import` - Bulk import from CSV
  - [x] Add authentication middleware to all routes
  - [x] Add role-based authorization (Engineer, Admin roles can create/update/delete)
  - [x] Add validation middleware using Zod schemas
  - [x] Add proper error handling using errorHandler middleware
  - [Source: docs/architecture/backend-architecture.md#Controller Template, docs/architecture/api-specification.md#Component Management]

- [x] **Task 6: Unit Tests for Component Service (AC: All)**
  - [x] Create `apps/api/tests/unit/services/component.service.test.ts`
  - [x] Test `create()` with valid data
  - [x] Test `create()` with duplicate SKU (should throw error)
  - [x] Test `update()` with valid data
  - [x] Test soft delete functionality
  - [x] Test `getAll()` with various filters
  - [x] Test `bulkImport()` with valid CSV data
  - [x] Test `bulkImport()` with invalid CSV data (should handle errors gracefully)
  - [Source: docs/architecture/testing-strategy.md#Backend Tests]

- [x] **Task 7: Integration Tests for Component API (AC: All)**
  - [x] Create `apps/api/tests/integration/api/component.test.ts`
  - [x] Test POST /components - successful creation
  - [x] Test POST /components - duplicate SKU validation (AC: 7)
  - [x] Test GET /components - list with pagination
  - [x] Test GET /components - filter by category (AC: 3)
  - [x] Test GET /components - search functionality (AC: 3)
  - [x] Test PUT /components/:id - update component
  - [x] Test DELETE /components/:id - soft delete (AC: 6)
  - [x] Test POST /components/bulk-import - CSV import (AC: 4)
  - [x] Verify authentication required for all endpoints
  - [x] Verify role-based authorization
  - [Source: docs/architecture/testing-strategy.md#Test Organization]

## Frontend Implementation

- [x] **Task 8: Create Component Type Definitions (AC: 2, 5)**
  - [x] Create shared types in `packages/shared/src/types/component.ts`
  - [x] Define `Component` interface matching backend data model
  - [x] Define `ComponentCategory` type with hierarchical structure support
  - [x] Define `CreateComponentDTO` and `UpdateComponentDTO` types
  - [x] Export types for use in frontend and backend
  - [Source: docs/architecture/coding-standards.md#Type Sharing]

- [x] **Task 9: Create Component API Service (AC: 1, 3, 4)**
  - [x] Create `apps/web/src/services/componentService.ts`
  - [x] Implement `createComponent()` calling POST /api/v1/components
  - [x] Implement `getComponents()` with query parameters for search/filter/sort
  - [x] Implement `getComponentById()` calling GET /api/v1/components/:id
  - [x] Implement `updateComponent()` calling PUT /api/v1/components/:id
  - [x] Implement `deleteComponent()` calling DELETE /api/v1/components/:id
  - [x] Implement `bulkImportComponents()` for CSV upload
  - [x] Add proper error handling and type safety
  - [Source: docs/architecture/frontend-architecture.md#Frontend Services Layer]

- [x] **Task 10: Create Component State Management (AC: 3)**
  - [x] Create `apps/web/src/stores/componentStore.ts` using Zustand
  - [x] Define state: components array, loading boolean, error string, filters object
  - [x] Implement actions: fetchComponents, createComponent, updateComponent, deleteComponent, setFilters
  - [x] Implement TanStack Query integration for caching and synchronization
  - [x] Add optimistic updates for better UX
  - [Source: docs/architecture/frontend-architecture.md#State Management Architecture]

- [x] **Task 11: Create Component List Page (AC: 3, 6)**
  - [x] Create `apps/web/src/pages/ComponentListPage.tsx`
  - [x] Implement MUI DataGrid for component list display
  - [x] Add search input for name/SKU filtering
  - [x] Add category filter dropdown with hierarchical categories
  - [x] Add sort functionality for name, SKU, category, stock level
  - [x] Add pagination controls
  - [x] Display isActive status and filter out inactive components by default (with toggle to show all)
  - [x] Add "Create Component" button navigating to creation form
  - [x] Add edit and delete actions for each row (role-based visibility)
  - [Source: docs/architecture/components.md#Frontend Components]

- [x] **Task 12: Create Component Form (AC: 2, 5)**
  - [x] Create `apps/web/src/components/ComponentForm.tsx`
  - [x] Use React Hook Form for form state management
  - [x] Add fields: name (text), SKU (text), description (textarea), category (select), subCategory (text), unitOfMeasure (select), reorderThreshold (number)
  - [x] Implement hierarchical category selection (category + optional subCategory)
  - [x] Add form validation using Zod schema
  - [x] Display validation errors inline
  - [x] Handle both create and edit modes
  - [x] Add save and cancel buttons
  - [Source: docs/architecture/tech-stack.md#Form Handling]

- [x] **Task 13: Create Bulk Import Component (AC: 4)**
  - [x] Create `apps/web/src/components/BulkImportDialog.tsx`
  - [x] Add file upload input accepting CSV files
  - [x] Display CSV template download link with required columns
  - [x] Show preview of parsed CSV data before import
  - [x] Display import progress indicator
  - [x] Show success/error messages for each imported row
  - [x] Add cancel and confirm buttons
  - [Source: docs/architecture/frontend-architecture.md#Component Architecture]

- [x] **Task 14: Add Component Routes (AC: All)**
  - [x] Add routes to `apps/web/src/App.tsx` or routing configuration
  - [x] `/components` - Component list page
  - [x] `/components/new` - Create component page
  - [x] `/components/:id/edit` - Edit component page
  - [x] Apply authentication guards to all component routes
  - [x] Apply role-based guards (Engineer, Admin) for create/edit routes
  - [Source: docs/architecture/frontend-architecture.md#Routing Architecture]

- [x] **Task 15: Frontend Integration Tests (AC: 2, 3)**
  - [x] Create `apps/web/tests/integration/ComponentListPage.test.tsx`
  - [x] Test component list rendering with mock data
  - [x] Test search functionality
  - [x] Test category filtering
  - [x] Test pagination
  - [x] Test create/edit/delete actions (with role checking)
  - [x] Create `apps/web/tests/integration/ComponentForm.test.tsx`
  - [x] Test form validation
  - [x] Test successful component creation
  - [x] Test hierarchical category selection
  - [Source: docs/architecture/testing-strategy.md#Frontend Tests]

## Documentation and Polish

- [x] **Task 16: Update API Documentation (AC: 1)**
  - [x] Ensure Swagger/OpenAPI documentation is auto-generated for all component endpoints
  - [x] Add request/response examples for each endpoint
  - [x] Document query parameters for search/filter/sort
  - [x] Verify documentation accessible at /api-docs
  - [Source: docs/architecture/api-specification.md]

- [x] **Task 17: Update Navigation (AC: All)**
  - [x] Add "Components" menu item to main navigation
  - [x] Ensure role-based visibility (show only to Engineer, Admin roles)
  - [x] Update existing navigation component to include new route
  - [Source: Story 1.5 context - navigation already implemented]
