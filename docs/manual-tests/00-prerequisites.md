# 00 - Prerequisites & Environment Setup

Before running manual tests, complete this setup checklist.

---

## Environment Requirements

- [ ] Docker Desktop installed and running
- [ ] Git repository cloned
- [ ] Node.js 18+ (for running setup scripts if needed)

---

## Start Local Environment

### 1. Start Docker Containers

```bash
cd /path/to/strap_production_tracker
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d
```

### 2. Verify Services Running

```bash
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose ps
```

Expected services:
- [ ] `strap-tracker-api` - Running on port 3001
- [ ] `strap-tracker-web` - Running on port 5173
- [ ] `strap-tracker-db` - PostgreSQL on port 5432
- [ ] `strap-tracker-redis` - Redis on port 6379 (if applicable)

### 3. Verify Access

- [ ] API Health: http://localhost:3001/health returns `{"status":"ok"}`
- [ ] Web App: http://localhost:5173 loads login page
- [ ] API Docs: http://localhost:3001/api-docs loads Swagger UI

---

## Database Setup

### 1. Run Migrations

```bash
docker exec -it strap-tracker-api npx prisma migrate deploy
```

### 2. Create Initial Admin User (if needed)

If no users exist, you may need to create one via API or seed:

```bash
# Check if admin exists
docker exec -it strap-tracker-api npx prisma db seed
```

Or create manually via Swagger UI at `/api-docs`.

---

## Authentication

The application uses **mock authentication** for development:

- Any valid email format with any password will successfully log in
- All users are treated as Admin with full access
- No seed data or user creation required

**Example:** Login with `user@example.com` and password `test123`

---

## Self-Contained Testing Approach

Each test suite is designed to:
1. **Create its own test data** - You'll create components, PCBs, workflows, etc. as part of testing
2. **Not depend on seed data** - No assumptions about pre-existing data
3. **Clean up after itself** - Archive or delete created test data when done (optional)

### Test Data Naming Convention

Use a consistent prefix for test data to identify and clean up later:
- Components: `TEST-*` or `QA-*`
- Workflows: `Test Workflow - [Feature]`
- Product Lines: `TEST-*`
- Straps: Will auto-generate UIDs based on product line

---

## Browser Setup

### Recommended Browsers
- [ ] Chrome (latest) - Primary testing
- [ ] Firefox (latest) - Secondary verification

### Browser DevTools
- Keep Network tab open to monitor API calls
- Console tab for JavaScript errors
- Application tab for localStorage/cookies inspection

### Clear State Between Test Suites
Before starting a new test suite:
1. Clear localStorage: `localStorage.clear()`
2. Clear cookies for localhost
3. Hard refresh: Ctrl+Shift+R (Cmd+Shift+R on Mac)

---

## Reference Data Created During Tests

As you progress through the test suites, you'll create:

### From Component Management (02):
- Test components in various categories
- These will be used in later workflow tests

### From PCB Management (03):
- Test PCB serial numbers
- These will be used in production tests

### From Workflow Builder (06):
- Test workflows with multiple steps
- These will be used in kanban/production tests

### From Product Lines (12):
- Test product lines with workflow assignments
- These will be used in strap creation tests

**Tip:** Run tests in order (02 → 03 → 06 → 12 → others) to build up required test data naturally.

---

## Quick Reference: Data Formats

### Component SKU Format
- Auto-generated: `{CATEGORY}-{5-digit number}`
- Examples: ENC-00001, PCB-00002, FIB-00003

### PCB Serial Number Format
- 6 digits, zero-padded (e.g., 000001, 000002)
- Auto-increments from last assigned

### Strap UID Format
- `{PRODUCT_CODE}-{YEAR}-{SEQUENCE}`
- Example: TEST-2025-0001

### Workflow States
- Draft, Published, Archived

### Strap States
- Created, In Progress, Blocked, Completed, Scrapped

### PCB Lifecycle States
- Unflashed, Flashed, Tested-Pass, Tested-Fail, Assigned, In-Use, Salvaged, Quarantined

---

## Troubleshooting

### Services Not Starting
```bash
# Check logs
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose logs -f

# Restart all services
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose restart
```

### Database Connection Issues
```bash
# Check database is accepting connections
docker exec -it strap-tracker-db psql -U postgres -c "\l"
```

### API Not Responding
```bash
# Check API container logs
docker logs strap-tracker-api --tail 100
```

### Frontend Not Loading
```bash
# Check web container logs
docker logs strap-tracker-web --tail 100

# Verify Vite is serving
curl http://localhost:5173
```

### Reset Everything (Fresh Start)
```bash
# Stop and remove all containers and volumes
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose down -v

# Rebuild and start fresh
COMPOSE_FILE=docker/dev/docker-compose.yml docker-compose up -d --build

# Run migrations
docker exec -it strap-tracker-api npx prisma migrate deploy
```

---

## Pre-Test Checklist

Before starting any test suite, verify:

- [ ] All Docker containers running
- [ ] Can access web app at localhost:5173
- [ ] Can login with at least one account
- [ ] No console errors on page load
- [ ] Browser state cleared from previous tests

---

**Next:** [01 - Authentication & Navigation](./01-auth-navigation.md)
