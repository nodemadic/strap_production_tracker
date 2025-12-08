# 01 - Authentication & Navigation

**Coverage:** Login, logout, session management, RBAC, navigation structure
**Priority:** P0
**Estimated Time:** 20 minutes
**Prerequisites:** Environment running, test accounts created

---

## Login Functionality

> **Note:** The application supports both **mock authentication** (development) and **Cognito authentication** (production). The login form accepts any username format (email or Cognito username). All users are treated as Admin with full access.

### Valid Login [SMOKE]

- [x] Navigate to http://localhost:5173
- [x] Verify login page displays with username and password fields
- [x] Enter any username (e.g., `user@example.com` or `testuser`) and any password
- [x] Click "Sign In" button
- [x] Verify redirect to Dashboard
- [x] Verify username displayed in header or sidebar
- [x] Verify full access to all features (Admin privileges)
- [x] Verify no console errors

### Client-Side Validation

- [x] Leave username empty, enter password
- [x] Click "Sign In"
- [x] Verify validation error on username field
- [x] Leave password empty, enter username
- [x] Click "Sign In"
- [x] Verify validation error on password field

### Authentication Acceptance (Mock Auth)

- [x] Enter `testuser` or `test@example.com` with password `anything`
- [x] Verify login succeeds (mock auth accepts any credentials)
- [x] Verify user has Admin-level access to all features

---

## Session Management

### Session Persistence [SMOKE]

- [x] Login as admin
- [x] Navigate to any page (e.g., Components)
- [x] Refresh the page (F5)
- [x] Verify still logged in (not redirected to login)
- [x] Verify on same page after refresh

### Logout [SMOKE]

- [x] Login as any user
- [x] Click logout button/link
- [x] Verify redirect to login page
- [x] Attempt to navigate to protected route (e.g., /production)
- [x] Verify redirect back to login

### Session Expiry

- [x] Login as any user
- [x] Note the JWT expiration time (check localStorage or cookies)
- [x] Wait for token expiry (or manually clear token)
- [x] Attempt to perform any API action
- [x] Verify redirect to login with appropriate message

---

## Full Access Verification

> **Note:** All users currently have Admin-level access. RBAC testing is deferred until role-based permissions are implemented.

### Verify Full Feature Access

Login with any username:

- [x] Can access Dashboard
- [x] Can access Production/Kanban
- [x] Can access Components (CRUD)
- [x] Can access Inventory (all features)
- [x] Can access Workflows (create, edit, publish)
- [x] Can access Orders (full access)
- [x] Can access Product Lines
- [x] Can access Search
- [x] Can access all settings/admin areas

---

## Navigation Structure

### Main Navigation [SMOKE]

Login as admin and verify all navigation items:

- [x] Dashboard link works
- [x] Production/Kanban link works
- [x] Components link works
- [x] Inventory link works
- [x] Workflows link works
- [x] Orders link works
- [x] Product Lines link works
- [x] Search link works

### Sub-Navigation (if applicable)

- [x] Inventory sub-items (Dashboard, PCB Flashing, Compatibility, Finished Inventory)
- [x] Workflows sub-items (Library, Builder)

### Breadcrumb Navigation

- [x] Navigate to nested page (e.g., Component detail)
- [x] Verify breadcrumb shows path
- [x] Click breadcrumb to navigate back
- [x] Verify correct page loads

### Browser Navigation

- [x] Login and navigate to Components
- [x] Navigate to Workflows
- [x] Click browser back button
- [x] Verify return to Components page
- [x] Click browser forward button
- [x] Verify return to Workflows page

---

## Health Status

### System Health Dashboard [SMOKE]

- [x] Navigate to Dashboard or Health page
- [x] Verify API status indicator shows "healthy" or green
- [x] Verify database connection status
- [x] Verify version information displayed (if applicable)

### API Health Endpoint

```bash
curl http://localhost:3001/health
```

- [x] Returns HTTP 200
- [x] Response contains `{"status":"ok"}` or similar
- [x] Response time < 500ms

---

## Error Handling

### 404 Not Found

- [x] Navigate to non-existent route (e.g., /nonexistent)
- [x] Verify 404 page displays
- [x] Verify link to return home

### Network Error Simulation

- [x] Login successfully
- [x] Open DevTools > Network
- [x] Set "Offline" mode
- [x] Attempt to load new page
- [x] Verify error message displays
- [x] Set back "Online"
- [x] Verify app recovers

---

## Accessibility

### Keyboard Navigation

- [x] Tab through login form fields
- [x] Press Enter to submit login form
- [x] Tab through main navigation
- [x] Press Enter to activate nav items

### Focus Indicators

- [x] Verify visible focus outline on all interactive elements
- [x] Focus outline meets contrast requirements

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [00 - Prerequisites](./00-prerequisites.md)
**Next:** [02 - Component Management](./02-component-management.md)
