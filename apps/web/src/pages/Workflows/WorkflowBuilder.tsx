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
} from '@mui/material';
import { Save, PlayArrow, CloudDone, CloudQueue, Error as ErrorIcon, ContentCopy, CheckCircle } from '@mui/icons-material';
import { DndContext, DragEndEvent } from '@dnd-kit/core';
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
import { useAutoSave } from '@/hooks/useAutoSave';
import { useWorkflowValidation } from '@/hooks/useWorkflowValidation';
import type { WorkflowStep, TestDataRequest, DryRunRequest } from '@shared/types/workflow';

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

  // Story 3.4: Tab state for validation/testing section
  const [validationTab, setValidationTab] = useState(0);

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

      loadWorkflow(workflow);
    } catch (err: any) {
      setError(err.response?.data?.error?.message || err.message || 'Failed to load workflow');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!currentWorkflow) return;

    try {
      setLoading(true);
      // Transform steps back to database format
      const stepsForSave = Array.from(steps.values()).map((step, index) => ({
        stepNumber: step.order || index + 1,
        name: step.name,
        description: step.instructions || '',
        requiredRole: 'Technician', // Default role, should be configurable
        estimatedDuration: step.estimatedDuration,
        type: step.type,
        requiredComponents: step.requiredComponents,
        conditionalComponents: step.conditionalComponents,
        validationRules: step.validationRules,
      }));

      await workflowService.updateWorkflow(currentWorkflow.id, {
        name: currentWorkflow.name,
        description: currentWorkflow.description,
        steps: stepsForSave,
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
  if (!currentWorkflow && !loading) {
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
        {validationErrors && validationErrors.length > 0 && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {validationErrors.length} validation error(s) found
          </Alert>
        )}

        {/* Validation Warnings */}
        {validationWarnings && validationWarnings.length > 0 && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {validationWarnings.length} warning(s)
          </Alert>
        )}

        {/* Main Content - Wrapped in DndContext for drag and drop */}
        <DndContext onDragEnd={handleDragEnd}>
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
                validationErrors={validationErrors}
              />
            </Grid>

            {/* Right: Configuration Panel */}
            <Grid item xs={3}>
              <StepConfigPanel stepId={selectedStepId} />
            </Grid>
          </Grid>
        </DndContext>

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
    </Container>
  );
};
