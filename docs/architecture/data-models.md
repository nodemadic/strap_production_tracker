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
  status: 'Draft' | 'Confirmed' | 'Allocated' | 'InProduction' | 'Fulfilled' | 'Shipped' | 'Cancelled';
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
