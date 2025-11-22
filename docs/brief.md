# Project Brief: Strap Production Tracker

## Executive Summary

**Strap Production Tracker** is a full-stack manufacturing execution system (MES) for managing fiber optic sensor chest strap production from component intake through customer delivery. The system tracks PCB lifecycle, manages dynamic production workflows with automatic resource consumption, maintains kanban-based inventory, and ensures production consistency throughout the manufacturing process.

**Primary Problem:** Manual tracking of complex multi-component assemblies during rapid prototyping and early production leads to inventory discrepancies, inefficient resource allocation, and inability to smoothly transition from prototype (36 units/week) to commercial volumes while maintaining flexibility for design iterations.

**Target Market:** Internal teams including engineers (workflow design, component management), future technicians (production execution), and order management staff.

**Key Value Proposition:** Drag-and-drop workflow orchestration with automatic resource consumption tracking, enabling rapid prototyping flexibility while maintaining production readiness, full traceability, and seamless inventory management for both tracked production and manual adjustments.

## Problem Statement

**Current State:** Engineers manually track component usage while simultaneously developing new product variations. Order intake happens through a basic Excel spreadsheet, while inventory and production tracking relies on informal methods and team memory ("vibes"). This leads to:
- Untracked prototype builds during development
- Component defects not logged systematically
- No real visibility into what's consumed vs. what's available
- Frequent inventory surprises and production delays
- Manual processes that cannot scale beyond current 36 units/week

**Impact:**
- Regular inventory discrepancies causing production delays and headaches
- Inefficient time spent trying to reconstruct what was built and what remains
- Unable to accurately promise delivery dates to customers
- Risk of using failed/quarantined PCBs without proper blocking
- Stress and uncertainty around order fulfillment capability

**Why Existing Solutions Fall Short:**
- Generic MES systems don't handle the dual prototype/production nature
- ERP systems too rigid for rapid component and workflow changes
- Spreadsheets lack real-time updates and workflow enforcement
- No systems integrate PCB testing with assembly tracking

**Urgency:** Moving from "vibes-based" tracking to systematic management is critical before scaling production, hiring technicians, and increasing order volume.

## Proposed Solution

The **Strap Production Tracker** provides a unified platform combining workflow orchestration, inventory management, and order tracking specifically designed for rapid prototyping and production environments.

**Core Concept:** A drag-and-drop workflow builder where engineers define production steps with automatic resource consumption, while technicians execute workflows that automatically update inventory in real-time. Every action is logged with timestamps for complete traceability.

**Key Differentiators:**
- **Dual-Mode Design:** Equally supports rapid prototyping (easy workflow/component creation) and production (consistent execution)
- **Automatic Resource Consumption:** Components are consumed from inventory when workflow steps complete, eliminating manual tracking
- **Flexible Inventory Adjustments:** Manual override capability for untracked usage (defects, experiments)
- **PCB Lifecycle Management:** Sophisticated tracking from batch intake through testing, assignment, and potential reuse
- **Engineer-Friendly Configuration:** No code changes needed to add new components or modify workflows

**Why This Solution Will Succeed:**
- Purpose-built for the specific needs of fiber optic sensor manufacturing
- Balances flexibility for R&D with structure for production
- Reduces cognitive load by automating routine tracking
- Provides confidence through real-time visibility
- Scales from current prototype volumes to future production

**High-Level Vision:** Transform from reactive "what do we have?" scrambles to proactive "here's what we can build and when" confidence, enabling smooth scaling and customer satisfaction.

## Target Users

### Primary User Segment: Engineers

**Profile:**
- Electrical and mechanical engineers responsible for product development
- Technical background with varying software expertise
- Currently handling both R&D and production support
- 2-3 engineers on the team

**Current Behaviors and Workflows:**
- Design new product variations and iterate on existing designs
- Manually track components used during prototyping
- Define and document assembly procedures
- Handle order fulfillment when needed
- Manage PCB testing and validation

**Specific Needs and Pain Points:**
- Need to quickly create new component types and assembly workflows
- Frustrated by lack of visibility into current inventory
- Waste time reconstructing what was built when documentation is missed
- Need to know immediately if components are available for prototype builds
- Require flexibility to modify workflows without code changes

**Goals:**
- Maintain rapid prototyping capability while improving tracking
- Ensure production consistency without sacrificing innovation speed
- Have confidence in inventory numbers when planning builds
- Reduce time spent on administrative tracking

### Secondary User Segment: Order Management Staff

**Profile:**
- Sales and operations personnel managing customer relationships
- Non-technical users comfortable with spreadsheets
- May be part-time or shared role initially
- 1-2 people handling this function

**Current Behaviors and Workflows:**
- Receive orders via email/phone and enter in Excel
- Manually check with engineers on availability
- Track order status through informal communication
- Coordinate shipping once straps are ready

**Specific Needs and Pain Points:**
- Need real-time visibility into available inventory
- Unable to provide accurate lead times to customers
- Difficulty tracking order status through production
- Manual coordination creates delays and errors

**Goals:**
- Provide accurate delivery estimates to customers
- Track orders from placement through fulfillment
- Reduce manual coordination with engineering
- Scale order processing as volume grows

### Future User Segment: Technicians
*(Not immediate but system must accommodate)*

**Profile:**
- Production technicians executing assembly workflows
- May have limited technical background
- Will be hired as production scales
- Eventually 3-5 technicians per shift

**Anticipated Behaviors:**
- Execute predefined workflows via drag-and-drop interface
- Update status as production steps complete
- Flag issues for engineer review
- Focus on consistent execution rather than process design

**Anticipated Needs:**
- Clear visual workflow guidance
- Simple interaction model (drag-and-drop)
- Immediate feedback on actions
- Cannot modify workflows, only execute them

## Goals & Success Metrics

### Business Objectives
- **Achieve 100% inventory accuracy** - All component consumption tracked through system within 6 months
- **Reduce order-to-delivery time by 40%** - From current manual coordination to automated workflow tracking within 3 months
- **Scale production capacity to 100+ units/week** - System supports 3x current volume without performance degradation within 1 year
- **Enable single-engineer prototype creation** - New product variants created and tracked without breaking production flow, measured by successful prototype builds
- **Eliminate PCB misuse incidents** - Zero failed/quarantined PCBs used in production after system deployment

### User Success Metrics
- **Engineer workflow creation time < 30 minutes** - Time to design and deploy new assembly workflow
- **Component addition time < 5 minutes** - Time to add new component type to inventory system
- **Order status lookup time < 10 seconds** - Real-time visibility without manual checking
- **Inventory adjustment time < 2 minutes** - Quick manual corrections for untracked usage
- **Production step completion < 30 seconds** - Drag-and-drop action with automatic inventory update

### Key Performance Indicators (KPIs)
- **System Uptime**: 99.5% availability during working hours (8am-6pm PST)
- **Workflow Completion Rate**: 95% of started workflows completed without system errors
- **Inventory Accuracy**: Variance between system and physical count < 2% monthly
- **API Response Time**: 95% of API calls complete within 500ms
- **User Adoption Rate**: 100% of production workflows tracked through system within 2 months
- **Data Completeness**: 100% of production steps have timestamp logging
- **Order Fulfillment Visibility**: 100% of orders trackable from entry to shipment

## MVP Scope

### Core Features (Must Have)

- **Workflow Builder with Resource Consumption:** Drag-and-drop interface for engineers to create/modify production workflows where each step can automatically consume specified components from inventory when completed

- **Component Management System:** Add new component types (enclosures, fibers, materials), track inventory levels, support manual adjustments for untracked usage, and set reorder thresholds

- **Component Compatibility Matrix:** Define compatibility rules between components (especially enclosures↔PCBs), default to incompatible for safety, engineers can modify compatibility settings, system prevents incompatible component combinations during workflow execution

- **PCB Lifecycle Management:** Track PCBs from batch intake through testing (with placeholder test script triggers), assignment to straps, failure flagging, and reuse warning system

- **Production Kanban Board:** Visual drag-and-drop interface showing all straps in production with current status, assigned components, compatibility validation, and progression through workflow steps

- **Basic Order Management:** Order entry portal, inventory allocation, simple status tracking from order to fulfillment, and lead time visibility based on current inventory

- **Three User Roles:** Engineer (full access + compatibility management), Order Management (order/inventory view), and Technician (production execution + compatibility request)

- **Inventory Tracking:** Real-time component counts with automatic decrements on workflow step completion, kanban threshold monitoring, and manual adjustment capability

- **Timestamp Logging:** Every action logged with timestamp in database (not displayed in UI), creating complete audit trail for future analytics

- **API-First Architecture:** RESTful APIs for all core operations to enable future integrations and system swaps

- **Compatibility Validation:** Real-time validation during workflow execution, clear error messages for incompatible combinations, and request system for technicians to flag needed compatibility updates

### Out of Scope for MVP

- QC Inspector role and quality management workflows
- Automated test script execution (only placeholders/console logs)
- Batch processing with split operations
- Advanced analytics and reporting dashboards
- Automated reordering system
- Integration with external ERP/MRP systems
- Barcode/QR code scanning
- Mobile application
- Multi-site/location support
- Financial tracking and costing
- Customer-facing order tracking portal
- Predictive inventory management
- Machine learning optimizations
- Complex multi-component compatibility rules (beyond 2-way)

### MVP Success Criteria

The MVP is successful when:
1. Engineers can create a new product workflow and track a strap from creation to inventory without manual spreadsheet updates
2. Order management can see real-time inventory and allocate straps to orders
3. All component consumption is automatically tracked with < 2% discrepancy
4. PCBs cannot be accidentally used when flagged as failed
5. Incompatible components (enclosure/PCB) are prevented from being assembled together
6. System maintains performance with 100+ straps in various production stages
7. Complete audit trail exists for every production action
8. Engineers can update compatibility rules without code changes

## Post-MVP Vision

### Phase 2 Features

**Production Optimization (3-6 months post-MVP):**
- Automated PCB test script integration with real test equipment
- Batch processing with automatic split at PCB integration step
- Performance analytics dashboard showing throughput, bottlenecks, cycle times
- Advanced compatibility rules (multi-component dependencies)
- Workflow templates library for common product configurations

**Inventory Intelligence (6-9 months post-MVP):**
- Automated reordering when components hit thresholds
- Predictive inventory based on order patterns
- Component usage forecasting and optimization
- Supplier integration for order placement
- Cost tracking per strap/component

**Quality Management (6-12 months post-MVP):**
- QC Inspector role and workflow gates
- Statistical process control (SPC) charts
- Defect tracking and root cause analysis
- Rework workflow paths
- Compliance reporting and certifications

### Long-term Vision

**Year 1-2 Roadmap:**
- Multi-site manufacturing support with inventory transfers
- Mobile app for shop floor updates and notifications
- Barcode/QR code scanning for component tracking
- Customer portal for order tracking and status
- Integration with ERP systems (SAP, NetSuite, etc.)
- Advanced workflow automation with conditional branching
- Machine learning for yield prediction and optimization
- Augmented reality work instructions for complex assemblies
- IoT sensor integration for environmental monitoring
- Digital twin of production floor

### Expansion Opportunities

**Horizontal Expansion:**
- Adapt system for other product lines beyond straps
- White-label solution for similar hardware startups
- Module marketplace for industry-specific workflows

**Vertical Integration:**
- Upstream: Supplier management and procurement
- Downstream: Customer relationship management and support
- Quality: ISO 9001/13485 compliance modules
- Financial: Full cost accounting and margin analysis

**Advanced Capabilities:**
- AI-powered production scheduling
- Computer vision for automatic quality inspection
- Predictive maintenance for test equipment
- Blockchain for component traceability
- Digital thread from design to delivery

## Technical Considerations

### Platform Requirements

- **Target Platforms:** Web-based application accessible via desktop browsers (Chrome, Firefox, Safari, Edge)
- **Browser/OS Support:** Modern browsers with ES6+ JavaScript support, responsive design for various screen sizes (1280px minimum width for production views)
- **Performance Requirements:**
  - Page load time < 3 seconds
  - Drag-and-drop actions respond within 100ms
  - API responses within 500ms for 95% of requests
  - Support 50+ concurrent users without degradation
  - Handle 1000+ active production records

### Technology Preferences

- **Frontend:** React or Vue.js for reactive UI, drag-and-drop library (react-beautiful-dnd or similar), component library for consistent UI, WebSocket for real-time kanban updates
- **Backend:** Node.js with Express or Python with FastAPI, RESTful API design with OpenAPI documentation, WebSocket server for real-time features, background job queue for test script triggers
- **Database:** PostgreSQL on AWS RDS for production, JSON columns for flexible component/workflow data, temporal tables for audit trails, connection pooling for performance
- **Hosting/Infrastructure:** AWS-native deployment, placeholder AWS IAM integration, S3 for file/report storage, CloudWatch for monitoring

### Architecture Considerations

- **Repository Structure:** Monorepo initially for simplicity, API and frontend in separate directories, shared types/interfaces package, infrastructure as code (Terraform/CDK)
- **Service Architecture:** API-first design enabling future service separation, stateless backend for horizontal scaling, event logging for all state changes, modular design for feature toggles
- **Integration Requirements:**
  - Placeholder hooks for PCB test scripts (console.log initially)
  - AWS IAM/Cognito integration points (mock auth for development)
  - Webhook support for external systems
  - Export APIs for reporting tools
  - Future ERP/MRP integration capability
- **Security/Compliance:**
  - Role-based access control (RBAC)
  - Audit logging for all data modifications
  - Data encryption at rest and in transit
  - HTTPS only for production
  - API rate limiting
  - Input validation and sanitization
  - Future consideration for FDA 21 CFR Part 11 compliance

## Constraints & Assumptions

### Constraints

- **Budget:** Limited development resources - must prioritize MVP features that deliver immediate value; cloud infrastructure costs should stay under $50-100/month initially (scaling with usage)
- **Timeline:** MVP needed within 3-4 months to support production scaling; system must be operational before hiring technicians
- **Resources:** 1-2 developers available for initial build; engineers must be able to maintain/extend system with minimal training; no dedicated DevOps initially
- **Technical:** Must integrate with existing AWS infrastructure; must support existing PCB test scripts (via placeholders initially); cannot require significant hardware investment; must work with current Excel-based order data migration

### Key Assumptions

- Production will remain at current location (single-site) for MVP phase
- PCB batch sizes will remain consistent (up to 100 units)
- Engineers will maintain workflow definitions (no need for version control initially)
- Manual inventory adjustments acceptable for edge cases
- English-only interface is sufficient
- 8am-6pm PST availability is acceptable (no 24/7 requirement)
- Existing test scripts can be triggered via command line with simple parameters
- Users have modern browsers and stable internet connections
- Component compatibility rules are relatively stable once defined
- Order volume growth will be gradual, allowing system scaling
- Current three product lines (Respiration, Blast, Internal) represent the pattern for future products
- Database size will remain modest initially (< 10GB) keeping costs minimal

## Risks & Open Questions

### Key Risks

- **Workflow Complexity Explosion:** Engineers might create overly complex workflows that become unmaintainable or confusing for technicians to execute
- **Data Migration Challenges:** Moving from Excel/"vibes" to structured system might reveal data quality issues or missing historical information
- **User Adoption Resistance:** Team comfortable with current informal process might resist the structure and overhead of systematic tracking
- **Integration Delays:** PCB test script integration might be more complex than anticipated, potentially blocking critical workflow steps
- **Performance Under Load:** Drag-and-drop interface with real-time updates might struggle with many concurrent users or large production batches
- **Component Compatibility Gaps:** Discovering compatibility rules might be more complex than binary compatible/incompatible relationships
- **Inventory Reconciliation:** Initial system deployment might reveal larger inventory discrepancies than expected

### Open Questions

- How should the system handle partial workflow completions if abandoned mid-process?
- What happens to allocated inventory if an order is cancelled?
- Should workflow steps support parallel execution or strictly sequential?
- How granular should timestamp logging be - every click or just major state changes?
- What's the backup plan if the system goes down during production?
- How will the system handle versioning when a workflow is modified while straps are mid-production?
- Should PCBs maintain their test history when reused across multiple straps?
- What level of notification system is needed (email, in-app, SMS)?
- How should the system handle component substitutions if primary component is out of stock?

### Areas Needing Further Research

- Optimal drag-and-drop library that supports touch and mouse with good performance
- Best practices for workflow engine state management in production environments
- PCB test script interface specifications and error handling patterns
- Actual cycle times for each production step to inform UI timeout settings
- Compliance requirements if moving toward medical device manufacturing
- Backup and disaster recovery strategies within AWS infrastructure
- Real-time synchronization patterns for multi-user kanban boards
- Migration strategy from Excel order data to new system

## Next Steps

### Immediate Actions

1. **Validate PCB test script interfaces** - Document exact command structure and parameters for existing test scripts
2. **Create data model schema** - Define detailed database structure for all entities and relationships
3. **Prototype workflow builder UI** - Build proof-of-concept for drag-and-drop interface with resource consumption
4. **Map component compatibility matrix** - Document all current enclosure-PCB compatibility rules
5. **Inventory current stock** - Establish baseline inventory counts for initial system data
6. **Design API specifications** - Create OpenAPI documentation for all planned endpoints
7. **Set up development environment** - Configure AWS development account with minimal infrastructure
8. **Create user stories** - Break down each feature into development-ready stories with acceptance criteria
9. **Build component management CRUD** - Start with basic component creation and inventory tracking
10. **Implement authentication scaffold** - Set up role-based access with placeholder for AWS IAM

### PM Handoff

This Project Brief provides the full context for **Strap Production Tracker**. Please start in 'PRD Generation Mode', review the brief thoroughly to work with the user to create the PRD section by section as the template indicates, asking for any necessary clarification or suggesting improvements.

**Key Focus Areas for PRD:**
- Detailed workflow engine specifications with resource consumption mechanics
- Component compatibility validation rules and UI
- PCB lifecycle state machine and test integration points
- API design for future extensibility
- Migration plan from current Excel/manual system
- Phased rollout strategy to minimize disruption