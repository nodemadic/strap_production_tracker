#!/bin/bash
##
# Apply Custom SQL Script
# Story 1.2: Database Schema and Migration System
#
# Applies custom SQL functions, triggers, and views to the database
# Run this after migrations to set up views and helper functions
##

set -e

CONTAINER_NAME="strap-tracker-db"
DB_NAME="strap_tracker"
DB_USER="postgres"
SQL_DIR="apps/api/src/prisma/sql"

echo "========================================="
echo "Applying Custom SQL"
echo "========================================="
echo "Container: ${CONTAINER_NAME}"
echo "Database: ${DB_NAME}"
echo ""

# Check if container is running
if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
    echo "❌ Error: Container '${CONTAINER_NAME}' is not running"
    echo "Please start the container with: cd docker/dev && docker-compose up -d"
    exit 1
fi

# Apply functions and triggers
echo "Applying functions and triggers..."
docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" < "${SQL_DIR}/functions-triggers.sql"

if [ $? -eq 0 ]; then
    echo "✓ Functions and triggers applied"
else
    echo "❌ Failed to apply functions and triggers"
    exit 1
fi

# Apply views
echo "Applying materialized views..."
docker exec -i "${CONTAINER_NAME}" psql -U "${DB_USER}" -d "${DB_NAME}" < "${SQL_DIR}/views.sql"

if [ $? -eq 0 ]; then
    echo "✓ Materialized views applied"
else
    echo "❌ Failed to apply materialized views"
    exit 1
fi

echo ""
echo "✅ All custom SQL applied successfully!"
echo ""
echo "To refresh materialized views, run:"
echo "  docker exec ${CONTAINER_NAME} psql -U ${DB_USER} -d ${DB_NAME} -c \"SELECT refresh_materialized_views();\""
