# High Level Architecture

## Technical Summary
The Strap Production Tracker employs a containerized monolithic architecture with modular boundaries, deployed on AWS using ECS Fargate for serverless container hosting. The frontend utilizes React with TypeScript and Material-UI for a drag-and-drop production management interface, while the backend runs Node.js with Express, providing RESTful APIs optimized for mobile readiness. Real-time production updates flow through WebSocket connections (Socket.io), with PostgreSQL on RDS handling relational data and JSONB fields for flexible workflow definitions. The entire system operates within Docker containers for development consistency, with AWS CDK managing infrastructure as code, achieving the PRD goals of scaling from 36 to 100+ units/week while maintaining sub-2% inventory variance through automated component consumption tracking.

## Platform and Infrastructure Choice
- **Platform:** AWS (Amazon Web Services)
- **Key Services:** ECS Fargate, RDS PostgreSQL, S3, CloudFront, API Gateway, CloudWatch, Route53, Secrets Manager, ECR
- **Deployment Host and Regions:** US-West-2 (primary), with CloudFront global edge locations for static assets

## Repository Structure
- **Structure:** Monorepo with clear package boundaries
- **Monorepo Tool:** pnpm workspaces (fast, efficient disk space, strict dependency management)
- **Package Organization:** Three main workspaces - apps/web (React frontend), apps/api (Express backend), packages/shared (types, constants, utilities)

## High Level Architecture Diagram

```mermaid
graph TB
    subgraph "Client Layer"
        WEB[React Web App<br/>TypeScript + Material-UI]
        TABLET[Tablet Browser<br/>Production Floor]
    end

    subgraph "CDN/Edge"
        CF[CloudFront CDN]
    end

    subgraph "Application Layer - AWS ECS Fargate"
        API[Express API Server<br/>Node.js + TypeScript]
        WS[WebSocket Server<br/>Socket.io]
    end

    subgraph "Data Layer - AWS"
        RDS[(PostgreSQL RDS<br/>+ JSONB)]
        REDIS[(ElastiCache Redis<br/>Session/Cache)]
        S3[S3 Bucket<br/>File Storage]
    end

    subgraph "External Services"
        AUTH[JWT Auth<br/>Local Provider]
        PCB[PCB Test Scripts<br/>DFU Interface]
    end

    WEB --> CF
    TABLET --> CF
    CF --> API
    WEB <--> WS
    TABLET <--> WS
    API --> RDS
    API --> REDIS
    API --> S3
    API --> AUTH
    API --> PCB
    WS --> REDIS
```

## Architectural Patterns
- **Monolithic with Modular Boundaries:** Single deployable unit with clear service boundaries for workflows, inventory, and orders - *Rationale:* Simplifies MVP deployment while maintaining future microservice migration paths
- **API-First Design:** All functionality exposed through RESTful APIs with OpenAPI documentation - *Rationale:* Enables future mobile app development and third-party integrations
- **Component-Based UI:** Reusable React components with TypeScript for type safety - *Rationale:* Ensures consistency across complex UI and reduces development time
- **Repository Pattern:** Abstract database access behind repository interfaces - *Rationale:* Enables unit testing and potential future database migrations
- **Event-Driven Updates:** WebSocket connections for real-time kanban board synchronization - *Rationale:* Critical for multi-user production floor coordination
- **Optimistic UI Updates:** Frontend updates immediately with server reconciliation - *Rationale:* Provides responsive feel crucial for drag-and-drop interactions
- **Docker-First Development:** All services containerized from development to production - *Rationale:* Ensures environment consistency and zero local installation requirements
