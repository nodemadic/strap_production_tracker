# Acceptance Criteria
1. Schema includes tables for users, roles, components, PCBs, straps, workflows, orders with proper relationships
2. PCB table includes 6-digit serial number field with unique constraint
3. Audit fields (created_at, updated_at, created_by) present on all tables
4. Migration system (TypeORM/Prisma) configured and working within Docker
5. Seed data script creates sample components and workflows for testing
6. Database backup and restore scripts functional within containers
