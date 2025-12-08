#!/bin/bash
# Bootstrap S3 Database for AWS Deployment
# Creates a fresh SQLite database with schema and uploads to S3

set -e

STAGE=${1:-dev}

echo "=== Bootstrap S3 Database for stage: $STAGE ==="

# Determine the S3 bucket based on stage
if [ "$STAGE" = "prod" ]; then
  BUCKET="strap-tracker-prod-databasebucket-fnzesdnc"
else
  BUCKET="strap-tracker-dev-databasebucket-khxdzxos"
fi

DB_KEY="strap-db.sqlite"
LOCAL_DB="/tmp/bootstrap-strap-db.sqlite"

echo "Target bucket: $BUCKET"
echo "Database key: $DB_KEY"
echo "Local database: $LOCAL_DB"

# Remove any existing local database
rm -f "$LOCAL_DB"

# Navigate to API directory
cd "$(dirname "$0")/../apps/api"

# Set DATABASE_URL for Prisma
export DATABASE_URL="file:$LOCAL_DB"

echo ""
echo "=== Step 1: Generate Prisma client ==="
npx prisma generate

echo ""
echo "=== Step 2: Create database and apply migrations ==="
npx prisma migrate deploy

echo ""
echo "=== Step 3: Run seed script ==="
npx ts-node src/prisma/seed.ts

echo ""
echo "=== Step 4: Upload database to S3 ==="
aws s3 cp "$LOCAL_DB" "s3://$BUCKET/$DB_KEY"

echo ""
echo "=== Step 5: Verify upload ==="
aws s3 ls "s3://$BUCKET/$DB_KEY"

echo ""
echo "=== Bootstrap complete! ==="
echo "Database uploaded to s3://$BUCKET/$DB_KEY"
echo ""
echo "The Lambda will download this database on the next cold start."
