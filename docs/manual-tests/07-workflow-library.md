# 07 - Workflow Library

**Coverage:** Workflow versioning, publishing, copying, product line assignment
**Priority:** P1
**Estimated Time:** 20 minutes
**Prerequisites:** Login as Engineer, existing workflows
**Related Stories:** 3.5, 5.5

---

## Workflow Library View

### Library Display [SMOKE]

- [ ] Navigate to Workflows > Library
- [ ] Verify list of all workflows
- [ ] Verify columns: Name, Status, Version, Product Line, Created, Updated
- [ ] Verify sortable columns

### Filter Workflows

- [ ] Filter by status: "Published"
- [ ] Verify only published workflows show
- [ ] Filter by status: "Draft"
- [ ] Filter by status: "Archived"
- [ ] Filter by product line
- [ ] Search by workflow name

---

## Workflow Versioning

### Create New Version [SMOKE]

- [ ] Find published workflow (v1)
- [ ] Click "Edit" or "Create New Version"
- [ ] Verify new version created (v2 Draft)
- [ ] Verify original v1 unchanged
- [ ] Make changes to v2
- [ ] Publish v2
- [ ] Verify v1 still exists
- [ ] Verify v2 is now latest

### Version History

- [ ] Find workflow with multiple versions
- [ ] Click "Version History" or similar
- [ ] Verify shows:
  - [ ] All versions (v1, v2, etc.)
  - [ ] Date created
  - [ ] Status of each
  - [ ] Who created

### Compare Versions

- [ ] Select two versions
- [ ] Click "Compare" (if available)
- [ ] Verify side-by-side or diff view
- [ ] Verify shows differences

### Rollback to Previous

- [ ] Find workflow with v1 and v2 published
- [ ] Click "Rollback" on v2 (if available)
- [ ] Or create v3 by copying v1
- [ ] Verify can restore previous configuration

---

## In-Progress Strap Handling

### Straps on Old Version

- [ ] Create strap using workflow v1
- [ ] Publish workflow v2
- [ ] Verify existing strap still on v1
- [ ] Complete strap using v1 steps
- [ ] Verify success

### New Straps Use Latest

- [ ] Publish workflow v2
- [ ] Create new strap
- [ ] Verify uses v2 by default
- [ ] (Optional) Verify can select v1 for backward compatibility

---

## Copying Workflows

### Copy as Template [SMOKE]

- [ ] Find existing workflow
- [ ] Click "Copy" button
- [ ] Verify dialog/form opens
- [ ] Enter new name: "Copied Workflow Test"
- [ ] Optionally select different product line
- [ ] Click Copy
- [ ] Verify new workflow created as Draft
- [ ] Verify all steps copied
- [ ] Verify all resource configurations copied

### Copy and Modify

- [ ] Copy workflow
- [ ] Open copied version
- [ ] Modify steps
- [ ] Verify original unchanged
- [ ] Save/publish copied version
- [ ] Verify both exist independently

---

## Product Line Assignment

### Assign to Product Line

- [ ] Create or edit workflow
- [ ] Select product line from dropdown
- [ ] Save workflow
- [ ] Verify product line association saved
- [ ] Filter library by that product line
- [ ] Verify workflow appears

### Multiple Workflows per Product Line

- [ ] Assign workflow A to Product Line X
- [ ] Assign workflow B to Product Line X
- [ ] Filter by Product Line X
- [ ] Verify both workflows appear
- [ ] Verify can select either when creating strap

### Remove Product Line

- [ ] Edit workflow
- [ ] Clear product line selection
- [ ] Save
- [ ] Verify workflow shows "No Product Line"

---

## Workflow Documentation

### Add Notes/Description

- [ ] Edit workflow
- [ ] Add description/notes
- [ ] Enter instructions for users
- [ ] Save
- [ ] View workflow detail
- [ ] Verify notes displayed

### Step Instructions

- [ ] In workflow builder
- [ ] Add detailed instructions to each step
- [ ] Verify instructions saved
- [ ] During production (Kanban)
- [ ] Verify instructions visible to technicians

---

## Workflow Analytics (if available)

### Usage Statistics

- [ ] Find frequently used workflow
- [ ] View analytics/stats
- [ ] Verify shows:
  - [ ] Times used
  - [ ] Straps created
  - [ ] Completion rate
  - [ ] Average duration

### Success/Fail Metrics

- [ ] View workflow metrics
- [ ] Verify shows success rate
- [ ] Verify shows where failures occur (which step)

---

## Archive and Restore

### Archive Published Workflow

- [ ] Find published workflow
- [ ] Ensure no in-progress straps using it
- [ ] Click "Archive"
- [ ] Verify confirmation prompt
- [ ] Confirm
- [ ] Verify status: "Archived"
- [ ] Verify not available for new straps

### Restore Archived

- [ ] Find archived workflow
- [ ] Click "Restore" or "Unarchive"
- [ ] Verify status returns to "Published" (or Draft)
- [ ] Verify available for new straps

### Archive with Active Straps

- [ ] Find workflow with in-progress straps
- [ ] Attempt to archive
- [ ] Verify warning about active straps
- [ ] Verify can proceed (archive) but straps continue

---

## Import/Export Workflows

### Export Workflow

- [ ] Click "Export" on workflow
- [ ] Verify JSON file downloads
- [ ] Open file
- [ ] Verify contains all workflow configuration

### Import Workflow

- [ ] Click "Import Workflow"
- [ ] Select exported JSON file
- [ ] Verify preview shows workflow
- [ ] Confirm import
- [ ] Verify workflow created as Draft
- [ ] Verify all steps imported

### Import Between Environments

- [ ] Export from one environment
- [ ] Import into different environment
- [ ] Verify component references validated
- [ ] Handle missing components (warning/mapping)

---

## Notes/Issues Found

| Test | Status | Notes |
|------|--------|-------|
|      |        |       |

---

**Previous:** [06 - Workflow Builder](./06-workflow-builder.md)
**Next:** [08 - Production Kanban](./08-production-kanban.md)
