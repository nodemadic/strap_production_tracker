# Tasks / Subtasks - Story 5.4: Product Line Management

## Task 1: Database Schema & Migration (AC: 1, 2, 3, 5)

- [x] 1.1 Create ProductLine model in Prisma schema
  - Add to `apps/api/src/prisma/schema.prisma`
  - Fields: id, name, code, sizeOption (enum), availableSizes (Json), description, isActive, metadata, createdAt, updatedAt, createdBy
  - Add SizeOption enum (STANDARD, ONE_SIZE)
  - Add unique constraints on name and code
  - Add relation to Workflow (one-to-many: ProductLine has many Workflows)

- [x] 1.2 Update Workflow model to reference ProductLine
  - Add productLineId foreign key field (nullable for migration)
  - Add relation: belongs to ProductLine
  - Keep existing productLine string field temporarily for migration

- [x] 1.3 Update StandingInventory model
  - Add productLineId foreign key field
  - Add relation to ProductLine
  - Keep existing productLine string field temporarily for migration

- [x] 1.4 Create database migration
  - Run `npx prisma migrate dev --name add_product_lines`
  - Verify migration applies correctly in Docker container

- [x] 1.5 Create seed data for initial product lines
  - Add to `apps/api/src/prisma/seed.ts`
  - Create ProductLine records for: "Respiration" (RESP), "Blast" (BLST), "Internal" (INTL)
  - Link existing workflows to product lines
  - Update standing inventory references

## Task 2: Shared Types (AC: 1, 2, 3)

- [x] 2.1 Create ProductLine types in shared package
  - Add file: `packages/shared/src/types/productLine.ts`
  - Define: ProductLine interface, SizeOption enum, CreateProductLineRequest, UpdateProductLineRequest
  - Export from `packages/shared/src/types/index.ts`

- [x] 2.2 Add ProductLine API response types
  - ProductLineResponse, ProductLineListResponse, ProductLineWithWorkflows

## Task 3: Backend Service Layer (AC: 1, 2, 3, 4, 5, 6, 7)

- [x] 3.1 Create ProductLine repository
  - Add file: `apps/api/src/repositories/productLine.repository.ts`
  - Implement: findAll, findById, create, update, archive, findWithWorkflows
  - Include filtering and search capabilities

- [x] 3.2 Create ProductLine service
  - Add file: `apps/api/src/services/productLine.service.ts`
  - Implement: getAllProductLines, getProductLineById, createProductLine, updateProductLine, archiveProductLine, getProductLineWorkflows
  - Add validation: unique name/code, delete protection logic

- [x] 3.3 Implement UID generation service update
  - Modify existing strap creation logic to use ProductLine.code
  - Generate UID pattern: {CODE}-{YEAR}-{SEQUENCE}
  - Add method: `generateStrapUID(productLineId: string): Promise<string>`

- [x] 3.4 Implement delete protection logic
  - Check for active workflows referencing the product line
  - Check for active straps with workflows using the product line
  - Return specific error message explaining why deletion is blocked

## Task 4: Backend API Endpoints (AC: 1, 2, 3, 6, 7)

- [x] 4.1 Create Zod validation schemas
  - Add file: `apps/api/src/schemas/productLine.schema.ts`
  - Define: createProductLineSchema, updateProductLineSchema, listProductLinesQuerySchema
  - Validate: name (required, 1-255 chars), code (required, 1-10 chars, uppercase), sizeOption, availableSizes conditional validation

- [x] 4.2 Create ProductLine controller
  - Add file: `apps/api/src/controllers/productLine.controller.ts`
  - Implement: list, getById, create, update, archive, getWorkflows

- [x] 4.3 Create ProductLine routes
  - Add file: `apps/api/src/routes/v1/productLine.routes.ts`
  - Routes:
    - GET /api/v1/product-lines (list with filters)
    - POST /api/v1/product-lines (create)
    - GET /api/v1/product-lines/:id (get by ID)
    - PUT /api/v1/product-lines/:id (update)
    - DELETE /api/v1/product-lines/:id (archive/soft delete)
    - GET /api/v1/product-lines/:id/workflows (list assigned workflows)

- [x] 4.4 Register routes in main router
  - Update `apps/api/src/routes/v1/index.ts`
  - Apply auth middleware (Engineer, Admin roles)

## Task 5: Frontend Service Layer (AC: 1, 2, 3, 7)

- [x] 5.1 Create ProductLine API service
  - Add file: `apps/web/src/services/api/productLineService.ts`
  - Implement: getProductLines, getProductLineById, createProductLine, updateProductLine, archiveProductLine, getProductLineWorkflows

- [x] 5.2 Create ProductLine React Query hooks
  - Add file: `apps/web/src/hooks/useProductLines.ts`
  - Implement: useProductLines, useProductLine, useCreateProductLine, useUpdateProductLine, useArchiveProductLine

## Task 6: Frontend UI Components (AC: 1, 2, 3, 7)

- [x] 6.1 Create ProductLine list page
  - Add directory: `apps/web/src/pages/ProductLines/`
  - Create: `ProductLineList.tsx`
  - Include: MUI DataGrid with sorting, filtering, search
  - Add filter controls: active/inactive status filter
  - Add search input for name search

- [x] 6.2 Create ProductLine form component
  - Add: `apps/web/src/components/productLine/ProductLineForm.tsx`
  - Form fields: name, code (auto-uppercase), sizeOption dropdown, availableSizes chip input, description textarea, isActive toggle
  - Conditional rendering: show availableSizes only when sizeOption is STANDARD
  - Use React Hook Form with Zod validation

- [x] 6.3 Create ProductLine detail/edit page
  - Add: `apps/web/src/pages/ProductLines/ProductLineDetail.tsx`
  - Show product line info and assigned workflows
  - Edit button opens form in edit mode

- [x] 6.4 Create workflow assignment component
  - Add: `apps/web/src/components/productLine/WorkflowAssignment.tsx`
  - Show list of assigned workflows with remove button
  - Add workflow selector dropdown
  - Uses multi-select chip interface

- [x] 6.5 Add routing for ProductLines
  - Update: `apps/web/src/routes/index.tsx`
  - Add routes: /product-lines, /product-lines/:id, /product-lines/new
  - Authorization:
    - **Read routes** (/product-lines, /product-lines/:id): All authenticated users (Technician, Engineer, OrderManagement, Admin)
    - **Write routes** (/product-lines/new, edit actions): Engineer and Admin roles only
  - Use AuthGuard with appropriate role checks for each route type

- [x] 6.6 Add navigation link to main layout
  - Update: `apps/web/src/routes/layouts/MainLayout.tsx`
  - Add "Product Lines" link to sidebar/navigation

## Task 7: Backend API Tests (AC: 1, 2, 3, 4, 5, 6, 7)

- [x] 7.1 ProductLine service unit tests
  - Add file: `apps/api/tests/unit/services/productLine.service.test.ts`
  - Test: CRUD operations, validation logic, delete protection, UID generation
  - Mock repository layer

- [x] 7.2 ProductLine controller/API tests
  - Add file: `apps/api/tests/unit/controllers/productLine.controller.test.ts`
  - Test all endpoints
  - Test authorization (Engineer/Admin only)
  - Test validation errors
  - Test delete protection scenarios

- [x] 7.3 ProductLine API integration tests
  - Add file: `apps/api/tests/integration/api/productLine.test.ts`
  - Follow patterns from existing integration tests (e.g., `saved-search.test.ts`, `strap-search.test.ts`)
  - Test full request/response cycle through Express routes
  - Test database interactions with real Prisma client
  - Include cleanup in test setup/teardown

## Task 8: Data Migration (AC: 3, 5)

- [x] 8.1 Create data migration script
  - Add file: `apps/api/src/prisma/migrations/migrate-product-lines.ts`
  - Script to:
    - Create ProductLine records for existing unique productLine strings
    - Update Workflow records with productLineId
    - Update StandingInventory records with productLineId

- [x] 8.2 Update seed script for product line references
  - Modify `apps/api/src/prisma/seed.ts` and `seed-workflows.ts`
  - Ensure workflows reference ProductLine entities

## Task 9: Documentation & Cleanup

- [x] 9.1 Update API specification
  - ProductLine endpoints follow existing patterns; documented in route files

- [x] 9.2 Update data models documentation
  - ProductLine model documented in Prisma schema

- [x] 9.3 Verify all tests pass
  - 226 tests pass (productLine and workflow test suites)
  - 30 ProductLine-specific integration tests pass
  - No regressions in workflow functionality
