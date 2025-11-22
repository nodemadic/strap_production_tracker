import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Chip,
  Stack,
  Tooltip,
} from '@mui/material';
import {
  Memory as MemoryIcon,
  Inventory as InventoryIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
  Schedule as ScheduleIcon,
  AccessTime as AccessTimeIcon,
  Flag as FlagIcon,
} from '@mui/icons-material';
import { useDraggable } from '@dnd-kit/core';
import type { Strap, WorkflowStep } from '@shared/types';
import { formatDistanceToNow, formatDuration, intervalToDuration } from 'date-fns';
import { StepActionMenu } from './StepActionMenu';

interface StrapCardProps {
  strap: Strap;
  workflowStep: WorkflowStep;
  productLine: 'Respiration' | 'Blast' | 'Internal';
  isDragOverlay?: boolean;
}

const getStatusColor = (
  status: Strap['status'],
  priority: Strap['priority'],
  elapsedMinutes: number,
  estimatedDuration?: number
): {
  background: string;
  border: string;
  textColor: string;
} => {
  // Priority-based colors
  if (priority === 'Urgent') {
    return {
      background: '#ffebee',
      border: '#f44336',
      textColor: '#c62828',
    };
  }

  if (priority === 'High') {
    return {
      background: '#fff3e0',
      border: '#ff5722',
      textColor: '#e64a19',
    };
  }

  // Status-based colors
  if (status === 'Blocked') {
    return {
      background: '#fff8e1',
      border: '#ff9800',
      textColor: '#f57c00',
    };
  }

  if (status === 'Complete') {
    return {
      background: '#e3f2fd',
      border: '#2196f3',
      textColor: '#1565c0',
    };
  }

  if (status === 'Queued') {
    return {
      background: '#f5f5f5',
      border: '#9e9e9e',
      textColor: '#616161',
    };
  }

  // Duration-based warning for InProgress
  if (status === 'InProgress' && estimatedDuration) {
    if (elapsedMinutes > estimatedDuration * 2) {
      // Critical - over 2x estimated
      return {
        background: '#ffebee',
        border: '#f44336',
        textColor: '#c62828',
      };
    }
    if (elapsedMinutes > estimatedDuration) {
      // Warning - over estimated
      return {
        background: '#fff8e1',
        border: '#ff9800',
        textColor: '#f57c00',
      };
    }
  }

  // Normal - green
  return {
    background: '#e8f5e9',
    border: '#4caf50',
    textColor: '#2e7d32',
  };
};

const getPriorityChipColor = (priority: Strap['priority']) => {
  switch (priority) {
    case 'Urgent':
      return 'error';
    case 'High':
      return 'warning';
    case 'Normal':
    default:
      return 'default';
  }
};

export const StrapCard: React.FC<StrapCardProps> = ({
  strap,
  workflowStep,
  productLine,
  isDragOverlay = false,
}) => {
  const [elapsedTime, setElapsedTime] = useState<string>('');
  const [elapsedMinutes, setElapsedMinutes] = useState<number>(0);
  const [stepDuration, setStepDuration] = useState<string | null>(null);

  // Setup draggable (only for non-overlay cards)
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: strap.uid,
    data: {
      type: 'strap',
      strap,
    },
    disabled: isDragOverlay,
  });

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined;

  // Calculate elapsed time for current step and step duration (AC #2)
  useEffect(() => {
    const updateElapsedTime = () => {
      const currentStepHistory = strap.stepHistory.find(
        (h) => h.stepIndex === strap.currentStepIndex && !h.completedAt
      );

      if (currentStepHistory) {
        const elapsed = formatDistanceToNow(new Date(currentStepHistory.startedAt), {
          addSuffix: false,
        });
        setElapsedTime(elapsed);

        // Calculate minutes for color coding
        const minutes = Math.floor(
          (Date.now() - new Date(currentStepHistory.startedAt).getTime()) / 60000
        );
        setElapsedMinutes(minutes);

        // Calculate step duration from stepHistory (AC #2)
        const durationMs = Date.now() - new Date(currentStepHistory.startedAt).getTime();
        const duration = intervalToDuration({ start: 0, end: durationMs });
        const formatted = formatDuration(duration, {
          format: ['hours', 'minutes'],
          zero: false,
          delimiter: ' ',
        });
        setStepDuration(formatted || '< 1 minute');
      } else {
        // Fallback to strap startedAt
        const elapsed = formatDistanceToNow(new Date(strap.startedAt), {
          addSuffix: false,
        });
        setElapsedTime(elapsed);

        const minutes = Math.floor(
          (Date.now() - new Date(strap.startedAt).getTime()) / 60000
        );
        setElapsedMinutes(minutes);
        setStepDuration(null);
      }
    };

    updateElapsedTime();
    const interval = setInterval(updateElapsedTime, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, [strap.stepHistory, strap.currentStepIndex, strap.startedAt]);

  const colors = getStatusColor(
    strap.status,
    strap.priority,
    elapsedMinutes,
    workflowStep.estimatedDuration
  );

  const componentCount = strap.components.length;
  const hasPCB = strap.pcbId !== null;
  const pcbSerialNumber = (strap as any).pcbSerialNumber;
  const isPCBAssignmentStep = workflowStep.type === 'PCBAssignment';

  // Story 4.5 AC #1: Check if strap is on final workflow step
  const isOnFinalStep = strap.workflowSnapshot?.steps
    ? strap.currentStepIndex === strap.workflowSnapshot.steps.length - 1
    : false;

  return (
    <Card
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      sx={{
        cursor: isDragging ? 'grabbing' : 'grab',
        transition: 'all 0.2s ease',
        borderLeft: `4px solid ${colors.border}`,
        // Story 4.5 AC #1: Highlight final step cards
        borderTop: isOnFinalStep ? '3px solid #4caf50' : 'none',
        bgcolor: colors.background,
        opacity: isDragging ? 0.5 : 1,
        '&:hover': {
          boxShadow: 3,
          transform: isDragging ? 'none' : 'translateY(-2px)',
        },
      }}
    >
      <CardContent sx={{ p: 1.5, '&:last-child': { pb: 1.5 } }}>
        {/* Header - UID, Priority, and Action Menu */}
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
          <Typography
            variant="subtitle2"
            fontWeight="bold"
            color={colors.textColor}
            noWrap
            sx={{ flex: 1 }}
          >
            {strap.uid}
          </Typography>
          <Stack direction="row" spacing={0.5} alignItems="center">
            {strap.priority !== 'Normal' && (
              <Chip
                label={strap.priority}
                size="small"
                color={getPriorityChipColor(strap.priority)}
                sx={{ height: 20, fontSize: '0.7rem' }}
              />
            )}
            {!isDragOverlay && (
              <StepActionMenu
                strap={strap}
                stepName={workflowStep.name}
                undoTimeWindowMinutes={30}
              />
            )}
          </Stack>
        </Box>

        {/* Product Line and Size */}
        <Stack direction="row" spacing={1} alignItems="center" mb={1}>
          <Typography variant="caption" color="text.secondary">
            {productLine}
          </Typography>
          {strap.size && (
            <>
              <Typography variant="caption" color="text.secondary">•</Typography>
              <Chip
                label={`Size: ${strap.size}`}
                size="small"
                variant="outlined"
                sx={{ height: 18, fontSize: '0.65rem' }}
              />
            </>
          )}
          {!strap.size && (
            <>
              <Typography variant="caption" color="text.secondary">•</Typography>
              <Typography variant="caption" color="text.disabled" sx={{ fontStyle: 'italic' }}>
                Size: N/A
              </Typography>
            </>
          )}
        </Stack>

        {/* Status and Time - Story 4.4 AC #2: Step Duration Display */}
        <Stack direction="row" spacing={0.5} alignItems="center" mb={1}>
          <ScheduleIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
          <Typography variant="caption" color="text.secondary">
            {elapsedTime}
          </Typography>
          {workflowStep.estimatedDuration && elapsedMinutes > workflowStep.estimatedDuration && (
            <Tooltip title="Over estimated duration">
              <WarningIcon sx={{ fontSize: 14, color: colors.border }} />
            </Tooltip>
          )}
        </Stack>

        {/* Current Step Duration with Color Coding (AC #2) */}
        {stepDuration && workflowStep.estimatedDuration && (
          <Stack direction="row" spacing={0.5} alignItems="center" mb={1}>
            <AccessTimeIcon
              sx={{
                fontSize: 14,
                color:
                  elapsedMinutes > workflowStep.estimatedDuration * 2
                    ? 'error.main'
                    : elapsedMinutes > workflowStep.estimatedDuration
                    ? 'warning.main'
                    : 'success.main',
              }}
            />
            <Tooltip
              title={`Estimated: ${Math.floor(workflowStep.estimatedDuration / 60)}h ${
                workflowStep.estimatedDuration % 60
              }m`}
            >
              <Typography
                variant="caption"
                sx={{
                  color:
                    elapsedMinutes > workflowStep.estimatedDuration * 2
                      ? 'error.main'
                      : elapsedMinutes > workflowStep.estimatedDuration
                      ? 'warning.main'
                      : 'success.main',
                  fontWeight: elapsedMinutes > workflowStep.estimatedDuration ? 'bold' : 'normal',
                }}
              >
                Step: {stepDuration}
              </Typography>
            </Tooltip>
          </Stack>
        )}

        {/* Components and PCB Indicators */}
        <Stack direction="row" spacing={1} alignItems="center">
          {/* Components Count */}
          <Tooltip title={`${componentCount} component${componentCount !== 1 ? 's' : ''} assigned`}>
            <Chip
              icon={<InventoryIcon />}
              label={componentCount}
              size="small"
              variant="outlined"
              sx={{ height: 22, fontSize: '0.7rem' }}
            />
          </Tooltip>

          {/* PCB Status */}
          <Tooltip
            title={
              hasPCB && pcbSerialNumber
                ? `PCB: ${pcbSerialNumber}`
                : isPCBAssignmentStep && !hasPCB
                ? 'PCB assignment required'
                : 'No PCB assigned'
            }
          >
            <Chip
              icon={hasPCB ? <CheckCircleIcon /> : <MemoryIcon />}
              label={pcbSerialNumber || 'PCB'}
              size="small"
              variant={hasPCB ? 'filled' : 'outlined'}
              color={
                hasPCB
                  ? 'success'
                  : isPCBAssignmentStep
                  ? 'warning'
                  : 'default'
              }
              sx={{ height: 22, fontSize: '0.7rem' }}
            />
          </Tooltip>
        </Stack>

        {/* Status Badges */}
        <Stack direction="row" spacing={0.5} mt={1}>
          {strap.status === 'Blocked' && (
            <Chip
              icon={<WarningIcon />}
              label="Blocked"
              size="small"
              color="warning"
              sx={{ height: 22, fontSize: '0.7rem' }}
            />
          )}

          {/* Story 4.5 AC #1: Show "Ready for Completion" badge on final step */}
          {isOnFinalStep && strap.status === 'InProgress' && (
            <Chip
              icon={<FlagIcon />}
              label="Ready for Completion"
              size="small"
              color="success"
              sx={{ height: 22, fontSize: '0.7rem' }}
            />
          )}
        </Stack>

        {/* Assigned To */}
        {strap.assignedTo && (
          <Typography variant="caption" color="text.secondary" display="block" mt={1}>
            Assigned: {strap.assignedTo}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
};

export default StrapCard;
