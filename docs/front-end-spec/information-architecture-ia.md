# Information Architecture (IA)

## Site Map / Screen Inventory

```mermaid
graph TD
    A[Dashboard] --> B[Production]
    A --> C[Inventory]
    A --> D[Orders]
    A --> E[Admin]

    B --> B1[Kanban Board]
    B --> B2[Workflow Builder]
    B --> B3[Active Straps]
    B --> B4[Production History]

    C --> C1[Components]
    C --> C2[PCB Management]
    C --> C3[Stock Levels]
    C --> C4[Consumption Log]

    D --> D1[Order Entry]
    D --> D2[Order Queue]
    D --> D3[Fulfillment]
    D --> D4[Search & Filter]

    E --> E1[Workflow Templates]
    E --> E2[Component Config]
    E --> E3[User Management]
    E --> E4[System Settings]

    B1 --> B1a[Drag to Progress]
    B1 --> B1b[Quick Actions]
    B1 --> B1c[Status Filters]

    B2 --> B2a[Step Designer]
    B2 --> B2b[Component Rules]
    B2 --> B2c[Save/Load Templates]

    C2 --> C2a[PCB Lifecycle]
    C2 --> C2b[Test Status]
    C2 --> C2c[Quarantine]
```

## Navigation Structure

**Primary Navigation:** Persistent top navigation bar with Dashboard, Production, Inventory, Orders, and Admin sections. Each section expands to show subsections on hover/click.

**Secondary Navigation:** Contextual sidebar within each main section showing relevant subsections and filters. Collapsible to maximize workspace for production views.

**Breadcrumb Strategy:** Show full path from Dashboard > Section > Subsection > Current View. Clickable for quick navigation back up the hierarchy.
