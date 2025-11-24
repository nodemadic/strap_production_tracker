# Tasks / Subtasks

- [ ] Backend: Create search API endpoint and service (AC: 7)
  - [ ] Create `/straps/search` POST endpoint in `apps/api/src/controllers/strap-search.controller.ts`
  - [ ] Implement `strapSearchService` in `apps/api/src/services/strap-search.service.ts`
  - [ ] Create Zod schema for search request validation in `apps/api/src/schemas/strap-search.schema.ts`
  - [ ] Implement efficient database queries with component filtering using Prisma JSONB queries
  - [ ] Add database indexes for component search performance (currentStepIndex, status, components JSONB)
  - [ ] **🛑 APPROVAL CHECKPOINT:** Review search service implementation before proceeding to saved search functionality
  - [ ] Unit test search service with various filter combinations in `apps/api/tests/unit/services/strap-search.service.test.ts`
  - [ ] Integration test search API endpoint in `apps/api/tests/integration/api/strap-search.test.ts`

- [ ] Backend: Implement saved search functionality (AC: 5)
  - [ ] Create `SavedSearch` Prisma schema with user association
  - [ ] **🛑 APPROVAL CHECKPOINT:** Review SavedSearch schema design before generating migration
  - [ ] Generate Prisma migration for saved_searches table
  - [ ] Create saved search CRUD endpoints in `apps/api/src/controllers/saved-search.controller.ts`
  - [ ] Implement saved search service in `apps/api/src/services/saved-search.service.ts`
  - [ ] Unit test saved search service in `apps/api/tests/unit/services/saved-search.service.test.ts`
  - [ ] Integration test saved search endpoints in `apps/api/tests/integration/api/saved-search.test.ts`

- [ ] Backend: Add CSV export functionality (AC: 4)
  - [ ] Install csv-writer or json2csv library if not present
  - [ ] Create `/straps/search/export` endpoint in strap-search.controller.ts
  - [ ] Implement CSV formatting with strap details and component list
  - [ ] Add proper Content-Type and Content-Disposition headers for download
  - [ ] Unit test CSV export formatting in `apps/api/tests/unit/services/strap-search.service.test.ts`

- [ ] Frontend: Create search interface component (AC: 1, 2, 3)
  - [ ] **🛑 APPROVAL CHECKPOINT:** Review backend API implementation and confirm interface contract before starting frontend
  - [ ] Create `StrapSearchPage` component in `apps/web/src/pages/Search/StrapSearchPage.tsx`
  - [ ] Create `SearchFilters` component in `apps/web/src/components/search/SearchFilters.tsx`
  - [ ] Implement multi-component filter dropdowns using MUI Autocomplete with multiple selection
  - [ ] Add status filter checkboxes for in-production and completed straps
  - [ ] Create search service client in `apps/web/src/services/searchService.ts`
  - [ ] Implement search results data grid using MUI DataGrid
  - [ ] Display strap UID, status, workflow name, component list in results
  - [ ] **MANUAL TEST:** Verify search interface renders correctly with filter controls and empty results state
  - [ ] **MANUAL TEST:** Select multiple components from dropdown and verify they appear as chips/tags
  - [ ] **MANUAL TEST:** Apply filters and verify results display in data grid with correct columns
  - [ ] **MANUAL TEST:** Verify search works with different component combinations (2-5 components)
  - [ ] **MANUAL TEST:** Test with no filters selected - should return all straps or show validation message

- [ ] Frontend: Add saved search management (AC: 5)
  - [ ] Create `SavedSearchManager` component in `apps/web/src/components/search/SavedSearchManager.tsx`
  - [ ] Implement save current search dialog with name input
  - [ ] Add saved searches dropdown to load previous searches
  - [ ] Create saved search service in `apps/web/src/services/savedSearchService.ts`
  - [ ] Implement delete saved search functionality
  - [ ] **MANUAL TEST:** Create a new saved search with filters selected - verify it appears in saved searches dropdown
  - [ ] **MANUAL TEST:** Load a saved search - verify filters are populated correctly
  - [ ] **MANUAL TEST:** Delete a saved search - verify it's removed from the dropdown
  - [ ] **MANUAL TEST:** Try to save a search without a name - verify validation error appears
  - [ ] **MANUAL TEST:** Create multiple saved searches (3-5) and verify all are accessible

- [ ] Frontend: Implement CSV export (AC: 4)
  - [ ] Add "Export to CSV" button to search results
  - [ ] Implement download trigger using Blob and URL.createObjectURL
  - [ ] Handle loading state during export
  - [ ] Add error handling for failed exports
  - [ ] **MANUAL TEST:** Click export button with search results - verify CSV file downloads
  - [ ] **MANUAL TEST:** Open downloaded CSV in Excel/Sheets - verify all columns present (UID, status, workflow, components)
  - [ ] **MANUAL TEST:** Verify component list is properly formatted in CSV (readable, not JSON blob)
  - [ ] **MANUAL TEST:** Export large result set (100+ straps) - verify loading indicator shows and export completes
  - [ ] **MANUAL TEST:** Try export with network disconnected - verify error message displays

- [ ] Frontend: Add search to routing and navigation
  - [ ] Add `/search` route to `apps/web/src/routes/index.tsx`
  - [ ] Add search link to main navigation menu
  - [ ] Implement AuthGuard protection with Engineer role requirement
  - [ ] **MANUAL TEST:** Navigate to /search directly via URL - verify page loads
  - [ ] **MANUAL TEST:** Click search link in navigation menu - verify navigation works
  - [ ] **MANUAL TEST:** Log in as non-Engineer user - verify search is not accessible (403 or hidden nav item)
  - [ ] **MANUAL TEST:** Log in as Engineer - verify search is accessible

- [ ] Performance: Optimize search queries (AC: 6)
  - [ ] **🛑 APPROVAL CHECKPOINT:** Review all frontend components before starting performance optimization
  - [ ] Add database indexes on straps table: (status, currentStepIndex)
  - [ ] Add GIN index on components JSONB column for component filtering
  - [ ] Implement query result pagination with cursor-based pagination
  - [ ] Add Redis caching for frequent search queries (5-minute TTL)
  - [ ] **🛑 APPROVAL CHECKPOINT:** Review Redis caching implementation strategy before implementation
  - [ ] Performance test with 10,000+ strap records to validate <1s response time
  - [ ] Load test search endpoint in `apps/api/tests/integration/performance/strap-search.perf.test.ts`
  - [ ] **MANUAL TEST:** Execute search with 10,000+ straps in database - measure response time (should be <1s)
  - [ ] **MANUAL TEST:** Execute same search twice - verify second request is faster (cache hit)
  - [ ] **MANUAL TEST:** Verify pagination works - load page 1, then page 2, verify no duplicate results

- [ ] **🛑 FINAL APPROVAL CHECKPOINT:** Complete all manual tests and request final review before marking story complete
  - [ ] Verify all backend tests pass (unit, integration, performance)
  - [ ] Verify all MANUAL TEST items completed successfully
  - [ ] Demo complete search workflow to Product Owner
  - [ ] Confirm all acceptance criteria met
