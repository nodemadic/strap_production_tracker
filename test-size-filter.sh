#!/bin/bash

echo "Testing size filter in Completed Inventory API"

# First, login to get token
echo "1. Getting auth token..."
TOKEN=$(curl -s -X POST "http://localhost:3000/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@straptracker.com", "password": "Admin123!"}' \
  | grep -o '"token":"[^"]*' | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
  echo "Failed to get auth token. Trying another user..."
  TOKEN=$(curl -s -X POST "http://localhost:3000/api/v1/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"email": "john.engineer@company.com", "password": "password123"}' \
    | grep -o '"token":"[^"]*' | cut -d'"' -f4)
fi

if [ -z "$TOKEN" ]; then
  echo "Failed to authenticate"
  exit 1
fi

echo "Got token: ${TOKEN:0:20}..."

# Test 1: Get all completed inventory (no filters)
echo -e "\n2. Testing: Get all completed inventory (no size filter)"
echo "Request: GET /api/v1/production/completed-inventory"
ALL_ITEMS=$(curl -s -X GET "http://localhost:3000/api/v1/production/completed-inventory" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json")

TOTAL_ALL=$(echo "$ALL_ITEMS" | grep -o '"total":[0-9]*' | cut -d':' -f2)
echo "Response: Total items = $TOTAL_ALL"

# Test 2: Filter by size S
echo -e "\n3. Testing: Filter by size='S'"
echo "Request: GET /api/v1/production/completed-inventory?size=S"
SIZE_S=$(curl -s -X GET "http://localhost:3000/api/v1/production/completed-inventory?size=S" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json")

TOTAL_S=$(echo "$SIZE_S" | grep -o '"total":[0-9]*' | cut -d':' -f2)
echo "Response: Total items with size S = $TOTAL_S"

# Test 3: Filter by size M
echo -e "\n4. Testing: Filter by size='M'"
echo "Request: GET /api/v1/production/completed-inventory?size=M"
SIZE_M=$(curl -s -X GET "http://localhost:3000/api/v1/production/completed-inventory?size=M" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json")

TOTAL_M=$(echo "$SIZE_M" | grep -o '"total":[0-9]*' | cut -d':' -f2)
echo "Response: Total items with size M = $TOTAL_M"

# Test 4: Filter by size L
echo -e "\n5. Testing: Filter by size='L'"
echo "Request: GET /api/v1/production/completed-inventory?size=L"
SIZE_L=$(curl -s -X GET "http://localhost:3000/api/v1/production/completed-inventory?size=L" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json")

TOTAL_L=$(echo "$SIZE_L" | grep -o '"total":[0-9]*' | cut -d':' -f2)
echo "Response: Total items with size L = $TOTAL_L"

# Summary
echo -e "\n=== SUMMARY ==="
echo "Total completed straps: $TOTAL_ALL"
echo "Size S: $TOTAL_S"
echo "Size M: $TOTAL_M"
echo "Size L: $TOTAL_L"

# Check if filtering is working
if [ "$TOTAL_ALL" = "$TOTAL_S" ] && [ "$TOTAL_S" = "$TOTAL_M" ] && [ "$TOTAL_M" = "$TOTAL_L" ]; then
  echo -e "\n❌ SIZE FILTER NOT WORKING: All queries return the same count!"
else
  echo -e "\n✅ SIZE FILTER APPEARS TO BE WORKING: Different counts for different sizes"
fi