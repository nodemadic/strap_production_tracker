# Story 5.6: Kanban Enhancements

## Story

**As a** technician,
**I want** improved visual indicators and strap details on the production kanban,
**so that** I can quickly understand production status and component usage.

## Background

The current kanban board provides basic functionality for tracking strap production. This story enhances the visual experience with:
1. Revised color schemes for better status differentiation
2. Click-to-view popup showing component consumption details for each strap

These enhancements improve at-a-glance understanding of production status and enable quick access to component information without navigating away from the kanban view.

## Acceptance Criteria

1. **Color Scheme**: Revised, consistent color coding for strap statuses (normal, blocked, urgent, testing)
2. **Configurable/Consistent**: Color scheme follows a design system or is configurable
3. **Component Popup**: Clicking a strap card opens a popup/modal showing consumed components
4. **Component Details**: Popup shows component name, quantity consumed, and consumption timestamp
5. **Consumed vs Pre-allocated**: Popup distinguishes between consumed and pre-allocated components
6. **PCB Indicator**: Visual indicator on strap card when PCB is assigned
7. **Accessibility**: Keyboard accessible popup (Escape to close, focus management)

## Technical Notes

### Color Scheme Design

| Status | Current | Proposed | Rationale |
|--------|---------|----------|-----------|
| Queued | Gray | Slate/Cool Gray | Neutral, waiting state |
| InProgress | Blue | Indigo/Blue | Active work in progress |
| Blocked | Yellow | Amber/Orange | Warning, needs attention |
| Testing | Purple | Violet | Quality check phase |
| Urgent | Red border | Red background | High visibility |
| Complete | Green | Emerald/Green | Success state |
| Scrapped | Gray strikethrough | Muted red | Removed from production |

### Component Popup Structure

```typescript
interface StrapComponentPopup {
  strapUid: string;
  workflowName: string;
  currentStep: string;
  pcb?: {
    serialNumber: string;
    status: PCBStatus;
    assignedAt: Date;
  };
  consumedComponents: Array<{
    componentId: string;
    componentName: string;
    quantity: number;
    consumedAt: Date;
    stepName: string;
  }>;
  preAllocatedComponents: Array<{
    componentId: string;
    componentName: string;
    quantity: number;
    stepName: string; // Step where it will be consumed
  }>;
}
```

### UI Component

```tsx
// StrapComponentPopup.tsx
interface Props {
  strap: Strap;
  isOpen: boolean;
  onClose: () => void;
}

function StrapComponentPopup({ strap, isOpen, onClose }: Props) {
  // Fetch component details
  // Display consumed vs pre-allocated
  // Handle keyboard events (Escape to close)
}
```

### API Endpoint

- `GET /api/v1/straps/:uid/components` - Get component consumption details for popup

Response:
```json
{
  "strapUid": "RESP-2024-0001",
  "pcb": {
    "serialNumber": "000123",
    "status": "InUse",
    "assignedAt": "2024-01-15T10:30:00Z"
  },
  "consumed": [
    {
      "componentName": "R5.05 Enc V2.02",
      "quantity": 1,
      "consumedAt": "2024-01-15T09:00:00Z",
      "stepName": "Enclosure Integration"
    }
  ],
  "preAllocated": [
    {
      "componentName": "USB-C port cover",
      "quantity": 1,
      "stepName": "Final Assembly"
    }
  ]
}
```

### CSS Variables for Color Scheme

```css
:root {
  /* Strap Status Colors */
  --status-queued-bg: #f1f5f9;      /* slate-100 */
  --status-queued-border: #94a3b8;  /* slate-400 */

  --status-inprogress-bg: #e0e7ff;  /* indigo-100 */
  --status-inprogress-border: #6366f1; /* indigo-500 */

  --status-blocked-bg: #fef3c7;     /* amber-100 */
  --status-blocked-border: #f59e0b; /* amber-500 */

  --status-testing-bg: #ede9fe;     /* violet-100 */
  --status-testing-border: #8b5cf6; /* violet-500 */

  --status-urgent-bg: #fee2e2;      /* red-100 */
  --status-urgent-border: #ef4444;  /* red-500 */

  --status-complete-bg: #d1fae5;    /* emerald-100 */
  --status-complete-border: #10b981;/* emerald-500 */
}
```

## Dependencies

- Story 4.1: Kanban Board Interface (existing kanban implementation)
- Story 4.4: Production Step Execution (component consumption tracking)

## Out of Scope

- Custom color scheme configuration per user
- Drag-and-drop improvements
- Real-time updates for component consumption (existing WebSocket handles this)
- Bulk actions on strap cards
