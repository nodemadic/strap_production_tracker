# Requirements

## Functional Requirements

- FR1: The system shall provide a drag-and-drop workflow builder allowing engineers to create and modify production workflows with automatic resource consumption upon step completion
- FR2: The system shall track component inventory in real-time with automatic decrements when workflow steps complete and support manual adjustments for untracked usage
- FR3: The system shall assign unique 6-digit serial numbers to PCBs during DFU flashing, auto-suggesting the next sequential number while allowing manual override
- FR4: The system shall track PCB lifecycle states including: unassigned, assigned to strap, in-use, failed, salvaged, and quarantined
- FR5: The system shall prevent PCB assignment to straps until the appropriate production stage is reached, maintaining PCB pool availability
- FR6: The system shall prompt users about PCB salvaging when scrapping a strap, automatically updating PCB status to "salvaged" and strap status to "scrapped"
- FR7: The system shall detect PCB reuse conflicts and prompt inline resolution without page navigation (mark previous strap as scrap seamlessly)
- FR8: The system shall enforce component compatibility rules (especially enclosure-PCB combinations) preventing incompatible assemblies during workflow execution
- FR9: The system shall provide a visual kanban board showing all straps in production with drag-and-drop progression through workflow steps
- FR10: The system shall support three user roles (Engineer, Order Management, Technician) with appropriate access controls and permissions
- FR11: The system shall enable order entry with inventory allocation and status tracking from placement through fulfillment
- FR12: The system shall log every action with timestamps creating a complete audit trail for PCB history and strap lifecycle
- FR13: The system shall provide API endpoints for all core operations enabling future integrations
- FR14: The system shall allow engineers to define and modify component compatibility matrices with default-to-incompatible safety settings
- FR15: The system shall maintain complete PCB history including all previous strap assignments, test results, and salvage events
- FR16: The system shall support single-page workflows with inline prompts and actions to minimize navigation requirements
- FR17: The system shall provide advanced search functionality allowing filtering of straps by any combination of components (e.g., enclosure type, cladding material, PCB model)
- FR18: The system shall display search results showing both completed and in-production items matching the filter criteria
- FR19: The system shall allow engineers to edit strap component assignments directly from search results with inline editing capabilities
- FR20: The system shall provide search access to both technicians (read-only) and engineers (read and modify) based on role permissions

## Non-Functional Requirements

- NFR1: The system shall maintain 99.5% uptime during working hours (8am-6pm PST)
- NFR2: API responses shall complete within 500ms for 95% of requests
- NFR3: The drag-and-drop interface shall respond to user actions within 100ms
- NFR4: The system shall support 50+ concurrent users without performance degradation
- NFR5: Page load times shall be less than 3 seconds on modern browsers
- NFR6: The system shall handle 1000+ active production records and 10000+ PCB serial numbers
- NFR7: Inventory accuracy variance shall remain below 2% monthly
- NFR8: AWS infrastructure costs shall remain under $100/month for initial deployment
- NFR9: The system shall use HTTPS only and encrypt data at rest and in transit
- NFR10: The workflow builder shall allow engineers to create new workflows in under 30 minutes
- NFR11: Component addition to the system shall take less than 5 minutes
- NFR12: Inline conflict resolution prompts shall appear within 200ms of detection
- NFR13: The system shall maintain PCB serial number uniqueness across all operations
- NFR14: Search queries shall return results within 1 second for up to 10,000 strap records
- NFR15: The system shall support complex multi-component filter combinations without performance degradation
