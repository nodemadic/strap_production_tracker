# Smoke Test Quick Reference

**Purpose:** Quick validation that core functionality works
**Time:** 30-45 minutes
**When to Run:** Before releases, after deployments, after major changes

---

## Pre-Flight Check

- [ ] Docker containers running (`docker-compose ps`)
- [ ] Web app accessible at http://localhost:5173
- [ ] API responding at http://localhost:3001/health
- [ ] Can login with any test account

---

## 1. Authentication (5 min)

- [ ] **Login:** Login with any email (e.g., `user@example.com`) and any password
- [ ] **Navigation:** All main nav items load without errors
- [ ] **Logout:** Logout and verify redirect to login

---

## 2. Component Management (5 min)

- [ ] **List:** Navigate to Components, verify list displays
- [ ] **Create:** Create component "Smoke Test Enclosure" (Category: Enclosure, Stock: 10)
- [ ] **Verify:** Component appears in list with auto-generated SKU

---

## 3. PCB Management (5 min)

- [ ] **Flash:** Navigate to PCB Flashing, flash one PCB
- [ ] **Verify:** PCB appears with serial number
- [ ] **State:** Mark PCB as "Tested-Pass"

---

## 4. Workflow Builder (5 min)

- [ ] **Create:** Create workflow "Smoke Test Workflow"
- [ ] **Steps:** Add 2 steps (Manual Action, Quality Gate)
- [ ] **Publish:** Publish workflow successfully

---

## 5. Product Line (3 min)

- [ ] **Create:** Create product line "SMOKE"
- [ ] **Assign:** Assign "Smoke Test Workflow" to it

---

## 6. Production Kanban (10 min)

- [ ] **Create Strap:** Create strap using SMOKE product line
- [ ] **Kanban:** Verify strap appears in first column
- [ ] **Drag:** Drag strap to second step
- [ ] **Complete:** Complete all steps, verify strap completed
- [ ] **Finished:** Verify strap in Finished Inventory

---

## 7. Orders (5 min)

- [ ] **Create:** Create test order for SMOKE product line, qty 1
- [ ] **Allocate:** Allocate the completed strap to order
- [ ] **Verify:** Order shows allocated

---

## Pass/Fail Summary

| Area | Status | Notes |
|------|--------|-------|
| Authentication | [ ] Pass / [ ] Fail | |
| Components | [ ] Pass / [ ] Fail | |
| PCB | [ ] Pass / [ ] Fail | |
| Workflows | [ ] Pass / [ ] Fail | |
| Product Lines | [ ] Pass / [ ] Fail | |
| Kanban | [ ] Pass / [ ] Fail | |
| Orders | [ ] Pass / [ ] Fail | |

**Overall Result:** [ ] PASS / [ ] FAIL

**Tested By:** ________________
**Date:** ________________
**Environment:** [ ] Local Docker / [ ] Staging / [ ] Production

---

## If Any Test Fails

1. Document the exact failure
2. Check browser console for errors
3. Check API logs: `docker logs strap-tracker-api --tail 50`
4. Do NOT deploy if critical functionality fails
5. File issue with reproduction steps
