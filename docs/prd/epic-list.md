# Epic List

**Epic 1: Foundation & Core Infrastructure**
Establish Docker-based development environment, database schema, authentication system, and API framework while delivering a basic health check page to validate the deployment pipeline.

**Epic 2: Component & PCB Management System**
Create the foundation for tracking all physical components including PCB serial number assignment during flashing, inventory management with manual adjustments, and the component compatibility matrix.

**Epic 3: Workflow Engine & Builder**
Implement the drag-and-drop workflow designer allowing engineers to create production workflows with automatic resource consumption rules and step-by-step execution tracking.

**Epic 4: Production Kanban & Execution**
Build the visual production board where straps progress through workflow steps via drag-and-drop, with real-time updates, PCB assignment at appropriate stages, and inline conflict resolution.

**Epic 5: Order Management, Search & Production Enhancements**
Implement order entry, allocation, advanced component search, product line management, workflow versioning/copying, kanban visual enhancements (color schemes, component popups), and engineer sign-out system for finished inventory.

**Epic 6: Serverless Deployment & Operations**
Deploy the application as a serverless-first architecture using AWS Lambda, API Gateway, and Neon.tech (serverless PostgreSQL), with automated CI/CD, monitoring, and zero-maintenance operations.

---

## Epic 5 Story Summary

| Story | Title | Description |
|-------|-------|-------------|
| 5.1 | Order Entry and Management | Enter and track customer orders with status workflow |
| 5.2 | Inventory Allocation to Orders | Allocate finished straps to orders with FIFO/priority support |
| 5.3 | Advanced Component Search | Search straps by component names with saved queries |
| 5.4 | Product Line Management | Create/manage product lines with assigned workflows |
| 5.5 | Workflow Versioning and Copying | Version control for workflows; copy as template feature |
| 5.6 | Kanban Enhancements | Improved color schemes; component popup on strap cards |
| 5.7 | Engineer Sign-Out System | Sign out/in finished straps for testing with history tracking |
