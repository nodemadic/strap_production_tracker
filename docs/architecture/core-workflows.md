# Core Workflows

## Workflow 1: Strap Production with PCB Assignment

```mermaid
sequenceDiagram
    participant T as Technician
    participant UI as Kanban UI
    participant WS as WebSocket
    participant API as API Gateway
    participant WE as Workflow Engine
    participant IM as Inventory Mgr
    participant PR as PCB Registry
    participant DB as Database

    T->>UI: Drag strap to "PCB Assembly" step
    UI->>API: POST /straps/{uid}/advance
    API->>WE: Process step transition
    WE->>WE: Validate step requirements
    WE->>API: Return PCB assignment required
    API->>UI: Response: Need PCB

    UI->>T: Show PCB selection modal
    T->>UI: Select PCB serial
    UI->>API: POST /straps/{uid}/assign-pcb
    API->>PR: Check PCB availability
    PR->>DB: Query PCB status

    alt PCB Previously Used
        PR->>API: Return conflict
        API->>UI: Show conflict resolution
        UI->>T: Prompt: Mark old strap as scrap?
        T->>UI: Confirm scrap
        UI->>API: POST /straps/{old}/scrap
        API->>DB: Update old strap status
    end

    PR->>DB: Update PCB status to "Assigned"
    PR->>DB: Record assignment history
    API->>WE: Complete step transition
    WE->>IM: Consume step components
    IM->>DB: Decrement inventory
    WE->>DB: Update strap status

    API->>WS: Emit strap.moved
    WS-->>UI: Broadcast to all clients
    UI->>T: Show success, update board
```

## Workflow 2: Real-time Kanban Synchronization

```mermaid
sequenceDiagram
    participant U1 as User 1
    participant U2 as User 2
    participant UI1 as UI Client 1
    participant UI2 as UI Client 2
    participant WS as WebSocket Server
    participant Store as Connection Store

    UI1->>WS: Connect & Join room "workflow-123"
    WS->>Store: Store connection (connectionId, userId, room)
    UI2->>WS: Connect & Join room "workflow-123"
    WS->>Store: Store connection (connectionId, userId, room)

    U1->>UI1: Drag strap to next column
    UI1->>UI1: Optimistic UI update
    UI1->>WS: Emit strap.move event

    WS->>Store: Query connections in workflow-123 room
    Store-->>WS: Return connection IDs
    WS-->>UI2: Broadcast strap.move event

    UI2->>UI2: Update kanban display

    Note over UI1: API call in background
    UI1->>WS: Emit strap.confirmed
    WS->>Store: Query connections in workflow-123 room
    Store-->>WS: Return connection IDs
    WS-->>UI2: Broadcast confirmation
```

> **Note:** Connection Store is implemented as:
> - **Local/Docker:** In-memory Map (`LocalConnectionStore`)
> - **AWS:** DynamoDB with TTL (`DynamoDBConnectionStore`)

## Workflow 3: Inventory Auto-Consumption

```mermaid
sequenceDiagram
    participant WE as Workflow Engine
    participant IM as Inventory Mgr
    participant DB as Database
    participant WS as WebSocket
    participant UI as Component Dashboard

    WE->>WE: Step completed trigger
    WE->>DB: Get step consumption rules
    DB-->>WE: Return component list & quantities

    loop For each component
        WE->>IM: Request consumption
        IM->>DB: BEGIN TRANSACTION
        IM->>DB: Check current stock
        alt Sufficient Stock
            IM->>DB: UPDATE inventory
            IM->>DB: INSERT adjustment record
            IM->>DB: COMMIT
            IM-->>WE: Success
        else Insufficient Stock
            IM->>DB: ROLLBACK
            IM-->>WE: Error: Insufficient stock
            WE->>WE: Block strap progression
        end
    end

    Note over IM,UI: Inventory updates reflected via strap consumption events
    Note over IM,UI: No dedicated inventory.update event in current implementation
    Note over UI: UI recalculates inventory from strap.step.completed events

    alt Stock Below Threshold
        Note over UI: Low stock detection handled by frontend based on current levels
    end
```

## Workflow 4: Order Allocation and Fulfillment

```mermaid
sequenceDiagram
    participant OM as Order Mgmt
    participant UI as Order UI
    participant API as API Gateway
    participant OF as Order Service
    participant IM as Inventory Mgr
    participant DB as Database

    OM->>UI: Create new order
    UI->>API: POST /orders
    API->>OF: Create order
    OF->>DB: Insert order record

    OM->>UI: Check inventory availability
    UI->>API: GET /straps?status=Complete
    API->>DB: Query available straps
    DB-->>API: Return strap list
    API-->>UI: Show available inventory

    OM->>UI: Select straps for allocation
    UI->>API: POST /orders/{id}/allocate
    API->>OF: Process allocation

    OF->>DB: BEGIN TRANSACTION
    OF->>DB: Update strap.orderId
    OF->>DB: Update order.allocatedStraps
    OF->>IM: Reserve inventory
    IM->>DB: Mark straps as allocated
    OF->>DB: COMMIT

    OF-->>API: Allocation complete
    API-->>UI: Update order status

    OM->>UI: Mark order fulfilled
    UI->>API: PUT /orders/{id}/fulfill
    API->>OF: Process fulfillment
    OF->>DB: Update order status
    OF->>IM: Remove from available inventory
    OF-->>API: Success
```
