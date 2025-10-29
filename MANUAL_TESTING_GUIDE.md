# Manual Testing Guide
**Environment Status:** ✅ Running and Ready
**Date:** 2025-10-28

---

## Service URLs

| Service | URL | Status |
|---------|-----|--------|
| **Frontend (Web)** | http://localhost:5173 | ✅ Running |
| **Backend API** | http://localhost:3000/api/v1 | ✅ Running |
| **API Health Check** | http://localhost:3000/api/v1/health | ✅ Available |
| **PostgreSQL** | localhost:5432 | ✅ Running |
| **Redis** | localhost:6379 | ✅ Running |

---

## Test User Accounts

All test users have the same password: **`password123`**

| Email | Password | Role | Description |
|-------|----------|------|-------------|
| `admin@example.com` | `password123` | Admin | Full system access |
| `engineer@example.com` | `password123` | Engineer | Engineering operations |
| `technician@example.com` | `password123` | Technician | Production technician |
| `ordermgmt@example.com` | `password123` | OrderManagement | Order management |

---

## Quick Start - Get Authentication Token

### Option 1: Using curl (Terminal)

```bash
# Login as Admin
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.com","password":"password123"}'

# Login as Engineer
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"engineer@example.com","password":"password123"}'

# Login as Technician
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"technician@example.com","password":"password123"}'
```

**Response Format:**
```json
{
  "user": {
    "id": "uuid",
    "email": "admin@example.com",
    "name": "Admin User",
    "role": "Admin"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "uuid:uuid"
}
```

### Option 2: Using Postman/Insomnia

1. **Create POST request** to `http://localhost:3000/api/v1/auth/login`
2. **Set Headers:**
   - `Content-Type: application/json`
3. **Set Body (raw JSON):**
   ```json
   {
     "email": "admin@example.com",
     "password": "password123"
   }
   ```
4. **Copy the `token` from response**

---

## Making Authenticated API Requests

### With curl:

```bash
# Set your token as a variable (replace with actual token from login)
TOKEN="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."

# Example: Get all workflows
curl -X GET http://localhost:3000/api/v1/workflows \
  -H "Authorization: Bearer $TOKEN"

# Example: Create a new component
curl -X POST http://localhost:3000/api/v1/components \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Component",
    "sku": "TEST-001",
    "category": "Material",
    "description": "Test component for manual testing"
  }'
```

### With Postman/Insomnia:

1. Add Header: `Authorization: Bearer YOUR_TOKEN_HERE`
2. Make your API requests

---

## Current Admin Token (Valid for 15 minutes from 2025-10-28 13:47:54)

```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiIzYjljM2E3MC0xNzIyLTQ5OGItYjk0YS1jNzVlYzVlYjExOGMiLCJlbWFpbCI6ImFkbWluQGV4YW1wbGUuY29tIiwicm9sZSI6IkFkbWluIiwiaWF0IjoxNzYxNjYxMjc0LCJleHAiOjE3NjE2NjIxNzR9.FldNW_IXkmH4Oaae1tm6rjpiDh4WWUOy-ZxWJtFrKlI
```

**Note:** If expired, just login again using the curl command above.

---

## Available API Endpoints

### Authentication (`/api/v1/auth`)
- `POST /login` - User login
- `POST /refresh` - Refresh access token
- `POST /logout` - User logout

### Users (`/api/v1/users`)
- `GET /me` - Get current user profile
- `PATCH /me` - Update current user
- `PATCH /me/preferences` - Update user preferences (kanban settings)

### Components (`/api/v1/components`)
- `GET /` - List all components
- `POST /` - Create component
- `GET /:id` - Get component details
- `PATCH /:id` - Update component
- `DELETE /:id` - Delete component

### Inventory (`/api/v1/inventory`)
- `GET /:componentId` - Get inventory for component
- `POST /adjust` - Adjust inventory levels
- `GET /history/:componentId` - Get adjustment history

### Workflows (`/api/v1/workflows`)
- `GET /` - List workflows
- `POST /` - Create workflow
- `GET /:id` - Get workflow details
- `PATCH /:id` - Update workflow
- `DELETE /:id` - Delete workflow
- `POST /:id/validate` - Validate workflow
- `GET /library` - Get workflow library (Story 3.5)
- `GET /:id/versions` - Get version history (Story 3.5)
- `POST /:id/rollback/:version` - Rollback to version (Story 3.5)

### Straps (`/api/v1/straps`)
- `GET /kanban/:workflowId` - Get kanban board for workflow (Story 4.1)
- `POST /` - Create new strap
- `PATCH /:id/status` - Update strap status
- `PATCH /:id/move` - Move strap to different step (Story 4.1)

---

## WebSocket Connection (Story 4.1)

**URL:** `ws://localhost:3000`

**Connection with Authentication:**
```javascript
const socket = io('http://localhost:3000', {
  auth: {
    token: 'YOUR_JWT_TOKEN_HERE'
  }
});

// Join a workflow room
socket.emit('join-workflow', { workflowId: 'workflow-uuid' });

// Listen for strap movements
socket.on('strap.moved', (data) => {
  console.log('Strap moved:', data);
});
```

---

## Database Access (For Manual Data Inspection)

```bash
# Connect to PostgreSQL
docker exec -it strap-tracker-db psql -U postgres -d strap_tracker

# Useful queries
SELECT * FROM users;
SELECT * FROM components LIMIT 10;
SELECT * FROM workflows LIMIT 10;
SELECT * FROM straps LIMIT 10;

# Exit
\q
```

---

## Troubleshooting

### Token Expired?
Just login again to get a new token (tokens expire after 15 minutes).

### API Not Responding?
```bash
# Check container status
docker ps

# Check API logs
docker logs strap-tracker-api --tail 50

# Restart API if needed
docker restart strap-tracker-api
```

### Need Fresh Database?
```bash
# Reset everything
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose down -v
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d --build

# Recreate test users (wait 30 seconds first for containers to be healthy)
docker exec strap-tracker-api node -e "
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');
(async () => {
  const prisma = new PrismaClient();
  const passwordHash = await bcrypt.hash('password123', 10);
  const users = [
    { email: 'admin@example.com', name: 'Admin User', role: 'Admin' },
    { email: 'engineer@example.com', name: 'Engineer User', role: 'Engineer' },
    { email: 'technician@example.com', name: 'Technician User', role: 'Technician' },
    { email: 'ordermgmt@example.com', name: 'Order Manager', role: 'OrderManagement' }
  ];
  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: { ...user, passwordHash }
    });
    console.log('Created:', user.email);
  }
  await prisma.\$disconnect();
})();
"
```

---

## Example Test Scenarios

### 1. Test User Authentication
```bash
# Login
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.com","password":"password123"}'

# Get current user profile (use token from above)
curl -X GET http://localhost:3000/api/v1/users/me \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### 2. Test Component Creation
```bash
TOKEN="YOUR_TOKEN_HERE"

curl -X POST http://localhost:3000/api/v1/components \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Blue Fiber Cable",
    "sku": "FIBER-BLUE-001",
    "category": "Fiber",
    "description": "Blue fiber optic cable for strap assembly"
  }'
```

### 3. Test Workflow Library (Story 3.5)
```bash
TOKEN="YOUR_TOKEN_HERE"

# Get all workflows
curl -X GET "http://localhost:3000/api/v1/workflows/library" \
  -H "Authorization: Bearer $TOKEN"

# Filter by product line
curl -X GET "http://localhost:3000/api/v1/workflows/library?productLine=Respiration" \
  -H "Authorization: Bearer $TOKEN"
```

---

## Quick Reference Card

**Login:** `POST /api/v1/auth/login` with `{"email":"admin@example.com","password":"password123"}`

**Add Auth Header:** `Authorization: Bearer YOUR_TOKEN`

**Health Check:** `GET http://localhost:3000/api/v1/health`

**All Endpoints:** See API Endpoints section above

---

**Happy Testing! 🚀**
