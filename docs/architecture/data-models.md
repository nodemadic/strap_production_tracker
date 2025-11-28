# Data Models

## User
**Purpose:** Represents system users with role-based access control

**Key Attributes:**
- id: UUID - Unique identifier
- email: string - User email address
- name: string - Display name
- role: UserRole enum - Engineer, OrderManagement, Technician, Admin
- createdAt: DateTime - Account creation timestamp
- lastLoginAt: DateTime - Last authentication timestamp

```typescript
interface User {
  id: string;
  email: string;
  name: string;
  role: 'Engineer' | 'OrderManagement' | 'Technician' | 'Admin';
  createdAt: Date;
  lastLoginAt: Date | null;
}
```

**Relationships:**
- Creates many Workflows
- Creates many Straps
- Performs many InventoryAdjustments
- Creates many Orders

## Component
**Purpose:** Represents all trackable components including enclosures, PCBs, fibers, and materials

**Key Attributes:**
- id: UUID - Unique identifier
- sku: string - Stock keeping unit (unique)
- name: string - Component display name
- category: ComponentCategory - Hierarchical categorization
- unitOfMeasure: string - ea, meters, etc.
- currentStock: number - Real-time inventory level
- reorderThreshold: number - Minimum stock level
- compatibilityRules: JSON - Component compatibility matrix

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

**Relationships:**
- Has many InventoryAdjustments
- Used in many WorkflowSteps
- Assigned to many Straps (through StrapComponents)

## PCB
**Purpose:** Tracks individual PCBs through their lifecycle with unique serial numbers

**Key Attributes:**
- id: UUID - Database identifier
- serialNumber: string - 6-digit unique serial (e.g., "000001")
- status: PCBStatus enum - Current lifecycle state
- firmwareVersion: string - Installed firmware version
- flashedAt: DateTime - DFU flash timestamp
- testStatus: TestStatus - Pass/Fail/Pending
- quarantineReason: string | null - If quarantined, why

```typescript
interface PCB {
  id: string;
  serialNumber: string;
  status: 'Unflashed' | 'Flashed' | 'Available' | 'Assigned' | 'InUse' | 'Failed' | 'Salvaged' | 'Quarantined';
  firmwareVersion: string | null;
  componentId: string;
  flashedAt: Date | null;
  flashedBy: string | null;
  testStatus: 'Pending' | 'Pass' | 'Fail' | null;
  testedAt: Date | null;
  currentStrapId: string | null;
  quarantineReason: string | null;
  history: PCBHistoryEntry[];
}

interface PCBHistoryEntry {
  timestamp: Date;
  action: string;
  strapId?: string;
  userId: string;
  notes?: string;
}
```

### PCB State Transition Diagram

The PCB lifecycle follows a strict state machine with validated transitions:

```mermaid
stateDiagram-v2
    [*] --> Unflashed: New PCB received

    Unflashed --> Flashed: DFU firmware flash

    Flashed --> Available: Testing passed
    Flashed --> Failed: Testing failed

    Available --> Assigned: Assigned to strap

    Assigned --> InUse: Strap production started

    InUse --> Salvaged: Strap scrapped, PCB reusable
    InUse --> Quarantined: PCB failed during production

    Salvaged --> Assigned: Reassigned to new strap (with warning)

    Failed --> [*]: Terminal state
    Quarantined --> [*]: Terminal state
```

### Valid State Transitions

| From State | To State(s) | Trigger |
|------------|-------------|---------|
| **Unflashed** | Flashed | DFU flash process completes |
| **Flashed** | Available | Testing passes |
| **Flashed** | Failed | Testing fails |
| **Available** | Assigned | PCB assigned to a strap |
| **Assigned** | InUse | Strap production begins |
| **InUse** | Salvaged | Strap scrapped, PCB can be reused |
| **InUse** | Quarantined | PCB fails during production |
| **Salvaged** | Assigned | PCB reassigned (triggers reuse warning) |
| **Failed** | *(none)* | Terminal state - no transitions out |
| **Quarantined** | *(none)* | Terminal state - requires reason

**Relationships:**
- Is a Component (special type)
- Has many PCBHistoryEntries
- Assigned to zero or one Strap at a time
- Previously assigned to many Straps (through history)

## Workflow
**Purpose:** Defines production workflows with steps and resource consumption rules

**Key Attributes:**
- id: UUID - Unique identifier
- name: string - Workflow display name
- version: number - Version for change tracking
- productLine: string - Respiration, Blast, Internal
- steps: JSON - Workflow step definitions with rules
- isActive: boolean - Available for new production
- createdBy: string - Engineer who created it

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

**Relationships:**
- Has many WorkflowSteps
- Used by many Straps
- Created by one User
- Has many versions (version history)

## Strap
**Purpose:** Represents a physical strap unit in production or completed

**Key Attributes:**
- uid: string - Unique identifier (e.g., "STR-2024-001")
- workflowId: string - Associated production workflow
- currentStepIndex: number - Current position in workflow
- status: StrapStatus - Production state
- startedAt: DateTime - Production start time
- completedAt: DateTime | null - Production completion time
- components: JSON - Assigned components and quantities

```typescript
interface Strap {
  uid: string;
  workflowId: string;
  workflowVersion: number;
  currentStepIndex: number;
  status: 'Queued' | 'InProgress' | 'Blocked' | 'Testing' | 'Complete' | 'Scrapped';
  priority: 'Normal' | 'High' | 'Urgent';
  components: StrapComponent[];
  pcbId: string | null;
  startedAt: Date;
  completedAt: Date | null;
  scrappedAt: Date | null;
  scrapReason: string | null;
  orderId: string | null;
  createdBy: string;
  assignedTo: string | null;
  productionNotes: string | null;
  stepHistory: StepHistoryEntry[];
}

interface StrapComponent {
  componentId: string;
  quantity: number;
  consumedAt: Date | null;
}

interface StepHistoryEntry {
  stepIndex: number;
  startedAt: Date;
  completedAt: Date | null;
  completedBy: string | null;
  notes: string | null;
}
```

**Relationships:**
- Follows one Workflow
- Has many StrapComponents
- Has zero or one PCB
- Belongs to zero or one Order
- Created by one User
- Has many StepHistoryEntries

## Order
**Purpose:** Tracks customer orders and fulfillment status

**Key Attributes:**
- id: UUID - Unique identifier
- orderNumber: string - Customer-facing order number
- customer: JSON - Customer information
- items: JSON - Order line items with quantities
- status: OrderStatus - Order lifecycle state
- requestedDelivery: Date - Customer requested date
- allocatedStraps: string[] - Assigned strap UIDs

```typescript
interface Order {
  id: string;
  orderNumber: string;
  customer: {
    name: string;
    email: string;
    company?: string;
  };
  items: OrderItem[];
  status: 'Draft' | 'Confirmed' | 'Allocated' | 'InProduction' | 'Fulfilled' | 'ReadyToShip' | 'Shipped' | 'Delivered' | 'Cancelled';
  requestedDelivery: Date;
  estimatedDelivery: Date | null;
  allocatedStraps: string[];
  shippingInfo: ShippingInfo | null;
  createdAt: Date;
  createdBy: string;
  notes: string | null;
}

interface OrderItem {
  productType: string;
  specifications: Record<string, any>;
  quantity: number;
  allocatedQuantity: number;
}

interface ShippingInfo {
  carrier: string;
  trackingNumber: string;
  shippedAt: Date;
  estimatedArrival: Date;
}
```

**Relationships:**
- Has many Straps (through allocation)
- Created by one User
- Has many OrderItems

## InventoryAdjustment
**Purpose:** Tracks all manual inventory adjustments for audit trail

**Key Attributes:**
- id: UUID - Unique identifier
- componentId: string - Affected component
- adjustmentType: string - Increment/Decrement/Recount
- quantity: number - Amount of change
- reason: string - Explanation for adjustment
- performedAt: DateTime - When adjustment was made
- performedBy: string - User who made adjustment

```typescript
interface InventoryAdjustment {
  id: string;
  componentId: string;
  adjustmentType: 'Increment' | 'Decrement' | 'Recount' | 'Consumption';
  previousQuantity: number;
  newQuantity: number;
  quantity: number;
  reason: string;
  relatedStrapId?: string;
  performedAt: Date;
  performedBy: string;
}
```

**Relationships:**
- Belongs to one Component
- Performed by one User
- May relate to one Strap (for automatic consumption)

## FinishedStrap
**Purpose:** Tracks completed straps in finished goods inventory ready for order fulfillment

**Key Attributes:**
- id: UUID - Unique identifier
- strapUid: string - Reference to completed Strap (unique)
- completedAt: DateTime - Timestamp when strap was completed
- qualityVerifiedBy: string - User who performed final quality check
- completionMetrics: JSON - Production metrics and quality data
- componentSnapshot: JSON - Complete component list at time of completion
- isAvailableForOrders: boolean - Whether strap can be allocated to orders
- quarantineReason: string | null - Reason if strap is quarantined
- quarantinedAt: DateTime | null - Timestamp of quarantine action

```typescript
interface FinishedStrap {
  id: string;
  strapUid: string;
  completedAt: Date;
  qualityVerifiedBy: string;
  completionMetrics: {
    totalProductionTime?: number;
    workflowVersion: number;
    finalTestResults?: any;
  };
  componentSnapshot: {
    componentId: string;
    sku: string;
    name: string;
    quantity: number;
  }[];
  isAvailableForOrders: boolean;
  quarantineReason: string | null;
  quarantinedAt: Date | null;
  createdAt: Date;
}
```

**Relationships:**
- Links to one Strap (one-to-one relationship)
- Quality verified by one User
- Available for allocation to Orders

## StandingInventory
**Purpose:** Manages target vs actual inventory levels for finished straps by product line

**Key Attributes:**
- id: UUID - Unique identifier
- productLine: string - Product line name (e.g., "Respiration", "Blast")
- targetCount: number - Desired inventory level to maintain
- currentCount: number - Actual count of finished straps
- trackingMode: TrackingMode - TOTAL or PER_SIZE tracking granularity
- size: string | null - Size specification (S, M, L, XL) when trackingMode is PER_SIZE
- isActive: boolean - Whether this inventory target is currently active

```typescript
interface StandingInventory {
  id: string;
  productLine: string;
  targetCount: number;
  currentCount: number;
  trackingMode: 'TOTAL' | 'PER_SIZE';
  size: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

**Relationships:**
- Has many StandingInventoryAdjustments
- Unique per product line and size combination

## StandingInventoryAdjustment
**Purpose:** Audit trail for all standing inventory count changes

**Key Attributes:**
- id: UUID - Unique identifier
- inventoryId: string - Reference to StandingInventory record
- previousCount: number - Count before adjustment
- newCount: number - Count after adjustment
- adjustedBy: string - User who made the adjustment
- adjustedAt: DateTime - Timestamp of adjustment
- reason: string | null - Explanation for the adjustment

```typescript
interface StandingInventoryAdjustment {
  id: string;
  inventoryId: string;
  previousCount: number;
  newCount: number;
  adjustedBy: string;
  adjustedAt: Date;
  reason: string | null;
}
```

**Relationships:**
- Belongs to one StandingInventory
- Performed by one User
- Cascades on StandingInventory deletion

## WorkflowValidation
**Purpose:** Records workflow validation results including dry-run executions and compatibility checks

**Key Attributes:**
- id: UUID - Unique identifier
- workflowId: string - Reference to validated Workflow
- workflowVersion: number - Version of workflow that was validated
- validationType: string - Type of validation ("full", "dry-run", "compatibility")
- result: string - Validation outcome ("passed", "failed", "warning")
- errors: JSON | null - Array of error messages if validation failed
- warnings: JSON | null - Array of warning messages
- executionLog: JSON | null - Dry-run execution trace for debugging
- performanceMetrics: JSON | null - Performance analysis results
- performedAt: DateTime - Timestamp of validation
- performedBy: string - User who triggered validation

```typescript
interface WorkflowValidation {
  id: string;
  workflowId: string;
  workflowVersion: number;
  validationType: 'full' | 'dry-run' | 'compatibility';
  result: 'passed' | 'failed' | 'warning';
  errors: string[] | null;
  warnings: string[] | null;
  executionLog: {
    step: number;
    action: string;
    timestamp: Date;
    result: any;
  }[] | null;
  performanceMetrics: {
    estimatedDuration?: number;
    resourceUtilization?: any;
  } | null;
  performedAt: Date;
  performedBy: string;
}
```

**Relationships:**
- Belongs to one Workflow
- Performed by one User
- Cascades on Workflow deletion

## InventorySnapshot
**Purpose:** Point-in-time backups of complete inventory state for disaster recovery and auditing

**Key Attributes:**
- id: UUID - Unique identifier
- name: string - Descriptive name for the snapshot
- description: string | null - Optional details about why snapshot was created
- snapshotData: JSON - Complete inventory data at time of snapshot
- createdAt: DateTime - Timestamp when snapshot was created
- createdBy: string - User who created the snapshot

```typescript
interface InventorySnapshot {
  id: string;
  name: string;
  description: string | null;
  snapshotData: {
    components: {
      id: string;
      sku: string;
      name: string;
      currentStock: number;
      allocatedQuantity: number;
    }[];
    timestamp: Date;
    totalComponents: number;
  };
  createdAt: Date;
  createdBy: string;
}
```

**Relationships:**
- Created by one User
- Independent backup record (no foreign key dependencies)

## ComponentCompatibility
**Purpose:** Normalized compatibility matrix defining which components can be used together

**Key Attributes:**
- id: UUID - Unique identifier
- componentAId: string - First component in compatibility pair
- componentBId: string - Second component in compatibility pair
- isCompatible: boolean - Whether the two components are compatible
- notes: string | null - Explanation or special conditions
- effectiveDate: DateTime | null - When this compatibility rule takes effect
- expiryDate: DateTime | null - When this compatibility rule expires
- createdBy: string | null - User who defined this rule
- createdAt: DateTime - Timestamp of rule creation

```typescript
interface ComponentCompatibility {
  id: string;
  componentAId: string;
  componentBId: string;
  isCompatible: boolean;
  notes: string | null;
  effectiveDate: Date | null;
  expiryDate: Date | null;
  createdBy: string | null;
  createdAt: Date;
}
```

**Relationships:**
- References two Components (componentA and componentB)
- Created by one User
- Unique per component pair

## AuditLog
**Purpose:** General purpose audit trail for tracking all entity changes across the system

**Key Attributes:**
- id: UUID - Unique identifier
- entityType: string - Type of entity that was modified (e.g., "Strap", "Order", "Component")
- entityId: string - ID of the specific entity that was modified
- action: string - Action performed (e.g., "create", "update", "delete", "status_change")
- changes: JSON - Detailed change information (before/after values)
- userId: string | null - User who performed the action
- createdAt: DateTime - Timestamp of the action

```typescript
interface AuditLog {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  changes: {
    field: string;
    oldValue: any;
    newValue: any;
  }[];
  userId: string | null;
  createdAt: Date;
}
```

**Relationships:**
- Optionally references one User
- Polymorphic relationship to any entity type
- Indexed by entity type and ID for efficient queries
