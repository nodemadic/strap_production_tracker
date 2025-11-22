#!/bin/bash
##
# Database Restore Script
# Story 1.2: Database Schema and Migration System
#
# Usage: ./scripts/restore-db.sh <backup-name>
# Runs psql within the Docker container to restore a database backup
##

set -e

# Configuration
CONTAINER_NAME="strap-tracker-db"
DB_NAME="strap_tracker"
DB_USER="postgres"
BACKUP_DIR="./backups/db"

# Check if backup name is provided
if [ -z "$1" ]; then
    echo "❌ Error: Backup name is required"
    echo ""
    echo "Usage: ./scripts/restore-db.sh <backup-name>"
    echo ""
    echo "Available backups:"
    ls -lh "${BACKUP_DIR}" 2>/dev/null | grep ".sql$" || echo "  No backups found in ${BACKUP_DIR}"
    exit 1
fi

BACKUP_NAME="$1"
BACKUP_FILE="${BACKUP_NAME}.sql"

# Remove .sql extension if user provided it
if [[ "${BACKUP_NAME}" == *.sql ]]; then
    BACKUP_FILE="${BACKUP_NAME}"
    BACKUP_NAME="${BACKUP_NAME%.sql}"
fi

BACKUP_PATH="${BACKUP_DIR}/${BACKUP_FILE}"

echo "========================================="
echo "Database Restore Script"
echo "========================================="
echo "Container: ${CONTAINER_NAME}"
echo "Database: ${DB_NAME}"
echo "Backup file: ${BACKUP_PATH}"
echo ""

# Check if backup file exists
if [ ! -f "${BACKUP_PATH}" ]; then
    echo "❌ Error: Backup file '${BACKUP_PATH}' not found"
    echo ""
    echo "Available backups:"
    ls -lh "${BACKUP_DIR}" 2>/dev/null | grep ".sql$" || echo "  No backups found in ${BACKUP_DIR}"
    exit 1
fi

# Check if container is running
if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
    echo "❌ Error: Container '${CONTAINER_NAME}' is not running"
    echo "Please start the container with: docker-compose up -d"
    exit 1
fi

# Warning prompt
echo "⚠️  WARNING: This will replace the current database with the backup!"
echo "   All current data will be lost."
echo ""
read -p "Are you sure you want to continue? (yes/no): " confirmation

if [ "$confirmation" != "yes" ]; then
    echo "Restore cancelled."
    exit 0
fi

echo ""
echo "Restoring database from backup..."

# Copy backup file into container
docker cp "${BACKUP_PATH}" "${CONTAINER_NAME}:/tmp/${BACKUP_FILE}"

# Restore the database using psql
docker exec "${CONTAINER_NAME}" psql \
    -U "${DB_USER}" \
    -d postgres \
    -f "/tmp/${BACKUP_FILE}"

# Clean up temporary file in container
docker exec "${CONTAINER_NAME}" rm "/tmp/${BACKUP_FILE}"

# Check if restore was successful
if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Database restored successfully!"
    echo "   From backup: ${BACKUP_NAME}"
    echo ""
    echo "⚠️  Note: You may need to restart your application containers"
    echo "   Run: docker-compose restart api"
else
    echo ""
    echo "❌ Restore failed!"
    exit 1
fi
