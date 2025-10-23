/**
 * Workflow Canvas Component
 * Story 3.2: Drag-and-Drop Workflow Builder - AC #1, #2
 * Main canvas area for workflow design with drag-and-drop
 */

import React from 'react';
import { DndContext, DragEndEvent, useDroppable } from '@dnd-kit/core';
import { Box, Paper } from '@mui/material';
import type { WorkflowStep, ValidationError } from '@shared/types/workflow';
import { StepBlock } from './StepBlock';
import { ConnectionLine } from './ConnectionLine';

interface WorkflowCanvasProps {
  workflowId?: string;
  steps: WorkflowStep[];
  onStepClick: (stepId: string) => void;
  onDragEnd: (event: DragEndEvent) => void;
  validationErrors?: ValidationError[];
}

/**
 * WorkflowCanvas - Main drag-and-drop canvas for workflow design
 */
export const WorkflowCanvas: React.FC<WorkflowCanvasProps> = ({
  steps,
  onStepClick,
  onDragEnd,
  validationErrors = [],
}) => {
  const { setNodeRef } = useDroppable({
    id: 'workflow-canvas',
    data: { accepts: ['step'] },
  });

  // Sort steps by order
  const sortedSteps = [...steps].sort((a, b) => a.order - b.order);

  return (
    <DndContext onDragEnd={onDragEnd}>
      <Paper
        ref={setNodeRef}
        sx={{
          minHeight: '600px',
          p: 3,
          bgcolor: 'grey.50',
          position: 'relative',
        }}
      >
        {/* Render steps */}
        <Box display="flex" flexDirection="column" gap={2}>
          {sortedSteps.map((step, index) => (
            <React.Fragment key={step.id}>
              <StepBlock
                step={step}
                onClick={() => onStepClick(step.id)}
                hasError={validationErrors.some(e => e.stepId === step.id)}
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
    </DndContext>
  );
};
