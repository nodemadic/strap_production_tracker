# Acceptance Criteria - Story 5.5: Workflow Versioning and Copying

## AC-1: Version on Update (Published Workflows)
**Given** a workflow with status "Published"
**When** an engineer updates the workflow (modifies steps, resources, etc.)
**Then**
- A new version is created (version number increments)
- The original version is preserved with status "Archived"
- The new version starts with status "Draft"

## AC-2: Draft Updates (No New Version)
**Given** a workflow with status "Draft"
**When** an engineer updates the workflow
**Then** the changes are saved in place (no new version created)

## AC-3: In-Progress Strap Isolation
**Given** straps are in progress using workflow "Respiration v1"
**When** workflow "Respiration v2" is published
**Then**
- In-progress straps continue using their workflowSnapshot (v1)
- No changes affect straps already in production

## AC-4: New Straps Use Latest Version
**Given** workflow "Respiration" has versions v1 (Archived) and v2 (Published)
**When** a new strap is created for the Respiration product line
**Then**
- The strap uses v2 as its workflow
- The workflowSnapshot contains the v2 workflow definition

## AC-5: Copy Workflow
**Given** an existing workflow "Respiration v2"
**When** an engineer clicks "Copy Workflow" and enters name "Canine Respiration"
**Then**
- A new workflow "Canine Respiration v1" is created
- Status is "Draft"
- All steps, resource consumption rules, and configuration are copied
- Description notes it was copied from "Respiration v2"

## AC-6: Version History
**Given** a workflow "Respiration" with multiple versions
**When** an engineer views the workflow details
**Then** they can see:
- List of all versions with version numbers
- Status of each version (Draft, Published, Archived)
- Created/updated dates
- Who made the changes

## AC-7: Version Comparison
**Given** two versions of the same workflow exist
**When** an engineer selects "Compare Versions"
**Then** they can view:
- Side-by-side comparison of workflow steps
- Highlighted differences (added, removed, modified steps)
- Resource consumption changes
