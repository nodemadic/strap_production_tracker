# Acceptance Criteria

1. Auth state persists through hot refresh in development mode only
2. Production security model remains unchanged (no localStorage tokens in prod)
3. Development environment clearly indicated with visual badge/indicator
4. Hot refresh preserves Zustand store state for auth during development
5. sessionStorage used for dev persistence (cleared on browser close)
6. Environment detection works correctly across Docker and local environments
7. Documentation updated with development workflow best practices

---
