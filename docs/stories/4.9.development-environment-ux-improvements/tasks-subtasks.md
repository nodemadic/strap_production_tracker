# Tasks / Subtasks

- [x] Backend: Environment detection and configuration (AC: 6)
  - [x] Verify NODE_ENV properly set in docker-compose.yml
  - [x] Add development mode detection utility function
  - [x] Ensure environment variables consistently available to frontend

- [x] Frontend: Implement auth state persistence for development (AC: 1, 2, 4, 5)
  - [x] Add Zustand persist middleware to authStore
  - [x] Configure persistence to activate only when `import.meta.env.DEV === true`
  - [x] Use sessionStorage (not localStorage) for dev persistence
  - [x] Add migration logic to handle version changes
  - [x] Ensure production build excludes persistence completely

- [x] Frontend: Add development environment indicator (AC: 3)
  - [x] Create DevBadge component showing environment mode
  - [x] Add visual indicator in header/footer (e.g., "DEV MODE" badge)
  - [x] Style appropriately to be visible but not intrusive
  - [x] Only render in development mode

- [x] Documentation: Update development workflow guide (AC: 7)
  - [x] Document hot refresh capabilities and limitations
  - [x] Add section on auth state persistence behavior
  - [x] Document how to start dev environment for optimal experience
  - [x] Add troubleshooting section for common dev issues
  - [x] Update README.md with quick-start dev workflow

- [x] Frontend: Write unit tests for auth persistence
  - [x] Test authStore persistence middleware configuration
  - [x] Test environment detection logic
  - [x] Test migration logic for store version changes
  - [x] Verify persistence only active in development

- [x] Frontend: Write integration tests for dev workflow
  - [x] Test hot refresh preserves auth state in dev mode
  - [x] Test production build excludes persistence
  - [x] Test sessionStorage cleared on logout
  - [x] Test DevBadge rendering in correct environments

- [ ] Manual Testing: Verify end-to-end dev workflow
  - [ ] Start Docker dev environment
  - [ ] Login and verify auth works
  - [ ] Make frontend code change and verify hot refresh
  - [ ] Confirm auth state persists after hot refresh
  - [ ] Test production build to ensure no persistence
  - [ ] Verify sessionStorage cleared on browser close

---

## Summary

**Completed Tasks: 6 of 7** (86% complete)

**Remaining:** Manual testing requires Docker environment to be running

---
