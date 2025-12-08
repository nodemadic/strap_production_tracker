# 11 - Search & Filters

**Coverage:** Advanced component search, saved searches, filter combinations
**Priority:** P2
**Estimated Time:** 20 minutes
**Prerequisites:** Login as Engineer
**Related Stories:** 5.3

---

## Test Setup (Create Your Own Data)

Search testing requires straps with various component combinations to demonstrate filtering.

### Ensure Straps with Different Components Exist
- [ ] Verify you have at least 10 straps (from previous tests)
- [ ] Straps should have different:
  - [ ] Product lines (if multiple exist)
  - [ ] Statuses (In Progress, Completed, Scrapped)
  - [ ] Component combinations
- [ ] If insufficient variety, create additional straps with different configurations

### Quick Data Creation (if needed)
- [ ] Create 2-3 different product lines
- [ ] Create 5 straps for each product line
- [ ] Complete some, leave others in progress
- [ ] Scrap 1-2 for variety

---

## Search Page Access

### Navigate to Search [SMOKE]

- [ ] Click Search in navigation
- [ ] Verify search page loads
- [ ] Verify search form/filters displayed
- [ ] Verify results area visible

---

## Basic Search

### Simple Text Search

- [ ] Enter strap UID in search field
- [ ] Click Search or press Enter
- [ ] Verify matching strap found
- [ ] Verify result shows strap details

### Search by Partial UID

- [ ] Enter partial UID (e.g., "RESP-2025")
- [ ] Verify all matching straps returned
- [ ] Verify sorted by relevance or date

---

## Component-Based Search

### Filter by Single Component [SMOKE]

- [ ] Select component filter dropdown
- [ ] Choose specific component (e.g., "Enclosure D-100")
- [ ] Search
- [ ] Verify only straps with that component shown
- [ ] Verify results show component names (not SKUs)

### Filter by Multiple Components [SMOKE]

- [ ] Add first component filter: Enclosure D-100
- [ ] Add second component filter: PCB Model X
- [ ] Search
- [ ] Verify only straps with BOTH components shown
- [ ] Verify AND logic applied

### Filter by Component Category

- [ ] Select category: "Enclosures"
- [ ] Search
- [ ] Verify straps with any enclosure type shown
- [ ] Add specific enclosure filter
- [ ] Verify narrows results

### Component Name Display

- [ ] Search for straps
- [ ] Verify results show component NAMES
- [ ] Verify SKUs not displayed (or secondary)
- [ ] Click result to view detail
- [ ] Verify component names in detail view

---

## Status Filters

### Filter by Strap Status

- [ ] Filter: Status = "Completed"
- [ ] Verify only completed straps shown
- [ ] Filter: Status = "In Progress"
- [ ] Verify only production straps shown
- [ ] Filter: Status = "Scrapped"
- [ ] Verify scrapped straps shown

### Combine Status with Component

- [ ] Filter: Enclosure D-100 + Status = Completed
- [ ] Verify combined filter works
- [ ] Verify results match both criteria

---

## Date Range Filters

### Filter by Creation Date

- [ ] Set start date: 30 days ago
- [ ] Set end date: today
- [ ] Search
- [ ] Verify only straps in range shown

### Filter by Completion Date

- [ ] Filter: Completed straps
- [ ] Set completion date range
- [ ] Verify results match date criteria

---

## Search Results

### Result Display [SMOKE]

- [ ] Perform search with results
- [ ] Verify results table shows:
  - [ ] Strap UID
  - [ ] Product Line
  - [ ] Status
  - [ ] Key components
  - [ ] Creation date
  - [ ] Completion date (if applicable)

### Result Count

- [ ] Perform search
- [ ] Verify total count displayed
- [ ] Verify pagination if > 10 results

### Sort Results

- [ ] Click column header to sort
- [ ] Verify ascending sort
- [ ] Click again for descending
- [ ] Verify sort order correct

### Click to View Detail

- [ ] Click on search result row
- [ ] Verify navigates to strap detail
- [ ] Or opens detail modal

---

## Export Results

### Export to CSV

- [ ] Perform search with results
- [ ] Click "Export" button
- [ ] Verify CSV downloads
- [ ] Open CSV
- [ ] Verify contains search results
- [ ] Verify columns match display

### Export Filtered Results

- [ ] Apply multiple filters
- [ ] Export
- [ ] Verify only filtered results in CSV

---

## Saved Searches

### Save Search [SMOKE]

- [ ] Configure search filters
- [ ] Click "Save Search"
- [ ] Enter name: "D-100 Completed Straps"
- [ ] Save
- [ ] Verify success message
- [ ] Verify appears in saved searches list

### Load Saved Search

- [ ] Click saved search from list
- [ ] Verify filters populated
- [ ] Verify search executes
- [ ] Verify results match saved criteria

### Edit Saved Search

- [ ] Load saved search
- [ ] Modify filters
- [ ] Save (update)
- [ ] Verify changes saved

### Delete Saved Search

- [ ] Find saved search
- [ ] Click delete
- [ ] Confirm
- [ ] Verify removed from list

### Saved Search per User

- [ ] Login as User A, create saved search
- [ ] Login as User B
- [ ] Verify User A's saved search not visible
- [ ] (Or verify shared searches if that's intended behavior)

---

## Search Performance

### Large Result Set

- [ ] Search with broad filters (many results)
- [ ] Verify results return in < 1 second
- [ ] Verify pagination handles many results
- [ ] Verify no browser freeze

### Complex Query

- [ ] Apply 4+ filters
- [ ] Search
- [ ] Verify responds quickly
- [ ] Verify results accurate

---

## API Verification

### Search API

```bash
curl "http://localhost:3001/api/v1/straps/search?component=ENC-D100&status=completed" \
  -H "Authorization: Bearer TOKEN"
```

- [ ] Returns HTTP 200
- [ ] Response contains matching straps
- [ ] Response time < 1 second

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [10 - Orders & Allocation](./10-orders-allocation.md)
**Next:** [12 - Product Lines](./12-product-lines.md)
