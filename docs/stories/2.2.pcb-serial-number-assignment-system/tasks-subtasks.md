# Tasks / Subtasks

## Backend Tasks

- [x] **Task 1: Create PCB Serial Number API Endpoints** (AC: 1, 7)
  - [x] Implement `GET /api/v1/pcbs/next-serial` endpoint to return next available serial number
    - Use database function `get_next_pcb_serial()` for instant response [Source: database-schema.md#245-264]
    - Return format: `{ serialNumber: "000001" }`
  - [x] Implement `POST /api/v1/pcbs` endpoint to register new PCB (AC: 2, 3, 4, 6)
    - Accept payload: `{ serialNumber, firmwareVersion, componentId }`
    - Validate serial number is exactly 6 digits using regex: `^[0-9]{6}$` [Source: database-schema.md#73]
    - Check uniqueness constraint on serial_number column [Source: database-schema.md#73]
    - Auto-populate: `flashed_at` (timestamp), `flashed_by` (from JWT user context)
    - Set initial status to 'Flashed' [Source: data-models.md#82]
    - Return created PCB with all fields
  - [x] Implement `POST /api/v1/pcbs/bulk` endpoint for batch operations (AC: 5)
    - Accept array of PCB registrations
    - Validate batch size does not exceed 100 PCBs (return 400 error if exceeded)
    - Use database transaction for atomicity
    - Validate all serial numbers before inserting any
    - Return array of created PCBs or rollback on any failure

- [x] **Task 2: Create PCB Service Layer** (AC: 1, 2, 3, 4, 6)
  - [x] Implement `PCBService` class in `apps/api/src/services/pcb.service.ts` [Source: backend-architecture.md#19]
    - `getNextSerial()`: Call database function, handle errors
    - `registerPCB(data, userId)`: Business logic for PCB creation
    - `registerBulkPCBs(pcbArray, userId)`: Batch registration with transaction
    - `validateSerialFormat(serial)`: Enforce 6-digit zero-padded format
    - `checkSerialUniqueness(serial)`: Query database for existing serial
  - [x] Add error handling for duplicate serials with clear error messages
  - [x] Implement logging for all PCB registration events

- [x] **Task 3: Create PCB Repository Layer** (AC: 3, 6)
  - [x] Implement `PCBRepository` extending `BaseRepository` in `apps/api/src/repositories/pcb.repository.ts` [Source: backend-architecture.md#24]
    - `getNextSerial()`: Execute SQL function `get_next_pcb_serial()`
    - `findBySerial(serialNumber)`: Lookup by serial for uniqueness check
    - `createPCB(pcbData, tx)`: Insert with transaction support
    - `createBulkPCBs(pcbArray, tx)`: Bulk insert within transaction
  - [x] Use Prisma for type-safe database queries [Source: tech-stack.md#35]

- [x] **Task 4: Create PCB Controller** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [x] Implement `PCBController` in `apps/api/src/controllers/pcb.controller.ts` [Source: backend-architecture.md#11]
    - `getNextSerial(req, res, next)`: Handle GET /pcbs/next-serial
    - `createPCB(req, res, next)`: Handle POST /pcbs with validation
    - `createBulkPCBs(req, res, next)`: Handle POST /pcbs/bulk
  - [x] Use authentication middleware to get `userId` from `req.user` [Source: backend-architecture.md#358-391]
  - [x] Apply Zod validation schemas for request bodies [Source: coding-standards.md#12]
  - [x] Return appropriate HTTP status codes (200, 201, 400, 409 for duplicates)

- [x] **Task 5: Create Validation Schemas** (AC: 3, 4)
  - [x] Create Zod schemas in `apps/api/src/schemas/pcb.schema.ts` [Source: backend-architecture.md#33]
    - `createPCBSchema`: Validate serialNumber (6 digits), firmwareVersion (string), componentId (UUID)
    - `bulkCreatePCBSchema`: Validate array of PCB objects with max length of 100
  - [x] Add custom validators for serial number format
  - [x] Share validation schemas with frontend via `packages/shared` [Source: coding-standards.md#4]

- [x] **Task 6: Add API Routes** (AC: 1, 7)
  - [x] Register PCB routes in `apps/api/src/routes/` [Source: backend-architecture.md#32]
    - `GET /api/v1/pcbs/next-serial` -> `pcbController.getNextSerial`
    - `POST /api/v1/pcbs` -> `pcbController.createPCB`
    - `POST /api/v1/pcbs/bulk` -> `pcbController.createBulkPCBs`
  - [x] Apply authentication middleware to all routes [Source: backend-architecture.md#358]
  - [x] Apply role-based authorization (Engineer, Admin roles only) [Source: backend-architecture.md#393-410]

- [x] **Task 7: Write Backend Unit Tests** (AC: 3, 4, 7)
  - [x] Test PCBService methods in `apps/api/tests/unit/services/pcb.service.test.ts` [Source: testing-strategy.md#26-35]
    - Test `getNextSerial()` returns correct format
    - Test `validateSerialFormat()` enforces 6-digit format
    - Test `checkSerialUniqueness()` detects duplicates
    - Test `registerPCB()` creates PCB with all required fields
  - [x] Test PCBRepository methods
    - Mock Prisma client for database calls
    - Test transaction handling in bulk operations
  - [x] Use Jest testing framework [Source: tech-stack.md#19]

- [x] **Task 8: Write Backend Integration Tests** (AC: 1, 2, 3, 4, 5, 6, 7)
  - [x] Test API endpoints in `apps/api/tests/integration/api/pcb.test.ts` [Source: testing-strategy.md#26-35]
    - Test GET /next-serial returns sequential numbers
    - Test POST /pcbs creates PCB successfully
    - Test POST /pcbs validates serial format
    - Test POST /pcbs rejects duplicate serials (409 status)
    - Test POST /pcbs/bulk creates multiple PCBs atomically
    - Test POST /pcbs/bulk rolls back on any validation failure
  - [x] Use test database fixtures for isolation [Source: testing-strategy.md#34]

## Frontend Tasks

- [x] **Task 9: Create Shared TypeScript Types** (AC: 2, 6)
  - [x] Define PCB types in `packages/shared/src/types/pcb.ts` [Source: coding-standards.md#4]
    - Import from data-models.md PCB interface [Source: data-models.md#79-92]
    - Export `PCB`, `PCBStatus`, `TestStatus` types
    - Create `CreatePCBRequest`, `CreatePCBBulkRequest` types
  - [x] Define API response types for PCB endpoints

- [x] **Task 10: Create PCB API Service** (AC: 1, 2, 3, 7)
  - [x] Implement `PCBService` in `apps/web/src/services/api/pcbService.ts` [Source: frontend-architecture.md#300-335]
    - `getNextSerial()`: Call GET /pcbs/next-serial
    - `createPCB(data)`: Call POST /pcbs
    - `createBulkPCBs(pcbArray)`: Call POST /pcbs/bulk
  - [x] Use axios apiClient with auth interceptors [Source: frontend-architecture.md#256-298]
  - [x] Handle API errors and show user-friendly notifications

- [x] **Task 11: Create Serial Assignment Component** (AC: 1, 2, 3, 4)
  - [x] Create `SerialAssignment.tsx` in `apps/web/src/components/pcb/` [Source: frontend-architecture.md#28-31]
    - Display next suggested serial number fetched from API
    - Provide input field for manual serial entry with validation
    - Show format hint: "6 digits, zero-padded (e.g., 000042)"
    - Validate format client-side using regex before submission
    - Display validation errors for format and uniqueness
  - [x] Add firmware version input field
  - [x] Add component selection dropdown (filter by category='PCB')
  - [x] Add "Flash & Register" button to submit
  - [x] Use React Hook Form for form state management [Source: tech-stack.md#37]
  - [x] Use Material-UI components for consistent UI [Source: tech-stack.md#9]

- [x] **Task 12: Create Bulk Serial Assignment Component** (AC: 5)
  - [x] Create `BulkSerialAssignment.tsx` in `apps/web/src/components/pcb/`
    - Display table with rows for batch entry
    - Auto-populate sequential serial numbers starting from next available
    - Allow manual override of any serial number
    - Show firmware version input (same for all or individual)
    - Validate all serials before submission
    - Display progress indicator during bulk registration
    - Show summary of successful/failed registrations
  - [x] Use Material-UI DataGrid for batch entry [Source: tech-stack.md#9]

- [x] **Task 13: Add PCB Flashing Interface to Inventory Section** (AC: 1, 2, 6)
  - [x] Create new page `apps/web/src/pages/Inventory/PCBFlashing/` [Source: frontend-architecture.md#218-220]
    - Integrate SerialAssignment component for single PCB
    - Integrate BulkSerialAssignment component for batch operations
    - Add tab navigation to switch between single/bulk modes
    - Display recent PCB registrations list below form
  - [x] Add navigation link in main inventory menu
  - [x] Use ProductionLayout for page structure [Source: frontend-architecture.md#210]

- [x] **Task 14: Add Client-Side Validation** (AC: 3, 4)
  - [x] Create validation utilities in `apps/web/src/utils/validation.ts`
    - `validatePCBSerial(serial)`: Check 6-digit format
    - `formatPCBSerial(input)`: Auto-pad zeros if user enters < 6 digits
  - [x] Use Zod schemas from shared package for form validation [Source: tech-stack.md#40]
  - [x] Display real-time validation feedback as user types

- [x] **Task 15: Write Frontend Unit Tests** (AC: 1, 2, 4)
  - [x] Test SerialAssignment component in `apps/web/tests/unit/components/pcb/SerialAssignment.test.tsx` [Source: testing-strategy.md#14-23]
    - 30+ tests covering component rendering, validation, form submission, error handling
    - Tests auto-suggested serial, manual entry, API integration
  - [x] Test BulkSerialAssignment component in `apps/web/tests/unit/components/pcb/BulkSerialAssignment.test.tsx`
    - 25+ tests covering batch generation, sequential serials, validation
  - [x] Test validation utilities in `apps/web/tests/unit/utils/validation.test.ts`
    - 17 tests ✅ PASSING - validates validatePCBSerial(), formatPCBSerial(), getPCBSerialError()
  - [x] Test usePCB hooks in `apps/web/tests/unit/hooks/usePCB.test.ts`
    - 15 tests covering useNextSerial(), useCreatePCB(), useBulkCreatePCBs()
  - [x] Use Vitest testing framework [Source: tech-stack.md#18]

- [x] **Task 16: Write Frontend Integration Tests** (AC: 1, 2, 3, 5, 6)
  - [x] Test PCB flashing workflow in `apps/web/tests/integration/PCBFlashing.test.tsx` [Source: testing-strategy.md#14-23]
    - Test fetching next serial number on page load ✅
    - Test creating PCB with suggested serial ✅
    - Test creating PCB with manual serial ✅
    - Test validation prevents duplicate serials ✅
    - Test bulk PCB creation workflow ✅
    - 12+ comprehensive integration tests created
  - [x] Mock API responses using vi.mock (Vitest mocking)
