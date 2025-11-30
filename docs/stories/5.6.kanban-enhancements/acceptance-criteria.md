# Acceptance Criteria - Story 5.6: Kanban Enhancements

## AC-1: Revised Color Scheme
**Given** straps with various statuses are displayed on the kanban board
**When** a user views the board
**Then** each status has a distinct, visually consistent color:
- Queued: Neutral gray/slate
- InProgress: Blue/indigo
- Blocked: Amber/orange (warning)
- Testing: Violet/purple
- Urgent: Red (high visibility)
- Complete: Green

## AC-2: Color Consistency
**Given** the design system defines status colors
**When** status colors are used across the application
**Then** the same colors are used consistently (kanban cards, status badges, filters)

## AC-3: Component Popup - Click to Open
**Given** a strap card is displayed on the kanban board
**When** a user clicks on the strap card
**Then** a popup/modal opens showing component details

## AC-4: Component Details Display
**Given** the component popup is open for a strap
**When** viewing the popup
**Then** the following information is displayed:
- Strap UID and workflow name
- PCB serial number (if assigned)
- List of consumed components with:
  - Component name
  - Quantity consumed
  - Consumption timestamp
  - Step name where consumed
- List of pre-allocated components with:
  - Component name
  - Quantity
  - Step name where it will be consumed

## AC-5: Consumed vs Pre-Allocated Distinction
**Given** the component popup displays component lists
**When** viewing consumed and pre-allocated components
**Then** they are visually distinguished (e.g., different sections, icons, or colors)

## AC-6: PCB Assignment Indicator
**Given** a strap has a PCB assigned
**When** viewing the strap card on the kanban
**Then** a visual indicator shows PCB is assigned (e.g., chip icon, badge)

## AC-7: Keyboard Accessibility
**Given** the component popup is open
**When** the user presses Escape
**Then** the popup closes

**Given** the popup opens
**When** focus is managed
**Then** focus moves to the popup content and returns to the card when closed
