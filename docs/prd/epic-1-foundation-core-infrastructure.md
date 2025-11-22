# Epic 1: Foundation & Core Infrastructure

**Goal:** Establish the complete Docker-based development environment, core database schema, authentication system with role-based access control, and RESTful API framework. This epic delivers a deployable application with user authentication, basic navigation, and a health status dashboard proving the system is operational and ready for feature development.

## Story 1.1: Docker Development Environment Setup

As a developer,
I want a fully containerized development environment,
so that I can develop without local installations and ensure consistency across the team.

**Acceptance Criteria:**
1. Docker Compose configuration successfully orchestrates all services (PostgreSQL, Redis, Node backend, React frontend)
2. All services start with a single `docker-compose up` command
3. Hot-reload works for both frontend and backend code changes without container restart
4. Database migrations run automatically on container startup
5. Environment variables properly configured for local development
6. README includes clear setup instructions requiring only Docker Desktop
7. Health check endpoints confirm all services are running

## Story 1.2: Database Schema and Migration System

As a developer,
I want the core database schema with migration management,
so that I can maintain database version control and support all entity relationships.

**Acceptance Criteria:**
1. Schema includes tables for users, roles, components, PCBs, straps, workflows, orders with proper relationships
2. PCB table includes 6-digit serial number field with unique constraint
3. Audit fields (created_at, updated_at, created_by) present on all tables
4. Migration system (TypeORM/Prisma) configured and working within Docker
5. Seed data script creates sample components and workflows for testing
6. Database backup and restore scripts functional within containers

## Story 1.3: Modular Authentication System with RBAC

As a system administrator,
I want a pluggable authentication system with role-based access control,
so that we can use local auth for MVP and easily swap to company SSO later.

**Acceptance Criteria:**
1. Authentication abstracted behind provider interface (AuthProvider) supporting multiple strategies
2. Local JWT provider implemented as default/development authentication method
3. Clear integration points documented for future SSO/external auth (SAML, OAuth2, company system)
4. User roles and permissions stored locally regardless of auth provider
5. Session management decoupled from authentication mechanism
6. Mock company auth provider created with same interface for testing migration
7. Environment variable toggles between auth providers without code changes
8. API middleware uses generic user context, not provider-specific details

## Story 1.4: Core API Framework and Documentation

As a developer,
I want a well-structured REST API with OpenAPI documentation,
so that frontend and future mobile developers can easily integrate.

**Acceptance Criteria:**
1. Express server with TypeScript configured and running in Docker
2. OpenAPI/Swagger documentation auto-generated and accessible at /api-docs
3. Consistent error handling and response format across all endpoints
4. Request validation middleware using JSON schemas
5. CORS configured to support local development
6. API versioning structure in place (v1 prefix)
7. Rate limiting middleware configured but generous for development

## Story 1.5: Basic Frontend Shell and Navigation

As a user,
I want to access the application and navigate between main sections,
so that I can see the system is working and ready for features.

**Acceptance Criteria:**
1. React application with TypeScript loads successfully
2. Login page allows authentication with test credentials
3. Main navigation includes placeholders for all major sections (Kanban, Components, Workflows, Orders)
4. Role-based navigation - menu items show/hide based on user role
5. Health status dashboard displays system status and versions
6. Logout functionality clears session and returns to login
7. Basic responsive layout works on desktop browsers (1280px+)
