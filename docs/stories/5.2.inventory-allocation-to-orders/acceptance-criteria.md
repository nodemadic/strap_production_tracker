# Acceptance Criteria

## Core Allocation Features

1. Allocation interface shows available straps matching order requirements
2. Manual or automatic allocation based on FIFO or priorities
3. Partial allocation for incremental fulfillment
4. Allocation lock prevents double-booking
5. De-allocation capability for order changes
6. Allocation history and audit trail
7. Visual indicators for allocation status

## Allocation Eligibility Rules

A strap is **eligible for allocation** to an order line item when ALL of the following conditions are met:

| # | Rule | Description |
|---|------|-------------|
| 1 | **Status = "Complete"** | Strap has passed all QC checks and workflow steps |
| 2 | **Type Match** | Strap type matches order line item requirement (e.g., "Respiration") |
| 3 | **Size Match** | Strap size matches order line item requirement (e.g., "Medium") |
| 4 | **Not Already Allocated** | Strap is not currently allocated to another order (`orderId IS NULL`) |
| 5 | **Workflow Version (Optional)** | If order/line item specifies a required workflow version, strap must have been produced by that workflow |

## Workflow Version Constraint Rules

### Order-Level Default
- Orders can optionally specify a `workflowVersionDefault` that applies to all line items
- When set, only straps produced by that workflow version are eligible (unless line item overrides)

### Line Item Override
Each order line item has a `workflowVersionMode` with three options:

| Mode | Behavior |
|------|----------|
| `inherit` | Use order's `workflowVersionDefault` (or no constraint if order has none) |
| `specific` | Use this line item's `workflowVersionRequired` value |
| `any` | Explicitly no workflow constraint, even if order has a default |

### Resolution Logic
```
Priority 1 (highest): Line Item mode = "any" → no constraint
Priority 2: Line Item mode = "specific" → use line item's workflowVersionRequired
Priority 3 (lowest): Line Item mode = "inherit" → use order's workflowVersionDefault (may be null)
```

### Example Scenarios

**Order A:** No workflow version specified anywhere
- Line 1: 10x Medium Respiration → allocate any Complete medium respiration straps

**Order B:** Order-level default = "Respiration Medium v2"
- Line 1: 10x Medium Respiration → must allocate v2 straps
- Line 2: 5x Large Respiration → must allocate v2 straps (inherits order default)

**Order C:** Order-level default = "v2", with line item overrides
- Line 1: 10x Medium Respiration → must allocate v2 straps (inherits)
- Line 2: 5x Large Respiration (mode: "any") → can allocate any version
- Line 3: 3x Small Respiration (mode: "specific", version: "v1") → must allocate v1 straps

## Key Business Rules

1. **Workflow version is manufacturing provenance, not product identity**
   - Default: Any workflow that produces the correct type+size yields allocatable straps
   - Exception: Orders can optionally require a specific workflow version

2. **Archived workflows don't affect existing inventory**
   - Complete straps from archived workflows remain fully allocatable
   - Archiving only prevents *new* production runs, not allocation of existing stock

3. **Workflow version constraint is order-driven, not strap-driven**
   - The order (or line item) specifies if a specific workflow version is required
   - If no version specified → match on type+size only
