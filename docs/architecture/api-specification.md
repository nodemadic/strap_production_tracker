# API Specification

## REST API Specification

```yaml
openapi: 3.0.0
info:
  title: Strap Production Tracker API
  version: 1.0.0
  description: RESTful API for production tracking, inventory management, and workflow orchestration
servers:
  - url: https://api.straptracker.com/v1
    description: Production server
  - url: http://localhost:3000/api/v1
    description: Local development server

components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
      bearerFormat: JWT

  schemas:
    Error:
      type: object
      properties:
        error:
          type: object
          properties:
            code:
              type: string
            message:
              type: string
            details:
              type: object
            timestamp:
              type: string
              format: date-time
            requestId:
              type: string

    Component:
      type: object
      properties:
        id:
          type: string
          format: uuid
        sku:
          type: string
        name:
          type: string
        category:
          type: string
          enum: [PCB, Resistor, Capacitor, IC, Connector, Enclosure, Cable, Battery, Sensor, LED, Other]
        subCategory:
          type: string
        description:
          type: string
        unitOfMeasure:
          type: string
        currentStock:
          type: number
        reorderThreshold:
          type: number
        unitCost:
          type: number
        isActive:
          type: boolean
        metadata:
          type: object
        createdAt:
          type: string
          format: date-time
        updatedAt:
          type: string
          format: date-time

    PCB:
      type: object
      properties:
        id:
          type: string
          format: uuid
        serialNumber:
          type: string
        state:
          type: string
          enum: [Unflashed, Flashed, Testing, Production, Finished, Quarantined, Scrapped]
        currentStrapId:
          type: string
          format: uuid
        quarantineReason:
          type: string
        quarantinedAt:
          type: string
          format: date-time
        createdAt:
          type: string
          format: date-time
        updatedAt:
          type: string
          format: date-time

    WorkflowStep:
      type: object
      properties:
        id:
          type: string
        order:
          type: integer
        name:
          type: string
        type:
          type: string
          enum: [Manual, ResourceConsumption, QualityGate, PCBAssignment]
        requiredComponents:
          type: array
          items:
            type: object
            properties:
              componentId:
                type: string
                format: uuid
              quantity:
                oneOf:
                  - type: number
                  - type: string
              consumeOnComplete:
                type: boolean
        conditionalComponents:
          type: array
          items:
            type: object
            properties:
              condition:
                type: string
              componentId:
                type: string
                format: uuid
              quantity:
                oneOf:
                  - type: number
                  - type: string
              consumeOnComplete:
                type: boolean
        estimatedDuration:
          type: number
        instructions:
          type: string
        validationRules:
          type: object

    Workflow:
      type: object
      properties:
        id:
          type: string
          format: uuid
        name:
          type: string
        productLine:
          type: string
          enum: [Respiration, Blast, Internal]
        description:
          type: string
        documentation:
          type: string
        tags:
          type: array
          items:
            type: string
        steps:
          type: array
          items:
            $ref: '#/components/schemas/WorkflowStep'
        isDefault:
          type: boolean
        sizeConfiguration:
          type: object
          properties:
            option:
              type: string
              enum: [NO_SIZES, STANDARD, EXTENDED, CUSTOM]
            customSizes:
              type: array
              items:
                type: string
        version:
          type: integer
        status:
          type: string
          enum: [Draft, Published, Archived]
        createdBy:
          type: string
          format: uuid
        createdAt:
          type: string
          format: date-time
        updatedAt:
          type: string
          format: date-time

    Strap:
      type: object
      properties:
        id:
          type: string
          format: uuid
        uid:
          type: string
        workflowId:
          type: string
          format: uuid
        orderId:
          type: string
          format: uuid
        currentStep:
          type: integer
        status:
          type: string
          enum: [Queued, InProgress, Blocked, Testing, Complete, Scrapped]
        priority:
          type: string
          enum: [Low, Normal, High, Urgent]
        size:
          type: string
          enum: [S, M, L, N/A]
        assignedPCBId:
          type: string
          format: uuid
        assignedTo:
          type: string
          format: uuid
        productionNotes:
          type: string
        scrapReason:
          type: string
        completedAt:
          type: string
          format: date-time
        createdAt:
          type: string
          format: date-time
        updatedAt:
          type: string
          format: date-time

    Order:
      type: object
      properties:
        id:
          type: string
          format: uuid
        orderNumber:
          type: string
        customerName:
          type: string
        status:
          type: string
          enum: [Draft, Pending, InProduction, Completed, Cancelled]
        items:
          type: array
          items:
            type: object
            properties:
              productLine:
                type: string
              workflowId:
                type: string
                format: uuid
              quantity:
                type: integer
              size:
                type: string
        deliveryDate:
          type: string
          format: date
        notes:
          type: string
        createdAt:
          type: string
          format: date-time
        updatedAt:
          type: string
          format: date-time

    CompatibilityRule:
      type: object
      properties:
        id:
          type: string
          format: uuid
        componentAId:
          type: string
          format: uuid
        componentBId:
          type: string
          format: uuid
        compatible:
          type: boolean
        reason:
          type: string
        metadata:
          type: object
        createdBy:
          type: string
          format: uuid
        createdAt:
          type: string
          format: date-time

    StandingInventoryItem:
      type: object
      properties:
        id:
          type: string
          format: uuid
        workflowId:
          type: string
          format: uuid
        size:
          type: string
        targetCount:
          type: integer
        currentCount:
          type: integer
        inProductionCount:
          type: integer
        isActive:
          type: boolean
        createdAt:
          type: string
          format: date-time
        updatedAt:
          type: string
          format: date-time

    ProductLine:
      type: object
      properties:
        id:
          type: string
          format: uuid
        name:
          type: string
          description: Unique product line name (e.g., "Respiration", "Canine Respiration")
        code:
          type: string
          maxLength: 10
          description: Short code for UID generation (e.g., "RESP", "CANINE")
        sizeOption:
          type: string
          enum: [STANDARD, ONE_SIZE]
        availableSizes:
          type: array
          items:
            type: string
          description: Available sizes when sizeOption is STANDARD (e.g., ["S", "M", "L"])
        description:
          type: string
        isActive:
          type: boolean
        metadata:
          type: object
        createdAt:
          type: string
          format: date-time
        updatedAt:
          type: string
          format: date-time

    StrapSignOutLog:
      type: object
      properties:
        id:
          type: string
          format: uuid
        strapUid:
          type: string
        action:
          type: string
          enum: [SIGN_OUT, SIGN_IN]
        performedBy:
          type: string
          format: uuid
        performedAt:
          type: string
          format: date-time
        reason:
          type: string
        expectedReturn:
          type: string
          format: date
        notes:
          type: string

security:
  - bearerAuth: []

paths:
  # ============================================================================
  # HEALTH & STATUS
  # ============================================================================

  /health:
    get:
      tags: [Health]
      summary: Health check endpoint
      security: []
      responses:
        200:
          description: Service is healthy
          content:
            application/json:
              schema:
                type: object
                properties:
                  status:
                    type: string
                  timestamp:
                    type: string
                  version:
                    type: string
                  service:
                    type: string
        503:
          description: Service is unhealthy

  # ============================================================================
  # AUTHENTICATION
  # ============================================================================

  /auth/login:
    post:
      tags: [Authentication]
      summary: Authenticate user and receive JWT token
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - email
                - password
              properties:
                email:
                  type: string
                  format: email
                password:
                  type: string
      responses:
        200:
          description: Authentication successful
          content:
            application/json:
              schema:
                type: object
                properties:
                  token:
                    type: string
                  user:
                    type: object
        401:
          description: Invalid credentials

  /auth/refresh:
    post:
      tags: [Authentication]
      summary: Refresh access token
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                refreshToken:
                  type: string
      responses:
        200:
          description: Token refreshed successfully
        401:
          description: Invalid refresh token

  /auth/logout:
    post:
      tags: [Authentication]
      summary: User logout
      security: []
      responses:
        200:
          description: Logout successful

  /auth/me:
    get:
      tags: [Authentication]
      summary: Get current authenticated user
      responses:
        200:
          description: Current user details
          content:
            application/json:
              schema:
                type: object
                properties:
                  id:
                    type: string
                    format: uuid
                  email:
                    type: string
                  name:
                    type: string
                  role:
                    type: string
                    enum: [Technician, Engineer, OrderManagement, Admin]
        401:
          description: Not authenticated

  # ============================================================================
  # COMPONENTS
  # ============================================================================

  /components:
    get:
      tags: [Components]
      summary: List all components with filtering and pagination
      parameters:
        - name: page
          in: query
          schema:
            type: integer
        - name: limit
          in: query
          schema:
            type: integer
        - name: category
          in: query
          schema:
            type: string
            enum: [PCB, Resistor, Capacitor, IC, Connector, Enclosure, Cable, Battery, Sensor, LED, Other]
        - name: subCategory
          in: query
          schema:
            type: string
        - name: search
          in: query
          schema:
            type: string
        - name: sortBy
          in: query
          schema:
            type: string
            enum: [name, sku, category, currentStock]
        - name: sortOrder
          in: query
          schema:
            type: string
            enum: [asc, desc]
        - name: lowStock
          in: query
          schema:
            type: boolean
        - name: includeInactive
          in: query
          schema:
            type: boolean
      responses:
        200:
          description: Component list with pagination
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/Component'
                  pagination:
                    type: object
                    properties:
                      total:
                        type: integer
                      page:
                        type: integer
                      limit:
                        type: integer

    post:
      tags: [Components]
      summary: Create new component (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - sku
                - name
                - category
                - unitOfMeasure
              properties:
                sku:
                  type: string
                  maxLength: 100
                name:
                  type: string
                  maxLength: 255
                category:
                  type: string
                  enum: [PCB, Resistor, Capacitor, IC, Connector, Enclosure, Cable, Battery, Sensor, LED, Other]
                subCategory:
                  type: string
                  maxLength: 100
                description:
                  type: string
                unitOfMeasure:
                  type: string
                  maxLength: 50
                  default: ea
                reorderThreshold:
                  type: integer
                  minimum: 0
                  default: 10
                currentStock:
                  type: integer
                  minimum: 0
                  default: 0
                unitCost:
                  type: number
                  minimum: 0
                metadata:
                  type: object
      responses:
        201:
          description: Component created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Component'
        400:
          description: Validation error

  /components/{id}:
    get:
      tags: [Components]
      summary: Get single component by ID
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Component details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Component'
        404:
          description: Component not found

    put:
      tags: [Components]
      summary: Update component (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                sku:
                  type: string
                name:
                  type: string
                category:
                  type: string
                subCategory:
                  type: string
                description:
                  type: string
                unitOfMeasure:
                  type: string
                reorderThreshold:
                  type: integer
                currentStock:
                  type: integer
                unitCost:
                  type: number
                isActive:
                  type: boolean
                metadata:
                  type: object
      responses:
        200:
          description: Component updated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Component'
        404:
          description: Component not found

    delete:
      tags: [Components]
      summary: Soft delete component (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Component deleted
        404:
          description: Component not found

  /components/bulk-import:
    post:
      tags: [Components]
      summary: Bulk import components from CSV/JSON (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                components:
                  type: array
                  items:
                    type: object
                    required:
                      - sku
                      - name
                      - category
                      - unitOfMeasure
                    properties:
                      sku:
                        type: string
                      name:
                        type: string
                      category:
                        type: string
                      subCategory:
                        type: string
                      description:
                        type: string
                      unitOfMeasure:
                        type: string
                      reorderThreshold:
                        oneOf:
                          - type: number
                          - type: string
                      currentStock:
                        oneOf:
                          - type: number
                          - type: string
                      unitCost:
                        oneOf:
                          - type: number
                          - type: string
      responses:
        201:
          description: Components imported successfully
          content:
            application/json:
              schema:
                type: object
                properties:
                  imported:
                    type: integer
                  skipped:
                    type: integer
                  errors:
                    type: array
                    items:
                      type: object

  # ============================================================================
  # INVENTORY MANAGEMENT
  # ============================================================================

  /components/{id}/adjust:
    post:
      tags: [Inventory]
      summary: Manually adjust component inventory (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - quantity
                - reason
              properties:
                quantity:
                  type: integer
                reason:
                  type: string
                notes:
                  type: string
      responses:
        200:
          description: Inventory adjusted successfully
        404:
          description: Component not found

  /inventory/bulk-adjust:
    post:
      tags: [Inventory]
      summary: Bulk adjust inventory for multiple components (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                adjustments:
                  type: array
                  items:
                    type: object
                    properties:
                      componentId:
                        type: string
                        format: uuid
                      quantity:
                        type: integer
                      reason:
                        type: string
      responses:
        200:
          description: Bulk adjustments completed
          content:
            application/json:
              schema:
                type: object
                properties:
                  adjusted:
                    type: integer
                  failed:
                    type: integer

  /inventory/snapshot:
    post:
      tags: [Inventory]
      summary: Create inventory snapshot (Engineer, Admin only)
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                description:
                  type: string
      responses:
        201:
          description: Snapshot created successfully

  /inventory/adjustments:
    get:
      tags: [Inventory]
      summary: Get inventory adjustment history
      parameters:
        - name: componentId
          in: query
          schema:
            type: string
            format: uuid
        - name: startDate
          in: query
          schema:
            type: string
            format: date
        - name: endDate
          in: query
          schema:
            type: string
            format: date
      responses:
        200:
          description: Adjustment history
          content:
            application/json:
              schema:
                type: array
                items:
                  type: object

  /inventory/levels:
    get:
      tags: [Inventory]
      summary: Get current inventory levels for all components
      responses:
        200:
          description: Inventory levels
          content:
            application/json:
              schema:
                type: array
                items:
                  type: object
                  properties:
                    componentId:
                      type: string
                      format: uuid
                    currentStock:
                      type: number
                    reorderThreshold:
                      type: number
                    needsReorder:
                      type: boolean

  # ============================================================================
  # PCB MANAGEMENT
  # ============================================================================

  /pcbs:
    get:
      tags: [PCBs]
      summary: Query PCBs by state with filtering
      parameters:
        - name: state
          in: query
          schema:
            type: string
            enum: [Unflashed, Flashed, Testing, Production, Finished, Quarantined, Scrapped]
        - name: page
          in: query
          schema:
            type: integer
        - name: limit
          in: query
          schema:
            type: integer
      responses:
        200:
          description: PCB list
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/PCB'
                  pagination:
                    type: object

    post:
      tags: [PCBs]
      summary: Register single PCB after flashing (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                serialNumber:
                  type: string
      responses:
        201:
          description: PCB registered successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/PCB'

  /pcbs/next-serial:
    get:
      tags: [PCBs]
      summary: Get next available PCB serial number
      responses:
        200:
          description: Next serial number
          content:
            application/json:
              schema:
                type: object
                properties:
                  serialNumber:
                    type: string

  /pcbs/available:
    get:
      tags: [PCBs]
      summary: Get available PCBs for assignment (state=Flashed)
      responses:
        200:
          description: List of available PCBs
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/PCB'

  /pcbs/bulk:
    post:
      tags: [PCBs]
      summary: Register multiple PCBs in batch (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                count:
                  type: integer
                  minimum: 1
                startingSerial:
                  type: string
      responses:
        201:
          description: PCBs registered in batch
          content:
            application/json:
              schema:
                type: object
                properties:
                  created:
                    type: integer
                  pcbs:
                    type: array
                    items:
                      $ref: '#/components/schemas/PCB'

  /pcbs/{id}/transition:
    post:
      tags: [PCBs]
      summary: Transition PCB state (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - toState
              properties:
                toState:
                  type: string
                  enum: [Unflashed, Flashed, Testing, Production, Finished, Quarantined, Scrapped]
                reason:
                  type: string
      responses:
        200:
          description: PCB state transitioned successfully
        400:
          description: Invalid state transition

  /pcbs/bulk-transition:
    post:
      tags: [PCBs]
      summary: Bulk state transition for multiple PCBs (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                pcbIds:
                  type: array
                  items:
                    type: string
                    format: uuid
                toState:
                  type: string
                reason:
                  type: string
      responses:
        200:
          description: Bulk transition completed
          content:
            application/json:
              schema:
                type: object
                properties:
                  transitioned:
                    type: integer
                  failed:
                    type: integer

  /pcbs/{id}/history:
    get:
      tags: [PCBs]
      summary: Get PCB lifecycle history
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: PCB history
          content:
            application/json:
              schema:
                type: array
                items:
                  type: object
                  properties:
                    timestamp:
                      type: string
                      format: date-time
                    fromState:
                      type: string
                    toState:
                      type: string
                    reason:
                      type: string
                    performedBy:
                      type: string
                      format: uuid

  /pcbs/{id}/quarantine:
    post:
      tags: [PCBs]
      summary: Quarantine a PCB (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - reason
              properties:
                reason:
                  type: string
      responses:
        200:
          description: PCB quarantined successfully

  /pcbs/quarantined:
    get:
      tags: [PCBs]
      summary: Search quarantined PCBs
      parameters:
        - name: page
          in: query
          schema:
            type: integer
        - name: limit
          in: query
          schema:
            type: integer
      responses:
        200:
          description: Quarantined PCBs list
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/PCB'
                  pagination:
                    type: object

  /pcbs/{id}/warnings:
    get:
      tags: [PCBs]
      summary: Get PCB reuse warnings
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: PCB warnings
          content:
            application/json:
              schema:
                type: object
                properties:
                  warnings:
                    type: array
                    items:
                      type: string
                  canReuse:
                    type: boolean

  # ============================================================================
  # WORKFLOWS
  # ============================================================================

  /workflows:
    get:
      tags: [Workflows]
      summary: List all workflows with filtering
      parameters:
        - name: productLine
          in: query
          schema:
            type: string
            enum: [Respiration, Blast, Internal]
        - name: status
          in: query
          schema:
            type: string
            enum: [Draft, Published, Archived]
        - name: search
          in: query
          schema:
            type: string
      responses:
        200:
          description: Workflow list
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Workflow'

    post:
      tags: [Workflows]
      summary: Create new workflow (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - name
                - productLine
                - steps
              properties:
                name:
                  type: string
                productLine:
                  type: string
                  enum: [Respiration, Blast, Internal]
                description:
                  type: string
                documentation:
                  type: string
                tags:
                  type: array
                  items:
                    type: string
                steps:
                  type: array
                  items:
                    $ref: '#/components/schemas/WorkflowStep'
                isDefault:
                  type: boolean
                sizeConfiguration:
                  type: object
      responses:
        201:
          description: Workflow created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Workflow'

  /workflows/{id}:
    get:
      tags: [Workflows]
      summary: Get single workflow by ID
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Workflow details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Workflow'
        404:
          description: Workflow not found

    put:
      tags: [Workflows]
      summary: Update workflow (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                name:
                  type: string
                productLine:
                  type: string
                description:
                  type: string
                documentation:
                  type: string
                tags:
                  type: array
                  items:
                    type: string
                steps:
                  type: array
                  items:
                    $ref: '#/components/schemas/WorkflowStep'
                sizeConfiguration:
                  type: object
      responses:
        200:
          description: Workflow updated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Workflow'

    delete:
      tags: [Workflows]
      summary: Soft delete workflow (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Workflow deleted
        404:
          description: Workflow not found

  /workflows/library:
    get:
      tags: [Workflows]
      summary: Get workflow library with filtering (Engineer, Admin only)
      parameters:
        - name: productLine
          in: query
          schema:
            type: string
        - name: status
          in: query
          schema:
            type: string
        - name: tags
          in: query
          schema:
            type: array
            items:
              type: string
      responses:
        200:
          description: Workflow library
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Workflow'

  /workflows/import:
    post:
      tags: [Workflows]
      summary: Import workflow from JSON (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
      responses:
        201:
          description: Workflow imported successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Workflow'

  /workflows/search:
    post:
      tags: [Workflows]
      summary: Search workflows by component (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                componentId:
                  type: string
                  format: uuid
      responses:
        200:
          description: Workflows using the component
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Workflow'

  /workflows/validate:
    post:
      tags: [Workflows]
      summary: Stateless workflow validation (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                steps:
                  type: array
                  items:
                    $ref: '#/components/schemas/WorkflowStep'
      responses:
        200:
          description: Validation results
          content:
            application/json:
              schema:
                type: object
                properties:
                  valid:
                    type: boolean
                  errors:
                    type: array
                    items:
                      type: object

  /workflows/{id}/autosave:
    patch:
      tags: [Workflows]
      summary: Auto-save workflow (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
      responses:
        200:
          description: Workflow auto-saved

  /workflows/{id}/archive:
    patch:
      tags: [Workflows]
      summary: Archive workflow (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Workflow archived successfully

  /workflows/{id}/duplicate:
    post:
      tags: [Workflows]
      summary: Duplicate workflow (Engineer, Admin only)
      description: Creates a copy of an existing workflow as a new Draft with version 1. Use this to create variations of existing workflows (e.g., copy "Respiration" to create "Canine Respiration").
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - name
              properties:
                name:
                  type: string
                  description: Name for the new workflow
                productLineId:
                  type: string
                  format: uuid
                  description: Optional product line assignment (defaults to source workflow's product line)
      responses:
        201:
          description: Workflow copied successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Workflow'
        400:
          description: Validation error (duplicate name)
        404:
          description: Source workflow not found

  /workflows/{id}/copy:
    post:
      tags: [Workflows]
      summary: Copy workflow as template (Engineer, Admin only)
      description: Alias for /duplicate. Creates a copy of an existing workflow including all steps, resource consumption rules, and configuration.
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - name
              properties:
                name:
                  type: string
                productLineId:
                  type: string
                  format: uuid
      responses:
        201:
          description: Workflow copied
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Workflow'

  /workflows/{id}/publish:
    post:
      tags: [Workflows]
      summary: Publish workflow (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Workflow published successfully

  /workflows/{id}/test:
    post:
      tags: [Workflows]
      summary: Test workflow execution (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                testData:
                  type: object
      responses:
        200:
          description: Test results
          content:
            application/json:
              schema:
                type: object
                properties:
                  success:
                    type: boolean
                  errors:
                    type: array

  /workflows/{id}/validate:
    post:
      tags: [Workflows]
      summary: Validate workflow structure (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Validation results
          content:
            application/json:
              schema:
                type: object
                properties:
                  valid:
                    type: boolean
                  errors:
                    type: array

  /workflows/{id}/preview-consumption:
    post:
      tags: [Workflows]
      summary: Preview resource consumption for workflow execution
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                quantity:
                  type: integer
                size:
                  type: string
      responses:
        200:
          description: Consumption preview
          content:
            application/json:
              schema:
                type: object
                properties:
                  components:
                    type: array
                    items:
                      type: object

  /workflows/{id}/validate-resources:
    post:
      tags: [Workflows]
      summary: Validate resources for bulk production
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                quantity:
                  type: integer
      responses:
        200:
          description: Resource validation results
          content:
            application/json:
              schema:
                type: object
                properties:
                  sufficient:
                    type: boolean
                  shortages:
                    type: array

  /workflows/{id}/dry-run:
    post:
      tags: [Workflows]
      summary: Dry-run workflow execution (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        content:
          application/json:
            schema:
              type: object
      responses:
        200:
          description: Dry-run results
          content:
            application/json:
              schema:
                type: object

  /workflows/{id}/generate-test-data:
    post:
      tags: [Workflows]
      summary: Generate test data for workflow (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Test data generated
          content:
            application/json:
              schema:
                type: object

  /workflows/{id}/rollback/{version}:
    post:
      tags: [Workflows]
      summary: Rollback workflow to specific version (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
        - name: version
          in: path
          required: true
          schema:
            type: integer
      responses:
        200:
          description: Workflow rolled back successfully

  /workflows/{id}/versions:
    get:
      tags: [Workflows]
      summary: Get workflow version history (Engineer, Admin only)
      description: Returns all versions of a workflow by name, showing version numbers, status, and change dates.
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Version history
          content:
            application/json:
              schema:
                type: array
                items:
                  type: object
                  properties:
                    id:
                      type: string
                      format: uuid
                    version:
                      type: integer
                    status:
                      type: string
                      enum: [Draft, Published, Archived]
                    createdAt:
                      type: string
                      format: date-time
                    updatedAt:
                      type: string
                      format: date-time
                    updatedBy:
                      type: string
                      format: uuid
                    description:
                      type: string

  /workflows/{id}/compare/{otherId}:
    get:
      tags: [Workflows]
      summary: Compare two workflow versions (Engineer, Admin only)
      description: Returns a side-by-side comparison of two workflow versions highlighting differences.
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
          description: First workflow version ID
        - name: otherId
          in: path
          required: true
          schema:
            type: string
            format: uuid
          description: Second workflow version ID to compare
      responses:
        200:
          description: Workflow comparison
          content:
            application/json:
              schema:
                type: object
                properties:
                  workflow1:
                    type: object
                    properties:
                      id:
                        type: string
                      name:
                        type: string
                      version:
                        type: integer
                  workflow2:
                    type: object
                    properties:
                      id:
                        type: string
                      name:
                        type: string
                      version:
                        type: integer
                  differences:
                    type: array
                    items:
                      type: object
                      properties:
                        field:
                          type: string
                        changeType:
                          type: string
                          enum: [added, removed, modified]
                        workflow1Value:
                          type: object
                        workflow2Value:
                          type: object
        404:
          description: One or both workflows not found

  /workflows/{id}/consumption-report:
    get:
      tags: [Workflows]
      summary: Get consumption report for workflow
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Consumption report
          content:
            application/json:
              schema:
                type: object

  /workflows/{id}/validation-history:
    get:
      tags: [Workflows]
      summary: Get validation history for workflow
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Validation history
          content:
            application/json:
              schema:
                type: array
                items:
                  type: object

  /workflows/{id}/export:
    get:
      tags: [Workflows]
      summary: Export workflow as JSON (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Workflow JSON export
          content:
            application/json:
              schema:
                type: object

  /workflows/{id}/analytics:
    get:
      tags: [Workflows]
      summary: Get workflow analytics (Engineer, Admin only)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Workflow analytics
          content:
            application/json:
              schema:
                type: object
                properties:
                  usageCount:
                    type: integer
                  avgDuration:
                    type: number
                  successRate:
                    type: number

  # ============================================================================
  # STRAPS (PRODUCTION)
  # ============================================================================

  /straps:
    post:
      tags: [Straps]
      summary: Create new strap (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - workflowId
              properties:
                workflowId:
                  type: string
                  format: uuid
                orderId:
                  type: string
                  format: uuid
                priority:
                  type: string
                  enum: [Low, Normal, High, Urgent]
                productionNotes:
                  type: string
                  maxLength: 1000
                size:
                  type: string
                  enum: [S, M, L, N/A]
      responses:
        201:
          description: Strap created successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Strap'

  /straps/batch:
    post:
      tags: [Straps]
      summary: Create multiple straps in batch (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - workflowId
                - quantity
              properties:
                workflowId:
                  type: string
                  format: uuid
                quantity:
                  type: integer
                  minimum: 1
                orderId:
                  type: string
                  format: uuid
                priority:
                  type: string
                  enum: [Low, Normal, High, Urgent]
                sizes:
                  type: array
                  items:
                    type: string
                    enum: [S, M, L, N/A]
      responses:
        201:
          description: Batch straps created
          content:
            application/json:
              schema:
                type: object
                properties:
                  created:
                    type: integer
                  straps:
                    type: array
                    items:
                      $ref: '#/components/schemas/Strap'

  /straps/batch/assign-pcbs:
    post:
      tags: [Straps]
      summary: Bulk assign PCBs to multiple straps (Technician, Engineer, Admin)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                assignments:
                  type: array
                  items:
                    type: object
                    properties:
                      strapUid:
                        type: string
                      pcbId:
                        type: string
                        format: uuid
      responses:
        200:
          description: Bulk PCB assignment completed
          content:
            application/json:
              schema:
                type: object
                properties:
                  assigned:
                    type: integer
                  failed:
                    type: integer

  /straps/bulk-scrap:
    post:
      tags: [Straps]
      summary: Bulk scrap multiple straps (Engineer, Admin only)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                strapUids:
                  type: array
                  items:
                    type: string
                reason:
                  type: string
                salvageOperations:
                  type: array
                  items:
                    type: object
      responses:
        200:
          description: Bulk scrap completed
          content:
            application/json:
              schema:
                type: object
                properties:
                  scrapped:
                    type: integer
                  failed:
                    type: integer

  /straps/finished:
    get:
      tags: [Straps]
      summary: Get finished inventory with filtering
      parameters:
        - name: workflowId
          in: query
          schema:
            type: string
            format: uuid
        - name: size
          in: query
          schema:
            type: string
            enum: [S, M, L, N/A]
        - name: allocated
          in: query
          schema:
            type: boolean
      responses:
        200:
          description: Finished inventory
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Strap'

  /straps/kanban/{workflowId}:
    get:
      tags: [Straps]
      summary: Get kanban board data for workflow
      parameters:
        - name: workflowId
          in: path
          required: true
          schema:
            type: string
            format: uuid
        - name: productLine
          in: query
          schema:
            type: string
            enum: [Respiration, Blast, Internal]
        - name: status
          in: query
          schema:
            type: array
            items:
              type: string
              enum: [Queued, InProgress, Blocked, Testing, Complete, Scrapped]
        - name: priority
          in: query
          schema:
            type: array
            items:
              type: string
              enum: [Low, Normal, High, Urgent]
        - name: size
          in: query
          schema:
            type: string
            enum: [S, M, L]
      responses:
        200:
          description: Kanban board data
          content:
            application/json:
              schema:
                type: object
                properties:
                  workflow:
                    $ref: '#/components/schemas/Workflow'
                  steps:
                    type: array
                    items:
                      type: object
                      properties:
                        stepOrder:
                          type: integer
                        stepName:
                          type: string
                        straps:
                          type: array
                          items:
                            $ref: '#/components/schemas/Strap'

  /straps/{uid}/move:
    post:
      tags: [Straps]
      summary: Move strap to different workflow step (Technician, Engineer, Admin)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - toStep
              properties:
                toStep:
                  type: integer
                  minimum: 0
                notes:
                  type: string
                  maxLength: 500
      responses:
        200:
          description: Strap moved successfully

  /straps/{uid}/assign-pcb:
    post:
      tags: [Straps]
      summary: Assign PCB to strap at PCBAssignment step (Technician, Engineer, Admin)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - pcbId
              properties:
                pcbId:
                  type: string
                  format: uuid
      responses:
        200:
          description: PCB assigned successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Strap'

  /straps/{uid}/complete-step:
    post:
      tags: [Straps]
      summary: Complete current step with automatic resource consumption (Technician, Engineer, Admin)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                notes:
                  type: string
                  maxLength: 500
                consumptionOverrides:
                  type: object
                  additionalProperties:
                    type: integer
      responses:
        200:
          description: Step completed successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Strap'

  /straps/{uid}/block:
    post:
      tags: [Straps]
      summary: Block strap with reason (Technician, Engineer, Admin)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - reason
              properties:
                reason:
                  type: string
                  maxLength: 500
      responses:
        200:
          description: Strap blocked successfully

  /straps/{uid}/unblock:
    post:
      tags: [Straps]
      summary: Unblock strap (Technician, Engineer, Admin)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - notes
              properties:
                notes:
                  type: string
                  maxLength: 500
      responses:
        200:
          description: Strap unblocked successfully

  /straps/{uid}/skip-step:
    post:
      tags: [Straps]
      summary: Skip step (Engineer, Admin only)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - reason
              properties:
                reason:
                  type: string
                  maxLength: 500
      responses:
        200:
          description: Step skipped successfully

  /straps/{uid}/undo-step:
    post:
      tags: [Straps]
      summary: Undo last step within time window (Technician, Engineer, Admin)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                reason:
                  type: string
                  maxLength: 500
      responses:
        200:
          description: Step undone successfully

  /straps/{uid}/change-status:
    post:
      tags: [Straps]
      summary: Directly change strap status (Engineer, Admin only)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - status
              properties:
                status:
                  type: string
                  enum: [Queued, InProgress, Blocked, Testing, Complete, Scrapped]
                reason:
                  type: string
      responses:
        200:
          description: Status changed successfully

  /straps/{uid}/complete:
    post:
      tags: [Straps]
      summary: Complete strap production and add to finished inventory (Technician, Engineer, Admin)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - qualityCheckConfirmed
              properties:
                qualityCheckConfirmed:
                  type: boolean
                  enum: [true]
                verifiedBy:
                  type: string
                  format: uuid
                notes:
                  type: string
                  maxLength: 1000
      responses:
        200:
          description: Strap completed successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Strap'

  /straps/{uid}/quarantine:
    post:
      tags: [Straps]
      summary: Quarantine strap due to quality issues (Technician, Engineer, Admin)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - reason
              properties:
                reason:
                  type: string
      responses:
        200:
          description: Strap quarantined successfully

  /straps/{uid}/scrap:
    post:
      tags: [Straps]
      summary: Scrap strap with optional salvage operations (Engineer, Admin only)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - reason
              properties:
                reason:
                  type: string
                salvageOperations:
                  type: array
                  items:
                    type: object
                    properties:
                      componentId:
                        type: string
                        format: uuid
                      quantityRecovered:
                        type: integer
                recoverPCB:
                  type: boolean
      responses:
        200:
          description: Strap scrapped successfully

  /straps/{uid}/unscrap:
    post:
      tags: [Straps]
      summary: Reverse scrap operation within time window (Engineer, Admin only)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                reason:
                  type: string
      responses:
        200:
          description: Scrap operation reversed successfully

  /straps/{uid}/components:
    get:
      tags: [Straps]
      summary: Get component details for strap (used for kanban popup)
      description: Returns consumed and pre-allocated components for a strap, including PCB info if assigned.
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      responses:
        200:
          description: Component consumption details
          content:
            application/json:
              schema:
                type: object
                properties:
                  strapUid:
                    type: string
                  workflowName:
                    type: string
                  currentStep:
                    type: string
                  pcb:
                    type: object
                    properties:
                      serialNumber:
                        type: string
                      status:
                        type: string
                      assignedAt:
                        type: string
                        format: date-time
                  consumed:
                    type: array
                    items:
                      type: object
                      properties:
                        componentName:
                          type: string
                        quantity:
                          type: integer
                        consumedAt:
                          type: string
                          format: date-time
                        stepName:
                          type: string
                  preAllocated:
                    type: array
                    items:
                      type: object
                      properties:
                        componentName:
                          type: string
                        quantity:
                          type: integer
                        stepName:
                          type: string
        404:
          description: Strap not found

  # ============================================================================
  # STRAP SIGN-OUT
  # ============================================================================

  /straps/{uid}/sign-out:
    post:
      tags: [Strap Sign-Out]
      summary: Sign out a finished strap for testing (Engineer, Admin)
      description: Temporarily removes a completed strap from order allocation. Records borrower and reason.
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - reason
              properties:
                reason:
                  type: string
                  description: Reason for borrowing the strap
                expectedReturnDate:
                  type: string
                  format: date
                  description: Optional expected return date
      responses:
        200:
          description: Strap signed out successfully
          content:
            application/json:
              schema:
                type: object
                properties:
                  strapUid:
                    type: string
                  signedOutBy:
                    type: string
                  signedOutAt:
                    type: string
                    format: date-time
                  reason:
                    type: string
        400:
          description: Strap is not in completed status or already signed out
        403:
          description: Insufficient permissions (requires Engineer or Admin)
        404:
          description: Strap not found

  /straps/{uid}/sign-in:
    post:
      tags: [Strap Sign-Out]
      summary: Sign in a previously signed-out strap (Engineer, Admin)
      description: Returns a signed-out strap to available inventory. Engineers can sign in straps they borrowed; Admins can sign in any strap.
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                notes:
                  type: string
                  description: Optional notes about the return
      responses:
        200:
          description: Strap signed in successfully
          content:
            application/json:
              schema:
                type: object
                properties:
                  strapUid:
                    type: string
                  signedInAt:
                    type: string
                    format: date-time
        400:
          description: Strap is not currently signed out
        403:
          description: Not authorized to sign in this strap
        404:
          description: Strap not found

  /straps/{uid}/sign-out-history:
    get:
      tags: [Strap Sign-Out]
      summary: Get sign-out history for a strap (All roles)
      parameters:
        - name: uid
          in: path
          required: true
          schema:
            type: string
      responses:
        200:
          description: Sign-out history
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/StrapSignOutLog'
        404:
          description: Strap not found

  /straps/signed-out:
    get:
      tags: [Strap Sign-Out]
      summary: List all currently signed-out straps (All roles)
      description: Returns straps that are currently signed out for testing/borrowing.
      parameters:
        - name: engineerId
          in: query
          schema:
            type: string
            format: uuid
          description: Filter by engineer who signed out
        - name: fromDate
          in: query
          schema:
            type: string
            format: date
          description: Filter by sign-out date (from)
        - name: toDate
          in: query
          schema:
            type: string
            format: date
          description: Filter by sign-out date (to)
        - name: page
          in: query
          schema:
            type: integer
        - name: limit
          in: query
          schema:
            type: integer
      responses:
        200:
          description: List of signed-out straps
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      type: object
                      properties:
                        strapUid:
                          type: string
                        signedOutBy:
                          type: object
                          properties:
                            id:
                              type: string
                            name:
                              type: string
                        signedOutAt:
                          type: string
                          format: date-time
                        reason:
                          type: string
                        expectedReturnDate:
                          type: string
                          format: date
                  pagination:
                    type: object
                    properties:
                      total:
                        type: integer
                      page:
                        type: integer
                      limit:
                        type: integer

  # ============================================================================
  # STRAP SEARCH
  # ============================================================================

  /straps/search:
    post:
      tags: [Strap Search]
      summary: Search straps by component combinations and status (Engineer, Admin)
      description: |
        Advanced search for straps based on component filters and status.
        Supports pagination and returns straps matching ALL specified component IDs.
        Performance target: <1 second for 10,000 records.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                componentFilters:
                  type: array
                  items:
                    type: string
                    format: uuid
                  description: Array of component IDs - straps must contain ALL specified components
                statusFilters:
                  type: array
                  items:
                    type: string
                    enum: [Queued, InProgress, Blocked, Testing, Complete, Scrapped]
                  description: Filter by strap status (matches ANY of the specified statuses)
                limit:
                  type: integer
                  minimum: 1
                  maximum: 100
                  default: 50
                offset:
                  type: integer
                  minimum: 0
                  default: 0
      responses:
        200:
          description: Search results with pagination
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/Strap'
                  total:
                    type: integer
                    description: Total number of matching straps
                  limit:
                    type: integer
                  offset:
                    type: integer
        400:
          description: Invalid search parameters
        403:
          description: Insufficient permissions (requires Engineer or Admin role)

  /straps/search/export:
    post:
      tags: [Strap Search]
      summary: Export search results to CSV (Engineer, Admin)
      description: |
        Exports strap search results to CSV format for analysis.
        Uses same filter parameters as /straps/search endpoint.
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                componentFilters:
                  type: array
                  items:
                    type: string
                    format: uuid
                statusFilters:
                  type: array
                  items:
                    type: string
                    enum: [Queued, InProgress, Blocked, Testing, Complete, Scrapped]
      responses:
        200:
          description: CSV file download
          content:
            text/csv:
              schema:
                type: string
                format: binary
          headers:
            Content-Disposition:
              schema:
                type: string
              description: 'attachment; filename="strap-search-export.csv"'
        400:
          description: Invalid search parameters
        403:
          description: Insufficient permissions

  # ============================================================================
  # SAVED SEARCHES
  # ============================================================================

  /saved-searches:
    get:
      tags: [Saved Searches]
      summary: List user's saved searches (Engineer, Admin)
      description: Returns all saved searches belonging to the authenticated user
      responses:
        200:
          description: List of saved searches
          content:
            application/json:
              schema:
                type: array
                items:
                  type: object
                  properties:
                    id:
                      type: string
                      format: uuid
                    name:
                      type: string
                    filters:
                      type: object
                      properties:
                        componentFilters:
                          type: array
                          items:
                            type: string
                            format: uuid
                        statusFilters:
                          type: array
                          items:
                            type: string
                    createdAt:
                      type: string
                      format: date-time
                    updatedAt:
                      type: string
                      format: date-time
        401:
          description: Not authenticated

    post:
      tags: [Saved Searches]
      summary: Create a new saved search (Engineer, Admin)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - name
                - filters
              properties:
                name:
                  type: string
                  maxLength: 255
                  description: User-defined name for the search
                filters:
                  type: object
                  required:
                    - componentFilters
                  properties:
                    componentFilters:
                      type: array
                      items:
                        type: string
                        format: uuid
                    statusFilters:
                      type: array
                      items:
                        type: string
                        enum: [Queued, InProgress, Blocked, Testing, Complete, Scrapped]
      responses:
        201:
          description: Saved search created
          content:
            application/json:
              schema:
                type: object
                properties:
                  id:
                    type: string
                    format: uuid
                  name:
                    type: string
                  filters:
                    type: object
                  createdAt:
                    type: string
                    format: date-time
        400:
          description: Validation error (missing name or invalid filters)
        401:
          description: Not authenticated

  /saved-searches/{id}:
    get:
      tags: [Saved Searches]
      summary: Get a specific saved search (Engineer, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Saved search details
          content:
            application/json:
              schema:
                type: object
                properties:
                  id:
                    type: string
                    format: uuid
                  name:
                    type: string
                  filters:
                    type: object
                  createdAt:
                    type: string
                    format: date-time
                  updatedAt:
                    type: string
                    format: date-time
        404:
          description: Saved search not found
        403:
          description: Not authorized to access this saved search

    delete:
      tags: [Saved Searches]
      summary: Delete a saved search (Engineer, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Saved search deleted successfully
        404:
          description: Saved search not found
        403:
          description: Not authorized to delete this saved search

  # ============================================================================
  # ORDERS
  # ============================================================================

  /orders:
    get:
      tags: [Orders]
      summary: List orders with filtering (OrderManagement, Admin)
      parameters:
        - name: status
          in: query
          schema:
            type: string
            enum: [Draft, Pending, InProduction, Completed, Cancelled]
        - name: customerName
          in: query
          schema:
            type: string
        - name: startDate
          in: query
          schema:
            type: string
            format: date
        - name: endDate
          in: query
          schema:
            type: string
            format: date
      responses:
        200:
          description: Order list
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Order'

    post:
      tags: [Orders]
      summary: Create new order (OrderManagement, Admin)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - customerName
                - items
              properties:
                customerName:
                  type: string
                items:
                  type: array
                  items:
                    type: object
                    properties:
                      productLine:
                        type: string
                      workflowId:
                        type: string
                        format: uuid
                      quantity:
                        type: integer
                      size:
                        type: string
                deliveryDate:
                  type: string
                  format: date
                notes:
                  type: string
      responses:
        201:
          description: Order created successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Order'

  /orders/check-availability:
    post:
      tags: [Orders]
      summary: Check inventory availability for order items (OrderManagement, Admin)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                items:
                  type: array
                  items:
                    type: object
                    properties:
                      workflowId:
                        type: string
                        format: uuid
                      quantity:
                        type: integer
                      size:
                        type: string
      responses:
        200:
          description: Availability check results
          content:
            application/json:
              schema:
                type: object
                properties:
                  available:
                    type: boolean
                  items:
                    type: array
                    items:
                      type: object

  /orders/calculate-lead-time:
    post:
      tags: [Orders]
      summary: Calculate lead time for order items (OrderManagement, Admin)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                items:
                  type: array
                  items:
                    type: object
      responses:
        200:
          description: Lead time calculation
          content:
            application/json:
              schema:
                type: object
                properties:
                  estimatedLeadTime:
                    type: integer
                  breakdown:
                    type: array

  /orders/{id}:
    get:
      tags: [Orders]
      summary: Get order details (OrderManagement, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Order details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Order'
        404:
          description: Order not found

    put:
      tags: [Orders]
      summary: Update existing order (OrderManagement, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                customerName:
                  type: string
                items:
                  type: array
                deliveryDate:
                  type: string
                  format: date
                notes:
                  type: string
      responses:
        200:
          description: Order updated successfully
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Order'

    delete:
      tags: [Orders]
      summary: Cancel order (OrderManagement, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Order cancelled successfully

  # ============================================================================
  # PRODUCT LINES
  # ============================================================================

  /product-lines:
    get:
      tags: [Product Lines]
      summary: List all product lines with filtering (Engineer, Admin)
      parameters:
        - name: isActive
          in: query
          schema:
            type: boolean
        - name: search
          in: query
          schema:
            type: string
          description: Search by name
      responses:
        200:
          description: Product line list
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/ProductLine'

    post:
      tags: [Product Lines]
      summary: Create new product line (Engineer, Admin)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - name
                - code
                - sizeOption
              properties:
                name:
                  type: string
                  maxLength: 255
                code:
                  type: string
                  maxLength: 10
                  description: Short code for UID generation (uppercase)
                sizeOption:
                  type: string
                  enum: [STANDARD, ONE_SIZE]
                availableSizes:
                  type: array
                  items:
                    type: string
                  description: Required when sizeOption is STANDARD
                description:
                  type: string
                metadata:
                  type: object
      responses:
        201:
          description: Product line created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ProductLine'
        400:
          description: Validation error (duplicate name/code)

  /product-lines/{id}:
    get:
      tags: [Product Lines]
      summary: Get product line details (Engineer, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Product line details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ProductLine'
        404:
          description: Product line not found

    put:
      tags: [Product Lines]
      summary: Update product line (Engineer, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                name:
                  type: string
                code:
                  type: string
                sizeOption:
                  type: string
                  enum: [STANDARD, ONE_SIZE]
                availableSizes:
                  type: array
                  items:
                    type: string
                description:
                  type: string
                isActive:
                  type: boolean
                metadata:
                  type: object
      responses:
        200:
          description: Product line updated
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ProductLine'
        404:
          description: Product line not found

    delete:
      tags: [Product Lines]
      summary: Archive product line (Engineer, Admin)
      description: Soft deletes the product line. Fails if active workflows or straps exist.
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Product line archived
        400:
          description: Cannot delete - has active workflows or straps
        404:
          description: Product line not found

  /product-lines/{id}/workflows:
    get:
      tags: [Product Lines]
      summary: List workflows for product line (Engineer, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
        - name: status
          in: query
          schema:
            type: string
            enum: [Draft, Published, Archived]
      responses:
        200:
          description: Workflows for the product line
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Workflow'

  # ============================================================================
  # COMPATIBILITY
  # ============================================================================

  /compatibility:
    get:
      tags: [Compatibility]
      summary: List compatibility rules with filters
      parameters:
        - name: componentId
          in: query
          schema:
            type: string
            format: uuid
        - name: compatible
          in: query
          schema:
            type: boolean
      responses:
        200:
          description: Compatibility rules list
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/CompatibilityRule'

    post:
      tags: [Compatibility]
      summary: Create single compatibility rule (Engineer, Admin)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - componentAId
                - componentBId
                - compatible
              properties:
                componentAId:
                  type: string
                  format: uuid
                componentBId:
                  type: string
                  format: uuid
                compatible:
                  type: boolean
                reason:
                  type: string
                metadata:
                  type: object
      responses:
        201:
          description: Compatibility rule created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/CompatibilityRule'

  /compatibility/matrix:
    get:
      tags: [Compatibility]
      summary: Get compatibility matrix data
      parameters:
        - name: category
          in: query
          schema:
            type: string
      responses:
        200:
          description: Compatibility matrix
          content:
            application/json:
              schema:
                type: object

  /compatibility/check:
    post:
      tags: [Compatibility]
      summary: Check component set compatibility
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                componentIds:
                  type: array
                  items:
                    type: string
                    format: uuid
      responses:
        200:
          description: Compatibility check results
          content:
            application/json:
              schema:
                type: object
                properties:
                  compatible:
                    type: boolean
                  conflicts:
                    type: array
                    items:
                      type: object

  /compatibility/export:
    post:
      tags: [Compatibility]
      summary: Export compatibility rules
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                format:
                  type: string
                  enum: [json, csv]
      responses:
        200:
          description: Exported rules
          content:
            application/json:
              schema:
                type: object

  /compatibility/bulk:
    post:
      tags: [Compatibility]
      summary: Bulk create compatibility rules (Engineer, Admin)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                rules:
                  type: array
                  items:
                    type: object
      responses:
        201:
          description: Rules created in bulk
          content:
            application/json:
              schema:
                type: object
                properties:
                  created:
                    type: integer
                  failed:
                    type: integer

  /compatibility/import:
    post:
      tags: [Compatibility]
      summary: Import compatibility rules (Engineer, Admin)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
      responses:
        201:
          description: Rules imported successfully

  /compatibility/{id}:
    get:
      tags: [Compatibility]
      summary: Get single compatibility rule
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Compatibility rule details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/CompatibilityRule'

    put:
      tags: [Compatibility]
      summary: Update compatibility rule (Engineer, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                compatible:
                  type: boolean
                reason:
                  type: string
                metadata:
                  type: object
      responses:
        200:
          description: Rule updated successfully

    delete:
      tags: [Compatibility]
      summary: Delete compatibility rule (Engineer, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Rule deleted successfully

  # ============================================================================
  # STANDING INVENTORY
  # ============================================================================

  /standing-inventory:
    get:
      tags: [Standing Inventory]
      summary: Fetch all standing inventory items
      parameters:
        - name: workflowId
          in: query
          schema:
            type: string
            format: uuid
        - name: size
          in: query
          schema:
            type: string
      responses:
        200:
          description: Standing inventory items
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/StandingInventoryItem'

    post:
      tags: [Standing Inventory]
      summary: Create new inventory target (Engineer, Admin)
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - workflowId
                - targetCount
              properties:
                workflowId:
                  type: string
                  format: uuid
                size:
                  type: string
                targetCount:
                  type: integer
                  minimum: 0
      responses:
        201:
          description: Inventory target created
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/StandingInventoryItem'

  /standing-inventory/{id}:
    get:
      tags: [Standing Inventory]
      summary: Fetch specific inventory item
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Inventory item details
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/StandingInventoryItem'

    put:
      tags: [Standing Inventory]
      summary: Update inventory counts (Engineer, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                targetCount:
                  type: integer
                currentCount:
                  type: integer
      responses:
        200:
          description: Inventory updated successfully

    delete:
      tags: [Standing Inventory]
      summary: Deactivate inventory item (Engineer, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: Inventory item deactivated

  /standing-inventory/{id}/adjust:
    post:
      tags: [Standing Inventory]
      summary: Adjust inventory count (Engineer, Admin)
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required:
                - adjustment
              properties:
                adjustment:
                  type: integer
                reason:
                  type: string
      responses:
        200:
          description: Inventory adjusted successfully

  # ============================================================================
  # PRODUCTION METRICS
  # ============================================================================

  /production/metrics:
    get:
      tags: [Production]
      summary: Get production metrics for all workflows
      parameters:
        - name: workflowId
          in: query
          schema:
            type: string
            format: uuid
        - name: startDate
          in: query
          schema:
            type: string
            format: date
        - name: endDate
          in: query
          schema:
            type: string
            format: date
      responses:
        200:
          description: Production metrics
          content:
            application/json:
              schema:
                type: object
                properties:
                  totalProduced:
                    type: integer
                  avgCycleTime:
                    type: number
                  byWorkflow:
                    type: array

  /production/completed-inventory:
    get:
      tags: [Production]
      summary: Get completed inventory with filtering and pagination
      parameters:
        - name: workflowId
          in: query
          schema:
            type: string
            format: uuid
        - name: size
          in: query
          schema:
            type: string
        - name: page
          in: query
          schema:
            type: integer
        - name: limit
          in: query
          schema:
            type: integer
      responses:
        200:
          description: Completed inventory
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items:
                      $ref: '#/components/schemas/Strap'
                  pagination:
                    type: object

  # ============================================================================
  # USER PREFERENCES
  # ============================================================================

  /users/{id}/preferences:
    get:
      tags: [Users]
      summary: Retrieve user preferences
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      responses:
        200:
          description: User preferences
          content:
            application/json:
              schema:
                type: object
                properties:
                  defaultWorkflowId:
                    type: string
                    format: uuid
                  defaultView:
                    type: string
                  theme:
                    type: string
                  notifications:
                    type: object

    put:
      tags: [Users]
      summary: Update user preferences
      parameters:
        - name: id
          in: path
          required: true
          schema:
            type: string
            format: uuid
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                defaultWorkflowId:
                  type: string
                  format: uuid
                defaultView:
                  type: string
                theme:
                  type: string
                notifications:
                  type: object
      responses:
        200:
          description: Preferences updated successfully
```

## Authorization Matrix

| Endpoint Category | Technician | Engineer | OrderManagement | Admin |
|------------------|-----------|----------|-----------------|-------|
| Authentication | All | All | All | All |
| Components (Read) | Yes | Yes | Yes | Yes |
| Components (Write) | No | Yes | No | Yes |
| Inventory (Read) | Yes | Yes | Yes | Yes |
| Inventory (Write) | No | Yes | No | Yes |
| PCBs (Read) | Yes | Yes | Yes | Yes |
| PCBs (Write) | No | Yes | No | Yes |
| Workflows (Read) | Yes | Yes | Yes | Yes |
| Workflows (Write) | No | Yes | No | Yes |
| Workflows - Copy/Duplicate | No | Yes | No | Yes |
| Workflows - Version Compare | No | Yes | No | Yes |
| Straps - Create | No | Yes | No | Yes |
| Straps - Production | Yes | Yes | No | Yes |
| Straps - Scrap | No | Yes | No | Yes |
| Straps - Search | No | Yes | No | Yes |
| Straps - Components (Read) | Yes | Yes | Yes | Yes |
| Straps - Sign Out | No | Yes | No | Yes |
| Straps - Sign In (own) | No | Yes | No | Yes |
| Straps - Sign In (any) | No | No | No | Yes |
| Straps - Signed Out List | Yes | Yes | Yes | Yes |
| Saved Searches | No | Yes | No | Yes |
| Orders | No | No | Yes | Yes |
| Product Lines (Read) | Yes | Yes | Yes | Yes |
| Product Lines (Write) | No | Yes | No | Yes |
| Compatibility (Read) | Yes | Yes | Yes | Yes |
| Compatibility (Write) | No | Yes | No | Yes |
| Standing Inventory (Read) | Yes | Yes | Yes | Yes |
| Standing Inventory (Write) | No | Yes | No | Yes |
| Production Metrics | Yes | Yes | Yes | Yes |

## Notes

1. All endpoints require authentication unless explicitly marked with `security: []`
2. Authentication is performed via JWT Bearer tokens
3. Pagination follows the pattern: `?page=1&limit=50`
4. Filtering supports multiple parameters combined with AND logic
5. Soft deletes are used throughout - records are marked inactive rather than deleted
6. All timestamps are in ISO 8601 format
7. UUIDs are version 4
8. Validation errors return 400 with detailed error messages
9. Authorization errors return 403 Forbidden
10. Not found errors return 404
