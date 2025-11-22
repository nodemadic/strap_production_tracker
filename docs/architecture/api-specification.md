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

security:
  - bearerAuth: []

paths:
  # Authentication Endpoints
  /auth/login:
    post:
      tags: [Authentication]
      summary: Authenticate user and receive JWT token
      security: []
      requestBody:
        content:
          application/json:
            schema:
              type: object
              properties:
                email: { type: string, format: email }
                password: { type: string }
      responses:
        200:
          description: Authentication successful

  # Component Management
  /components:
    get:
      tags: [Components]
      summary: List all components with filtering
      parameters:
        - name: category
          in: query
          schema: { type: string }
        - name: lowStock
          in: query
          schema: { type: boolean }
      responses:
        200:
          description: Component list

    post:
      tags: [Components]
      summary: Create new component
      responses:
        201:
          description: Component created

  /components/{id}/adjust-inventory:
    post:
      tags: [Components]
      summary: Manually adjust component inventory
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: Inventory adjusted

  # PCB Management
  /pcbs:
    get:
      tags: [PCBs]
      summary: List PCBs with filtering
      responses:
        200:
          description: PCB list

    post:
      tags: [PCBs]
      summary: Register new PCB (during DFU flashing)
      responses:
        201:
          description: PCB registered

  /pcbs/next-serial:
    get:
      tags: [PCBs]
      summary: Get next available serial number
      responses:
        200:
          description: Next serial number

  /pcbs/{serialNumber}/status:
    put:
      tags: [PCBs]
      summary: Update PCB status
      parameters:
        - name: serialNumber
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: Status updated

  # Workflow Management
  /workflows:
    get:
      tags: [Workflows]
      summary: List available workflows
      responses:
        200:
          description: Workflow list

    post:
      tags: [Workflows]
      summary: Create new workflow
      responses:
        201:
          description: Workflow created

  /workflows/{id}/validate:
    post:
      tags: [Workflows]
      summary: Validate workflow configuration
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: Validation results

  # Strap Production
  /straps:
    get:
      tags: [Straps]
      summary: List straps (kanban board data)
      responses:
        200:
          description: Strap list

    post:
      tags: [Straps]
      summary: Create new strap (start production)
      responses:
        201:
          description: Strap created

  /straps/search:
    post:
      tags: [Straps]
      summary: Advanced component-based search
      responses:
        200:
          description: Search results

  /straps/{uid}/advance:
    post:
      tags: [Straps]
      summary: Advance strap to next workflow step
      parameters:
        - name: uid
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: Strap advanced

  /straps/{uid}/assign-pcb:
    post:
      tags: [Straps]
      summary: Assign PCB to strap at appropriate step
      parameters:
        - name: uid
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: PCB assigned

  /straps/{uid}/scrap:
    post:
      tags: [Straps]
      summary: Scrap a strap
      parameters:
        - name: uid
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: Strap scrapped

  # Order Management
  /orders:
    get:
      tags: [Orders]
      summary: List orders
      responses:
        200:
          description: Order list

    post:
      tags: [Orders]
      summary: Create new order
      responses:
        201:
          description: Order created

  /orders/{id}/allocate:
    post:
      tags: [Orders]
      summary: Allocate straps to order
      parameters:
        - name: id
          in: path
          required: true
          schema: { type: string }
      responses:
        200:
          description: Straps allocated

  # Real-time WebSocket Events
  /ws:
    get:
      tags: [WebSocket]
      summary: WebSocket connection for real-time updates
      description: |
        WebSocket events:
        - kanban.update: Strap status changes
        - inventory.update: Component stock changes
        - pcb.status: PCB status changes
        - workflow.step: Workflow step completions
      responses:
        101:
          description: WebSocket connection established
```
