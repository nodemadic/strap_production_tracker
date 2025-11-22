# Responsiveness Strategy

## Breakpoints

| Breakpoint | Min Width | Max Width | Target Devices |
|------------|-----------|-----------|----------------|
| Mobile | 320px | 767px | Phones (not priority for MVP) |
| Tablet | 768px | 1023px | iPad, inventory tablets |
| Desktop | 1024px | 1919px | Production floor workstations |
| Wide | 1920px | - | Large monitors, multi-monitor setups |

## Adaptation Patterns

**Layout Changes:** Desktop/Wide: Multi-column kanban boards with all columns visible, side-by-side panels. Tablet: Horizontal scroll for kanban columns with 2-3 visible at once, stacked panels. Mobile: Single column view with column switcher.

**Navigation Changes:** Desktop/Wide: Persistent top nav + sidebar. Tablet: Collapsible hamburger menu, swipe gestures. Mobile: Bottom tab bar for primary sections.

**Content Priority:** Desktop/Wide: Full information density, all metadata visible. Tablet: Condensed cards with expand option. Mobile: Minimal card info, sequential task flow.

**Interaction Changes:** Desktop/Wide: Hover states, right-click menus, keyboard shortcuts. Tablet: Touch-optimized with 44px targets, long-press for context. Mobile: Tap interactions only, swipe actions.
