# Story 5.5: Workflow Versioning and Copying

## Status
Draft

## Story

**As an** engineer,
**I want to** update workflows (creating new versions) and copy existing workflows as templates,
**so that** I can iterate on production processes while preserving historical data.

## Background

The current workflow system supports versioning but lacks the ability to:
1. Automatically create new versions when updating published workflows
2. Copy an existing workflow to use as a starting point for a new workflow

This story enhances the workflow management system to support proper version control and workflow templating. For example, an engineer might want to copy the "Respiration" workflow and modify it slightly to create a "Canine Respiration" workflow.

## Acceptance Criteria

1. **Version on Update**: Updating a published workflow creates a new version (original preserved)
2. **In-Progress Strap Isolation**: Straps in progress remain on their original workflow version (via workflowSnapshot)
3. **New Straps Use Latest Version**: New straps use the latest published workflow version by default
4. **Copy Workflow**: Engineers can copy any existing workflow to create a new draft
5. **Complete Copy**: Copied workflows include all steps, resource consumption rules, and configuration
6. **Version History**: View all versions of a workflow with dates and change summaries
7. **Version Comparison**: Ability to view/compare workflow versions side-by-side

## Dependencies

- Story 3.1: Workflow Data Model and Engine
- Story 3.2: Drag-and-Drop Workflow Builder UI
- Story 5.4: Product Line Management (for workflow assignment)

## Out of Scope

- Automatic workflow upgrade migration for in-progress straps
- Rollback functionality (revert to previous version)
- Branch/merge workflows (Git-style)
- Collaborative workflow editing with conflict resolution

## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-11-29 | 0.1 | Initial story draft | SM Agent |
| 2025-11-29 | 0.2 | Removed automated frontend tests; frontend is manual testing only | SM Agent |
| 2025-11-30 | 0.3 | PO Validation: Removed AC #2 (Draft Updates) to align with epic; Fixed Task 1.5 hallucination; Sharded into separate files | Sarah (PO Agent) |
| 2025-11-30 | 0.4 | Dev Notes clarifications: Distinguished copyWorkflow() vs duplicate() methods; Added CopyWorkflowRequest type; Enhanced WorkflowComparison/WorkflowDiff type definitions; Clarified frontend service modifications | Sarah (PO Agent) |
