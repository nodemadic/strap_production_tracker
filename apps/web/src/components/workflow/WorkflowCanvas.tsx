/**
 * Workflow Canvas Component
 * Story 3.2: Drag-and-Drop Workflow Builder - AC #1, #2
 * Main canvas area for workflow design with drag-and-drop
 */

import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { Box, Paper } from '@mui/material';
import type { WorkflowStep, ValidationError } from '@shared/types/workflow';
import { StepBlock } from './StepBlock';
import { ConnectionLine } from './ConnectionLine';

interface WorkflowCanvasProps {
  workflowId?: string;
  steps: WorkflowStep[];
  onStepClick: (stepId: string) => void;
  onStepDelete?: (stepId: string) => void;
  validationErrors?: ValidationError[];
}

/**
 * WorkflowCanvas - Main drag-and-drop canvas for workflow design
 * Note: DndContext should wrap this component from parent
 */
export const WorkflowCanvas: React.FC<WorkflowCanvasProps> = ({
  steps,
  onStepClick,
  onStepDelete,
  validationErrors = [],
}) => {
  const { setNodeRef } = useDroppable({
    id: 'workflow-canvas',
    data: { accepts: ['step'] },
  });

  // Sort steps by order
  const sortedSteps = [...steps].sort((a, b) => a.order - b.order);

  // Extract step IDs for sortable context
  const stepIds = sortedSteps.map(step => step.id);

  return (
    <Paper
      ref={setNodeRef}
      sx={{
        minHeight: '600px',
        p: 3,
        bgcolor: 'grey.50',
        position: 'relative',
      }}
    >
      {/* Render steps with sortable context */}
      <SortableContext items={stepIds} strategy={verticalListSortingStrategy}>
        <Box display="flex" flexDirection="column" gap={2}>
          {sortedSteps.map((step, index) => (
            <React.Fragment key={step.id}>
              <StepBlock
                step={step}
                onClick={() => onStepClick(step.id)}
                onDelete={() => onStepDelete?.(step.id)}
                hasError={validationErrors.some(e => e.stepId === step.id)}
                isSortable={true}
              />

              {/* Connection line between steps */}
              {index < sortedSteps.length - 1 && (
                <ConnectionLine
                  fromStepId={step.id}
                  toStepId={sortedSteps[index + 1].id}
                />
              )}
            </React.Fragment>
          ))}
        </Box>
      </SortableContext>

      {/* Empty state */}
      {steps.length === 0 && (
        <Box
          display="flex"
          alignItems="center"
          justifyContent="center"
          height="100%"
          color="text.secondary"
        >
          Drag steps from the library to build your workflow
        </Box>
      )}
    </Paper>
  );
};
