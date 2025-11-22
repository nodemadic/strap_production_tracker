#!/bin/bash
##
# Database Backup Script
# Story 1.2: Database Schema and Migration System
#
# Usage: ./scripts/backup-db.sh [backup-name]
# Runs pg_dump within the Docker container to create a database backup
##

set -e

# Configuration
CONTAINER_NAME="strap-tracker-db"
DB_NAME="strap_tracker"
DB_USER="postgres"
BACKUP_DIR="./backups/db"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Use provided backup name or generate with timestamp
if [ -n "$1" ]; then
    BACKUP_NAME="$1"
else
    BACKUP_NAME="backup_${TIMESTAMP}"
fi

BACKUP_FILE="${BACKUP_NAME}.sql"

# Create backup directory if it doesn't exist
mkdir -p "${BACKUP_DIR}"

echo "========================================="
echo "Database Backup Script"
echo "========================================="
echo "Container: ${CONTAINER_NAME}"
echo "Database: ${DB_NAME}"
echo "Backup file: ${BACKUP_DIR}/${BACKUP_FILE}"
echo ""

# Check if container is running
if ! docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
    echo "❌ Error: Container '${CONTAINER_NAME}' is not running"
    echo "Please start the container with: docker-compose up -d"
    exit 1
fi

echo "Creating backup..."

# Run pg_dump inside the container and save to backup directory
docker exec "${CONTAINER_NAME}" pg_dump \
    -U "${DB_USER}" \
    -d "${DB_NAME}" \
    --clean \
    --if-exists \
    --create \
    --verbose \
    > "${BACKUP_DIR}/${BACKUP_FILE}"

# Check if backup was successful
if [ $? -eq 0 ]; then
    BACKUP_SIZE=$(du -h "${BACKUP_DIR}/${BACKUP_FILE}" | cut -f1)
    echo ""
    echo "✅ Backup completed successfully!"
    echo "   File: ${BACKUP_DIR}/${BACKUP_FILE}"
    echo "   Size: ${BACKUP_SIZE}"
    echo ""
    echo "To restore this backup, run:"
    echo "   ./scripts/restore-db.sh ${BACKUP_NAME}"
else
    echo ""
    echo "❌ Backup failed!"
    exit 1
fi
