# Acceptance Criteria

1. Workflows page is completely removed (no navigation link, route returns 404)
2. Production page displays only workflows with status="Published"
3. Standing Inventory section appears at top of Production page above workflow cards
4. Each inventory item displays: current count / target count (e.g., "8/12")
5. Progress bar uses 10-color gradient from dark red (0%) to bold green (100%)
6. System supports configurable tracking: per size (S/M/L/XL) OR total across all sizes
7. When a strap with Published workflow is marked complete, standing inventory auto-increments
8. Engineers see "Edit" button on inventory items; clicking opens modal dialog for count adjustment
9. Non-engineer roles can view but not modify standing inventory
10. Modal dialog allows setting current count and target count with save/cancel actions

---
