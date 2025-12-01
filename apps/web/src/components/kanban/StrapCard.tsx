/**
 * StrapCard Component
 * Story 5.6: Kanban Enhancements - AC #1, #2, #3, #6, #7, #8
 *
 * Enhanced strap card with:
 * - Centralized color scheme (AC #1, #2)
 * - Click to open component popup (AC #3)
 * - PCB assignment indicator (AC #6)
 * - Keyboard accessibility (AC #7)
 * - Workflow name display (AC #8)
 */

import React, { useState, useEffect, useCallback } from 'react';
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
  AccountTree as WorkflowIcon,
} from '@mui/icons-material';
import { useDraggable } from '@dnd-kit/core';
import type { Strap, WorkflowStep, StrapStatus, StrapPriority } from '@shared/types';
import { formatDistanceToNow, formatDuration, intervalToDuration } from 'date-fns';
import { StepActionMenu } from './StepActionMenu';
import { StrapComponentPopup } from './StrapComponentPopup';
import { getStrapColorConfig, getPriorityChipColor } from '../../utils/statusColors';

interface StrapCardProps {
  strap: Strap;
  workflowStep: WorkflowStep;
  productLine: 'Respiration' | 'Blast' | 'Internal';
  isDragOverlay?: boolean;
}

export const StrapCard: React.FC<StrapCardProps> = ({
  strap,
  workflowStep,
  productLine,
  isDragOverlay = false,
}) => {
  const [elapsedTime, setElapsedTime] = useState<string>('');
  const [elapsedMinutes, setElapsedMinutes] = useState<number>(0);
  const [stepDuration, setStepDuration] = useState<string | null>(null);

  // AC #3: Popup state
  const [popupAnchorEl, setPopupAnchorEl] = useState<HTMLElement | null>(null);
  const popupOpen = Boolean(popupAnchorEl);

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

  // AC #1, #2: Use centralized color config
  const colors = getStrapColorConfig(
    strap.status as StrapStatus,
    strap.priority as StrapPriority,
    elapsedMinutes,
    workflowStep.estimatedDuration
  );

  // Calculate components for current step only (not total)
  const currentStepComponents = workflowStep.requiredComponents || [];
  const currentStepComponentIds = new Set(currentStepComponents.map(rc => rc.componentId));
  const currentStepComponentCount = strap.components.filter(
    c => currentStepComponentIds.has(c.componentId)
  ).length;

  const hasPCB = strap.pcbId !== null;
  const pcbSerialNumber = (strap as any).pcbSerialNumber;
  const isPCBAssignmentStep = workflowStep.type === 'PCBAssignment';

  // Story 4.5 AC #1: Check if strap is on final workflow step
  const isOnFinalStep = strap.workflowSnapshot?.steps
    ? strap.currentStepIndex === strap.workflowSnapshot.steps.length - 1
    : false;

  // AC #8: Get workflow name and version from snapshot
  const workflowName = strap.workflowSnapshot?.name || 'Unknown Workflow';
  const workflowVersion = strap.workflowVersion || strap.workflowSnapshot?.version;

  // AC #3: Handle card click to open popup
  const handleCardClick = useCallback((event: React.MouseEvent<HTMLElement>) => {
    // Don't open popup if dragging or if clicking on action menu
    if (isDragging || isDragOverlay) return;

    // Check if click is on action menu area
    const target = event.target as HTMLElement;
    if (target.closest('[data-action-menu]')) return;

    setPopupAnchorEl(event.currentTarget);
  }, [isDragging, isDragOverlay]);

  // AC #7: Close popup handler
  const handlePopupClose = useCallback(() => {
    setPopupAnchorEl(null);
  }, []);

  return (
    <>
      <Card
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        onClick={handleCardClick}
        sx={{
          cursor: isDragging ? 'grabbing' : 'pointer',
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
                  color={getPriorityChipColor(strap.priority as StrapPriority)}
                  sx={{ height: 20, fontSize: '0.7rem' }}
                />
              )}
              {!isDragOverlay && (
                <Box data-action-menu>
                  <StepActionMenu
                    strap={strap}
                    stepName={workflowStep.name}
                    undoTimeWindowMinutes={30}
                  />
                </Box>
              )}
            </Stack>
          </Box>

          {/* AC #8: Workflow Name and Version Display */}
          <Stack direction="row" spacing={0.5} alignItems="center" mb={0.5}>
            <WorkflowIcon sx={{ fontSize: 12, color: 'text.secondary' }} />
            <Typography
              variant="caption"
              color="text.secondary"
              noWrap
              sx={{ maxWidth: 180 }}
              title={`${workflowName} v${workflowVersion}`}
            >
              {workflowName}
            </Typography>
            {workflowVersion && (
              <Chip
                label={`v${workflowVersion}`}
                size="small"
                variant="outlined"
                sx={{
                  height: 16,
                  fontSize: '0.6rem',
                  '& .MuiChip-label': { px: 0.5 }
                }}
              />
            )}
          </Stack>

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
            {/* Current Step Components Count */}
            <Tooltip title={`${currentStepComponentCount} component${currentStepComponentCount !== 1 ? 's' : ''} in this stage - Click for details`}>
              <Chip
                icon={<InventoryIcon />}
                label={currentStepComponentCount}
                size="small"
                variant="outlined"
                sx={{ height: 22, fontSize: '0.7rem' }}
              />
            </Tooltip>

            {/* AC #6: PCB Status with clear indicator */}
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
                label={pcbSerialNumber || (hasPCB ? 'PCB' : 'No PCB')}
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

      {/* AC #3, #4, #5, #7: Component Popup */}
      <StrapComponentPopup
        strapUid={strap.uid}
        anchorEl={popupAnchorEl}
        open={popupOpen}
        onClose={handlePopupClose}
      />
    </>
  );
};

export default StrapCard;
