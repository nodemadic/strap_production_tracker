/**
 * Workflow Builder Page
 * Story 3.2: Drag-and-Drop Workflow Builder - Main Page
 * Integrates canvas, library, configuration panels
 */

import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Typography,
  Button,
  Grid,
  Paper,
  Alert,
  Chip,
} from '@mui/material';
import { Save, PlayArrow, CloudDone, CloudQueue, Error as ErrorIcon, ContentCopy } from '@mui/icons-material';
import { DragEndEvent } from '@dnd-kit/core';
import { useWorkflowStore } from '@/stores/workflowStore';
import { workflowService } from '@/services/api/workflowService';
import { WorkflowCanvas } from '@/components/workflow/WorkflowCanvas';
import { StepLibrary, StepType } from '@/components/workflow/StepLibrary';
import { StepConfigPanel } from '@/components/workflow/StepConfigPanel';
import { ConsumptionPreview } from '@/components/workflow/ConsumptionPreview';
import { ResourceAllocationCheck } from '@/components/workflow/ResourceAllocationCheck';
import { useAutoSave } from '@/hooks/useAutoSave';
import { useWorkflowValidation } from '@/hooks/useWorkflowValidation';
import type { WorkflowStep } from '@shared/types/workflow';

/**
 * WorkflowBuilder - Main page for creating/editing workflows
 */
export const WorkflowBuilder: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const {
    currentWorkflow,
    steps,
    isDirty,
    loadWorkflow,
    addStep,
    validationErrors,
    validationWarnings,
    selectedStepId,
    setSelectedStep,
  } = useWorkflowStore();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // AC #7: Auto-save functionality
  const saveStatus = useAutoSave(id);

  // AC #4: Live validation
  useWorkflowValidation();

  // Load workflow on mount
  useEffect(() => {
    if (id) {
      loadWorkflowData(id);
    }
  }, [id]);

  const loadWorkflowData = async (workflowId: string) => {
    try {
      setLoading(true);
      const workflow = await workflowService.getWorkflowById(workflowId);
      loadWorkflow(workflow);
    } catch (err: any) {
      setError(err.message || 'Failed to load workflow');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!currentWorkflow) return;

    try {
      setLoading(true);
      await workflowService.updateWorkflow(currentWorkflow.id, {
        name: currentWorkflow.name,
        description: currentWorkflow.description,
        steps: Array.from(steps.values()),
      });
      useWorkflowStore.getState().markSaved();
      alert('Workflow saved successfully');
    } catch (err: any) {
      setError(err.message || 'Failed to save workflow');
    } finally {
      setLoading(false);
    }
  };

  const handleTest = async () => {
    if (!currentWorkflow) return;

    try {
      setLoading(true);
      const result = await workflowService.testWorkflow(currentWorkflow.id);

      if (result.success) {
        alert(`Test successful!\nTotal duration: ${result.totalDuration} minutes`);
      } else {
        alert('Test failed - see validation errors');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to test workflow');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Handle workflow duplication (AC #6)
   */
  const handleDuplicate = async () => {
    if (!currentWorkflow) return;

    try {
      setLoading(true);
      const duplicated = await workflowService.duplicateWorkflow(currentWorkflow.id);
      navigate(`/workflows/${duplicated.id}/edit`);
    } catch (err: any) {
      setError(err.message || 'Failed to duplicate workflow');
    } finally {
      setLoading(false);
    }
  };

  /**
   * Handle drag end - Add new step from library to canvas
   */
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    // Check if dropped on canvas
    if (over && over.id === 'workflow-canvas') {
      const dragData = active.data.current;

      // Check if dragging a step template from library
      if (dragData?.type === 'step-template') {
        const stepType = dragData.stepType as StepType;

        // Create new step
        const newStep: WorkflowStep = {
          id: `step-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          order: steps.size,
          name: `${stepType} Step`,
          type: stepType,
          requiredComponents: [],
          estimatedDuration: 0,
        };

        // Add to store
        addStep(newStep);
      }
    }
  };

  if (loading && !currentWorkflow) {
    return (
      <Container>
        <Box mt={4}>
          <Typography>Loading workflow...</Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="xl">
      <Box mt={4} mb={4}>
        {/* Header */}
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <Typography variant="h4">
            {currentWorkflow?.name || 'New Workflow'}
          </Typography>

          <Box display="flex" gap={2} alignItems="center">
            {/* Auto-save status indicator (AC #7) */}
            {saveStatus === 'saving' && (
              <Chip
                icon={<CloudQueue />}
                label="Saving..."
                size="small"
                color="info"
                variant="outlined"
              />
            )}
            {saveStatus === 'saved' && (
              <Chip
                icon={<CloudDone />}
                label="Saved"
                size="small"
                color="success"
                variant="outlined"
              />
            )}
            {saveStatus === 'error' && (
              <Chip
                icon={<ErrorIcon />}
                label="Save failed"
                size="small"
                color="error"
                variant="outlined"
              />
            )}

            <Button
              variant="outlined"
              startIcon={<ContentCopy />}
              onClick={handleDuplicate}
              disabled={loading || !currentWorkflow}
            >
              Duplicate
            </Button>

            <Button
              variant="outlined"
              startIcon={<PlayArrow />}
              onClick={handleTest}
              disabled={loading || !currentWorkflow}
            >
              Test
            </Button>

            <Button
              variant="contained"
              startIcon={<Save />}
              onClick={handleSave}
              disabled={loading || !isDirty}
            >
              Save
            </Button>
          </Box>
        </Box>

        {/* Error Alert */}
        {error && (
          <Alert severity="error" onClose={() => setError(null)} sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {/* Validation Errors */}
        {validationErrors.length > 0 && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {validationErrors.length} validation error(s) found
          </Alert>
        )}

        {/* Validation Warnings */}
        {validationWarnings.length > 0 && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {validationWarnings.length} warning(s)
          </Alert>
        )}

        {/* Main Content */}
        <Grid container spacing={3}>
          {/* Left: Step Library */}
          <Grid item xs={3}>
            <StepLibrary />
          </Grid>

          {/* Center: Canvas */}
          <Grid item xs={6}>
            <WorkflowCanvas
              workflowId={currentWorkflow?.id}
              steps={Array.from(steps.values())}
              onStepClick={setSelectedStep}
              onDragEnd={handleDragEnd}
              validationErrors={validationErrors}
            />
          </Grid>

          {/* Right: Configuration Panel */}
          <Grid item xs={3}>
            <StepConfigPanel stepId={selectedStepId} />
          </Grid>
        </Grid>

        {/* Story 3.3: Resource Consumption Preview and Validation */}
        {currentWorkflow && (
          <Grid container spacing={3} mt={2}>
            {/* Consumption Preview */}
            <Grid item xs={6}>
              <ConsumptionPreview
                workflowId={currentWorkflow.id}
                parameters={{}}
                autoRefresh={false}
              />
            </Grid>

            {/* Bulk Resource Allocation Check */}
            <Grid item xs={6}>
              <ResourceAllocationCheck workflowId={currentWorkflow.id} />
            </Grid>
          </Grid>
        )}
      </Box>
    </Container>
  );
};
