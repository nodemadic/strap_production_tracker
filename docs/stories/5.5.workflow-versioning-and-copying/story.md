# Story 5.5: Workflow Versioning and Copying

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
3. **Default to Latest**: New straps use the latest published workflow version by default
4. **Copy Workflow**: Engineers can copy any existing workflow to create a new draft
5. **Complete Copy**: Copied workflows include all steps, resource consumption rules, and configuration
6. **Version History**: View all versions of a workflow with dates and change summaries
7. **Version Comparison**: Ability to view/compare workflow versions side-by-side

## Technical Notes

### Workflow Versioning Behavior

**Current State:**
- Workflow model has `version` field
- Straps store `workflowSnapshot` (frozen copy at strap creation)
- Unique constraint on `[name, version]`

**Enhanced Behavior:**

1. **Draft Workflow Updates**: Updates modify the draft in place (no new version)
2. **Published Workflow Updates**:
   - System creates a new version (version + 1)
   - Original version is marked as `Archived`
   - New version starts as `Draft` until explicitly published
3. **Archived Workflows**: Read-only, cannot be modified, visible in history

### Copy Workflow Logic

```typescript
async function copyWorkflow(sourceId: string, newName: string): Promise<Workflow> {
  const source = await getWorkflow(sourceId);

  return createWorkflow({
    name: newName,
    version: 1,
    productLine: source.productLine, // Can be changed later
    steps: source.steps, // Deep copy
    status: WorkflowStatus.Draft,
    description: `Copied from ${source.name} v${source.version}`,
    documentation: source.documentation,
    tags: [...source.tags],
    sizeConfiguration: source.sizeConfiguration,
  });
}
```

### Version History Query

```typescript
async function getWorkflowVersionHistory(workflowName: string): Promise<WorkflowVersion[]> {
  return prisma.workflow.findMany({
    where: { name: workflowName },
    orderBy: { version: 'desc' },
    select: {
      id: true,
      version: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      updatedBy: true,
      description: true,
    }
  });
}
```

### API Endpoints

- `POST /api/v1/workflows/:id/copy` - Copy workflow as new draft
  - Body: `{ name: string, productLineId?: string }`
- `GET /api/v1/workflows/:id/versions` - Get version history for workflow
- `GET /api/v1/workflows/:id/compare/:otherId` - Compare two workflow versions
- `PUT /api/v1/workflows/:id` - Update workflow (creates new version if published)

### UI Considerations

1. **Copy Button**: Available on workflow detail/list views
2. **Copy Dialog**: Prompts for new workflow name, optional product line selection
3. **Version Indicator**: Show current version number on workflow cards/headers
4. **History Panel**: Expandable panel showing version timeline
5. **Comparison View**: Side-by-side diff of two workflow versions

## Dependencies

- Story 3.1: Workflow Data Model and Engine
- Story 3.2: Drag-and-Drop Workflow Builder UI
- Story 5.4: Product Line Management (for workflow assignment)

## Out of Scope

- Automatic workflow upgrade migration for in-progress straps
- Rollback functionality (revert to previous version)
- Branch/merge workflows (Git-style)
- Collaborative workflow editing with conflict resolution
