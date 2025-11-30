/**
 * Workflow Builder Page
 * Story 3.2: Drag-and-Drop Workflow Builder - Main Page
 * Story 3.4: Workflow Validation and Testing - Integration
 * Integrates canvas, library, configuration panels, validation, and testing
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
  Tabs,
  Tab,
  TextField,
  IconButton,
} from '@mui/material';
import { Save, PlayArrow, CloudDone, CloudQueue, Error as ErrorIcon, ContentCopy, CheckCircle, Edit as EditIcon, Check as CheckIcon, Close as CloseIcon } from '@mui/icons-material';
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { useWorkflowStore } from '@/stores/workflowStore';
import { workflowService } from '@/services/api/workflowService';
import { WorkflowCanvas } from '@/components/workflow/WorkflowCanvas';
import { StepLibrary, StepType } from '@/components/workflow/StepLibrary';
import { StepConfigPanel } from '@/components/workflow/StepConfigPanel';
import { ConsumptionPreview } from '@/components/workflow/ConsumptionPreview';
import { ResourceAllocationCheck } from '@/components/workflow/ResourceAllocationCheck';
import { WorkflowValidationPanel } from '@/components/workflow/WorkflowValidationPanel';
import { DryRunDebugger } from '@/components/workflow/DryRunDebugger';
import { TestDataGenerator } from '@/components/workflow/TestDataGenerator';
import { PerformanceAnalysis } from '@/components/workflow/PerformanceAnalysis';
import { ValidationHistory } from '@/components/workflow/ValidationHistory';
import { SizeConfigurationField } from '@/components/workflow/SizeConfigurationField';
import { CopyWorkflowDialog } from '@/components/workflow/CopyWorkflowDialog';
import { useAutoSave } from '@/hooks/useAutoSave';
import { useWorkflowValidation } from '@/hooks/useWorkflowValidation';
import type { Workflow, WorkflowStep, TestDataRequest, DryRunRequest, SizeConfiguration } from '@shared/types/workflow';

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
    updateStep,
    removeStep,
    reorderSteps,
    validationErrors,
    validationWarnings,
    selectedStepId,
    setSelectedStep,
    // Story 3.4: Validation and Testing state
    validationResult,
    dryRunResult,
    validationHistory,
    isValidating,
    isRunningDryRun,
    isLoadingHistory,
    setValidationResult,
    setDryRunResult,
    setValidationHistory,
    setValidating,
    setRunningDryRun,
    setLoadingHistory,
  } = useWorkflowStore();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testDataResult, setTestDataResult] = useState<any>(null);
  const [isGeneratingTestData, setIsGeneratingTestData] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sizeConfiguration, setSizeConfiguration] = useState<SizeConfiguration | undefined>(
    currentWorkflow?.sizeConfiguration
  );

  // Story 3.4: Tab state for validation/testing section
  const [validationTab, setValidationTab] = useState(0);

  // Story 5.5: Copy workflow dialog state
  const [copyDialogOpen, setCopyDialogOpen] = useState(false);

  // Workflow name editing state
  const [workflowName, setWorkflowName] = useState(currentWorkflow?.name || '');
  const [isEditingName, setIsEditingName] = useState(false);

  // Configure drag sensors with activation constraint to prevent conflicts with clicks
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // Require 8px movement before drag starts
      },
    })
  );

  // AC #7: Auto-save functionality
  const saveStatus = useAutoSave(id);

  // AC #4: Live validation
  useWorkflowValidation();

  // Load workflow on mount
  useEffect(() => {
    if (id === 'new') {
      // Initialize a new blank workflow synchronously
      const newWorkflow: Workflow = {
        id: '',
        name: 'New Workflow',
        description: '',
        productLine: 'Respiration',
        status: 'Draft',
        version: 1,
        steps: [],
        createdBy: '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      // Load immediately without async delay
      loadWorkflow(newWorkflow);
      setSizeConfiguration(undefined);
      setLoading(false);
      setError(null);
    } else if (id) {
      loadWorkflowData(id);
    }
  }, [id]);

  const loadWorkflowData = async (workflowId: string) => {
    try {
      setLoading(true);
      setError(null);
      const workflow = await workflowService.getWorkflowById(workflowId);

      // Transform steps to match expected format
      if (!workflow.steps) {
        workflow.steps = [];
      } else {
        // Transform database format to frontend format
        workflow.steps = workflow.steps.map((step: any, index: number) => ({
          id: step.id || `step-${workflowId}-${step.stepNumber || index}`,
          order: step.order !== undefined ? step.order : (step.stepNumber || index),
          name: step.name || '',
          type: step.type || 'Standard',
          requiredComponents: step.requiredComponents || [],
          conditionalComponents: step.conditionalComponents || [],
          estimatedDuration: step.estimatedDuration || 0,
          instructions: step.instructions || step.description || '',
          validationRules: step.validationRules || {},
        }));
      }

      // Set size configuration from loaded workflow
      setSizeConfiguration(workflow.sizeConfiguration);

      loadWorkflow(workflow);
      setWorkflowName(workflow.name);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || err.message || 'Failed to load workflow');
    } finally {
      setLoading(false);
    }
  };

  // Update workflowName when currentWorkflow changes
  useEffect(() => {
    if (currentWorkflow?.name) {
      setWorkflowName(currentWorkflow.name);
    }
  }, [currentWorkflow?.name]);

  const handleSave = async () => {
    if (!currentWorkflow) return;

    try {
      setLoading(true);
      // Transform steps back to database format
      const stepsForSave = Array.from(steps.values()).map((step, index) => ({
        id: step.id,
        order: step.order !== undefined ? step.order : index,
        name: step.name,
        instructions: step.instructions || '',
        estimatedDuration: step.estimatedDuration || 0,
        type: step.type,
        requiredComponents: step.requiredComponents || [],
        conditionalComponents: step.conditionalComponents || [],
        validationRules: step.validationRules || {},
      }));

      // Check if this is a new workflow (no ID or ID is 'new')
      if (!currentWorkflow.id || currentWorkflow.id === '' || id === 'new') {
        // Create new workflow
        const created = await workflowService.createWorkflow({
          name: currentWorkflow.name,
          description: currentWorkflow.description,
          productLine: currentWorkflow.productLine,
          steps: stepsForSave,
          sizeConfiguration,
        });

        // Navigate to the edit page with the new ID
        navigate(`/workflows/${created.id}/edit`);
        alert('Workflow created successfully');
      } else {
        // Update existing workflow
        await workflowService.updateWorkflow(currentWorkflow.id, {
          name: currentWorkflow.name,
          description: currentWorkflow.description,
          steps: stepsForSave,
          sizeConfiguration,
        });
        useWorkflowStore.getState().markSaved();
        alert('Workflow saved successfully');
      }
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
   * Handle workflow copy - opens dialog (Story 5.5)
   */
  const handleCopyClick = () => {
    setCopyDialogOpen(true);
  };

  /**
   * Handle successful workflow copy
   */
  const handleCopySuccess = (newWorkflow: Workflow) => {
    navigate(`/workflows/${newWorkflow.id}/edit`);
  };

  /**
   * Handle workflow name change
   */
  const handleNameChange = async () => {
    if (!currentWorkflow || !workflowName.trim() || workflowName === currentWorkflow.name) {
      setIsEditingName(false);
      setWorkflowName(currentWorkflow?.name || '');
      return;
    }

    try {
      setLoading(true);
      await workflowService.updateWorkflow(currentWorkflow.id, { name: workflowName.trim() });
      // Reload to get the updated workflow
      if (id) {
        await loadWorkflowData(id);
      }
      setIsEditingName(false);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to update workflow name');
      setWorkflowName(currentWorkflow.name);
      setIsEditingName(false);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Handle drag start - Track what's being dragged
   */
  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  /**
   * Handle drag over - Support insertion between steps
   */
  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;

    if (!over) return;

    const dragData = active.data.current;

    // Allow dragging step templates over existing steps for insertion
    if (dragData?.type === 'step-template' && over.data.current?.type === 'step') {
      // Visual feedback handled by DndKit
      return;
    }
  };

  /**
   * Handle drag end - Add new step from library or reorder existing steps
   */
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    setActiveId(null); // Clear active drag state

    if (!over) return;

    const dragData = active.data.current;
    const overData = over.data.current;

    // SCENARIO 1: Dragging a step template from library
    if (dragData?.type === 'step-template') {
      const stepType = dragData.stepType as StepType;

      // Get sorted steps for proper ordering
      const sortedSteps = Array.from(steps.values()).sort((a, b) => a.order - b.order);

      let insertIndex: number;

      // If dropped on a step, insert at that position
      if (overData?.type === 'step') {
        insertIndex = sortedSteps.findIndex(s => s.id === over.id);
        if (insertIndex === -1) {
          insertIndex = sortedSteps.length; // fallback to end
        }
      } else {
        // Dropped on canvas - add to end
        insertIndex = sortedSteps.length;
      }

      // Create new step with proper order
      const newStep: WorkflowStep = {
        id: `step-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        order: insertIndex,
        name: `${stepType} Step`,
        type: stepType,
        requiredComponents: [],
        estimatedDuration: 0,
      };

      // Update orders of existing steps that come after the insertion point
      const updatedStepIds: string[] = [];
      sortedSteps.forEach((step, index) => {
        if (index >= insertIndex) {
          updatedStepIds.push(step.id);
        }
      });

      // First add the new step
      addStep(newStep);

      // Then update the order of steps that come after
      updatedStepIds.forEach((stepId, idx) => {
        const step = steps.get(stepId);
        if (step) {
          updateStep(stepId, { order: insertIndex + 1 + idx });
        }
      });

      return;
    }

    // SCENARIO 2: Reordering existing steps within canvas
    if (dragData?.type === 'step' && active.id !== over.id) {
      // Handle reordering between existing steps or on another step
      if (overData?.type === 'step' || over.id === 'workflow-canvas') {
        // Get sorted steps
        const sortedSteps = Array.from(steps.values()).sort((a, b) => a.order - b.order);
        const stepIds = sortedSteps.map(s => s.id);

        // Find old and new indices
        const oldIndex = stepIds.indexOf(active.id as string);
        const newIndex = over.id === 'workflow-canvas'
          ? stepIds.length - 1
          : stepIds.indexOf(over.id as string);

        if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
          // Reorder the step IDs array
          const newOrder = arrayMove(stepIds, oldIndex, newIndex);

          // Update the store with new order
          reorderSteps(newOrder);
        }
      }
    }
  };

  /**
   * Story 3.4: Validation and Testing Handlers
   */

  const handleValidate = async () => {
    if (!currentWorkflow) return;

    try {
      setValidating(true);
      const result = await workflowService.validateWorkflowComprehensive(currentWorkflow.id);
      setValidationResult(result);
    } catch (err: any) {
      setError(err.message || 'Failed to validate workflow');
    } finally {
      setValidating(false);
    }
  };

  const handleDryRun = async () => {
    if (!currentWorkflow) return;

    try {
      setRunningDryRun(true);
      const result = await workflowService.executeDryRun(currentWorkflow.id, {});
      setDryRunResult(result);
    } catch (err: any) {
      setError(err.message || 'Failed to execute dry-run');
    } finally {
      setRunningDryRun(false);
    }
  };

  const handleGenerateTestData = async (scenario: 'normal' | 'edge-case' | 'error', parameters?: Record<string, any>) => {
    if (!currentWorkflow) return;

    try {
      setIsGeneratingTestData(true);
      const result = await workflowService.generateTestData(currentWorkflow.id, { scenario, parameters });
      setTestDataResult(result);
    } catch (err: any) {
      setError(err.message || 'Failed to generate test data');
    } finally {
      setIsGeneratingTestData(false);
    }
  };

  const handleGenerateAndRunDryRun = async (scenario: 'normal' | 'edge-case' | 'error', parameters?: Record<string, any>) => {
    if (!currentWorkflow) return;

    try {
      setIsGeneratingTestData(true);
      const testData = await workflowService.generateTestData(currentWorkflow.id, { scenario, parameters });
      setTestDataResult(testData);

      setIsGeneratingTestData(false);
      setRunningDryRun(true);

      const dryRunRequest: DryRunRequest = {
        testData,
        parameters,
      };

      const result = await workflowService.executeDryRun(currentWorkflow.id, dryRunRequest);
      setDryRunResult(result);
    } catch (err: any) {
      setError(err.message || 'Failed to generate test data and run dry-run');
    } finally {
      setIsGeneratingTestData(false);
      setRunningDryRun(false);
    }
  };

  const handleRefreshHistory = async () => {
    if (!currentWorkflow) return;

    try {
      setLoadingHistory(true);
      const history = await workflowService.getValidationHistory(currentWorkflow.id);
      setValidationHistory(history);
    } catch (err: any) {
      setError(err.message || 'Failed to load validation history');
    } finally {
      setLoadingHistory(false);
    }
  };

  // Load validation history on mount
  useEffect(() => {
    if (currentWorkflow?.id) {
      handleRefreshHistory();
    }
  }, [currentWorkflow?.id]);

  // Show loading state
  if (loading && !currentWorkflow) {
    return (
      <Container>
        <Box mt={4}>
          <Typography>Loading workflow...</Typography>
        </Box>
      </Container>
    );
  }

  // Show error state if workflow failed to load
  if (!loading && id && !currentWorkflow && error) {
    return (
      <Container>
        <Box mt={4}>
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
          <Button variant="outlined" onClick={() => navigate('/workflows/library')}>
            Back to Library
          </Button>
        </Box>
      </Container>
    );
  }

  // Show empty state if no workflow and no ID (shouldn't happen with routes)
  // Don't show error for 'new' workflow route - it gets initialized in useEffect
  if (!currentWorkflow && !loading && id !== 'new') {
    console.log('Showing empty state for id:', id);
    return (
      <Container>
        <Box mt={4}>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Workflow not found or failed to load.
          </Alert>
          <Button variant="outlined" onClick={() => navigate('/workflows/library')}>
            Back to Library
          </Button>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="xl">
      <Box mt={4} mb={4}>
        {/* Header */}
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          {isEditingName ? (
            <Box display="flex" alignItems="center" gap={1}>
              <TextField
                value={workflowName}
                onChange={(e) => setWorkflowName(e.target.value)}
                variant="outlined"
                size="small"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleNameChange();
                  if (e.key === 'Escape') {
                    setIsEditingName(false);
                    setWorkflowName(currentWorkflow?.name || '');
                  }
                }}
                sx={{ minWidth: 300 }}
              />
              <IconButton onClick={handleNameChange} color="primary" size="small">
                <CheckIcon />
              </IconButton>
              <IconButton
                onClick={() => {
                  setIsEditingName(false);
                  setWorkflowName(currentWorkflow?.name || '');
                }}
                size="small"
              >
                <CloseIcon />
              </IconButton>
            </Box>
          ) : (
            <Box display="flex" alignItems="center" gap={1}>
              <Typography variant="h4">
                {currentWorkflow?.name || 'New Workflow'}
              </Typography>
              {currentWorkflow && (
                <IconButton
                  onClick={() => setIsEditingName(true)}
                  size="small"
                  sx={{ ml: 1 }}
                  title="Edit workflow name"
                >
                  <EditIcon />
                </IconButton>
              )}
            </Box>
          )}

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
              onClick={handleCopyClick}
              disabled={loading || !currentWorkflow}
            >
              Copy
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
        {validationErrors && validationErrors.length > 0 && (
          <Alert severity="error" sx={{ mb: 2 }}>
            <strong>{validationErrors.length} validation error{validationErrors.length !== 1 ? 's' : ''}:</strong>
            <ul style={{ margin: '8px 0 0 0', paddingLeft: '20px' }}>
              {validationErrors.map((error, index) => (
                <li key={index}>{error.message}</li>
              ))}
            </ul>
          </Alert>
        )}

        {/* Validation Warnings */}
        {validationWarnings && validationWarnings.length > 0 && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            <strong>{validationWarnings.length} warning{validationWarnings.length !== 1 ? 's' : ''}:</strong>
            <ul style={{ margin: '8px 0 0 0', paddingLeft: '20px' }}>
              {validationWarnings.map((warning, index) => (
                <li key={index}>{warning.message}</li>
              ))}
            </ul>
          </Alert>
        )}

        {/* Workflow Configuration Section */}
        <Paper elevation={1} sx={{ p: 2, mb: 3 }}>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Typography variant="h6" gutterBottom>
                Workflow Configuration
              </Typography>
              <SizeConfigurationField
                value={sizeConfiguration}
                onChange={(config) => {
                  setSizeConfiguration(config);
                  useWorkflowStore.getState().markDirty();
                }}
                label="Size Options"
                helperText="Configure how sizes are tracked for straps in this workflow"
              />
            </Grid>
          </Grid>
        </Paper>

        {/* Main Content - Wrapped in DndContext for drag and drop */}
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <Grid container spacing={3}>
            {/* Left: Step Library */}
            <Grid item xs={3}>
              <StepLibrary />
            </Grid>

            {/* Center: Canvas */}
            <Grid item xs={5}>
              <WorkflowCanvas
                workflowId={currentWorkflow?.id}
                steps={Array.from(steps.values())}
                onStepClick={setSelectedStep}
                onStepDelete={removeStep}
                validationErrors={validationErrors}
              />
            </Grid>

            {/* Right: Configuration Panel */}
            <Grid item xs={4}>
              <StepConfigPanel stepId={selectedStepId} />
            </Grid>
          </Grid>

          {/* Drag Overlay */}
          <DragOverlay>
            {activeId ? (
              <Box sx={{ opacity: 0.8, cursor: 'grabbing' }}>
                {/* Show preview of what's being dragged */}
                <Paper elevation={4} sx={{ p: 2, bgcolor: 'background.paper' }}>
                  <Typography variant="body2">
                    {activeId.startsWith('template-') ? 'New Step' : 'Moving Step'}
                  </Typography>
                </Paper>
              </Box>
            ) : null}
          </DragOverlay>
        </DndContext>

        {/* Story 3.3: Resource Consumption Preview and Validation */}
        {/* Only show for saved workflows (with a valid ID) */}
        {currentWorkflow && currentWorkflow.id && (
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

        {/* Story 3.4: Validation and Testing Section */}
        {currentWorkflow && (
          <Box mt={4}>
            <Paper elevation={2} sx={{ p: 2 }}>
              <Typography variant="h5" fontWeight="bold" gutterBottom>
                Validation & Testing
              </Typography>

              <Tabs value={validationTab} onChange={(_e, newValue) => setValidationTab(newValue)} sx={{ borderBottom: 1, borderColor: 'divider' }}>
                <Tab label="Validation" />
                <Tab label="Dry-Run Debugger" />
                <Tab label="Test Data Generator" />
                <Tab label="Performance Analysis" />
                <Tab label="Validation History" />
              </Tabs>

              <Box sx={{ mt: 3 }}>
                {/* Tab 0: Validation Panel */}
                {validationTab === 0 && (
                  <WorkflowValidationPanel
                    workflowId={currentWorkflow.id}
                    validationResult={validationResult}
                    isValidating={isValidating}
                    onValidate={handleValidate}
                  />
                )}

                {/* Tab 1: Dry-Run Debugger */}
                {validationTab === 1 && (
                  <DryRunDebugger
                    dryRunResult={dryRunResult}
                    isRunning={isRunningDryRun}
                    onExecute={handleDryRun}
                  />
                )}

                {/* Tab 2: Test Data Generator */}
                {validationTab === 2 && (
                  <TestDataGenerator
                    workflowId={currentWorkflow.id}
                    productLine={currentWorkflow.productLine}
                    testDataResult={testDataResult}
                    isGenerating={isGeneratingTestData}
                    onGenerate={handleGenerateTestData}
                    onGenerateAndRun={handleGenerateAndRunDryRun}
                  />
                )}

                {/* Tab 3: Performance Analysis */}
                {validationTab === 3 && (
                  <PerformanceAnalysis dryRunResult={dryRunResult} />
                )}

                {/* Tab 4: Validation History */}
                {validationTab === 4 && (
                  <ValidationHistory
                    workflowId={currentWorkflow.id}
                    history={validationHistory}
                    isLoading={isLoadingHistory}
                    onRefresh={handleRefreshHistory}
                  />
                )}
              </Box>
            </Paper>
          </Box>
        )}
      </Box>

      {/* Story 5.5: Copy Workflow Dialog */}
      <CopyWorkflowDialog
        workflow={currentWorkflow}
        open={copyDialogOpen}
        onClose={() => setCopyDialogOpen(false)}
        onSuccess={handleCopySuccess}
      />
    </Container>
  );
};
