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
  AccountTree as WorkflowIcon,
} from '@mui/icons-material';
import { useDraggable } from '@dnd-kit/core';
import type { Strap, WorkflowStep, StrapStatus, StrapPriority } from '@shared/types';
import { formatDistanceToNow } from 'date-fns';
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
  productLine: _productLine,
  isDragOverlay = false,
}) => {
  const [elapsedTime, setElapsedTime] = useState<string>('');
  const [elapsedMinutes, setElapsedMinutes] = useState<number>(0);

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
      const stepHistory = strap.stepHistory || [];
      const currentStepHistory = stepHistory.find(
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
  const strapComponents = strap.components || [];
  const currentStepComponentCount = strapComponents.filter(
    c => currentStepComponentIds.has(c.componentId)
  ).length;

  const hasPCB = strap.pcbId !== null;
  const pcbSerialNumber = (strap as any).pcbSerialNumber;
  const isPCBAssignmentStep = workflowStep.type === 'PCBAssignment';

  // Story 4.5 AC #1: Check if strap is on final workflow step
  const isOnFinalStep = strap.workflowSnapshot?.steps
    ? strap.currentStepIndex === strap.workflowSnapshot.steps.length - 1
    : false;

  // Get workflow name from snapshot
  const workflowName = strap.workflowSnapshot?.name || 'Unknown';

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
        <CardContent sx={{ p: 1, '&:last-child': { pb: 1 } }}>
          {/* Header - UID, Priority, and Action Menu */}
          <Box display="flex" justifyContent="space-between" alignItems="center" mb={0.25}>
            <Typography
              variant="body2"
              fontWeight="bold"
              color={colors.textColor}
              noWrap
              sx={{ flex: 1, fontSize: '0.75rem' }}
            >
              {strap.uid}
            </Typography>
            <Stack direction="row" spacing={0.25} alignItems="center">
              {strap.priority !== 'Normal' && (
                <Chip
                  label={strap.priority[0]} // Just first letter: U, H
                  size="small"
                  color={getPriorityChipColor(strap.priority as StrapPriority)}
                  sx={{ height: 16, fontSize: '0.6rem', minWidth: 20, '& .MuiChip-label': { px: 0.5 } }}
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

          {/* Workflow name */}
          <Stack direction="row" spacing={0.5} alignItems="center" mb={0.25}>
            <WorkflowIcon sx={{ fontSize: 10, color: 'text.secondary' }} />
            <Typography
              variant="caption"
              color="text.secondary"
              noWrap
              sx={{ fontSize: '0.6rem' }}
              title={workflowName}
            >
              {workflowName}
            </Typography>
          </Stack>

          {/* Compact info row: Size + Time */}
          <Stack direction="row" spacing={0.5} alignItems="center" mb={0.5}>
            {strap.size && (
              <Chip
                label={strap.size}
                size="small"
                variant="outlined"
                sx={{ height: 16, fontSize: '0.6rem', '& .MuiChip-label': { px: 0.5 } }}
              />
            )}
            <ScheduleIcon sx={{ fontSize: 12, color: 'text.secondary' }} />
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem' }}>
              {elapsedTime}
            </Typography>
            {workflowStep.estimatedDuration && elapsedMinutes > workflowStep.estimatedDuration && (
              <Tooltip title="Over estimated duration">
                <WarningIcon sx={{ fontSize: 12, color: colors.border }} />
              </Tooltip>
            )}
          </Stack>

          {/* Components and PCB - compact row */}
          <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap">
            <Tooltip title={`${currentStepComponentCount} components`}>
              <Chip
                icon={<InventoryIcon sx={{ fontSize: '12px !important' }} />}
                label={currentStepComponentCount}
                size="small"
                variant="outlined"
                sx={{ height: 18, fontSize: '0.6rem', '& .MuiChip-label': { px: 0.25 } }}
              />
            </Tooltip>

            <Tooltip
              title={
                hasPCB && pcbSerialNumber
                  ? `PCB: ${pcbSerialNumber}`
                  : isPCBAssignmentStep && !hasPCB
                  ? 'PCB required'
                  : 'No PCB'
              }
            >
              <Chip
                icon={hasPCB ? <CheckCircleIcon sx={{ fontSize: '12px !important' }} /> : <MemoryIcon sx={{ fontSize: '12px !important' }} />}
                label={pcbSerialNumber ? pcbSerialNumber.slice(-4) : (hasPCB ? '✓' : '—')}
                size="small"
                variant={hasPCB ? 'filled' : 'outlined'}
                color={hasPCB ? 'success' : isPCBAssignmentStep ? 'warning' : 'default'}
                sx={{ height: 18, fontSize: '0.6rem', '& .MuiChip-label': { px: 0.25 } }}
              />
            </Tooltip>

            {/* Status Badges - inline */}
            {strap.status === 'Blocked' && (
              <Chip
                label="BLK"
                size="small"
                color="warning"
                sx={{ height: 18, fontSize: '0.6rem', '& .MuiChip-label': { px: 0.5 } }}
              />
            )}
            {isOnFinalStep && strap.status === 'InProgress' && (
              <Chip
                label="RDY"
                size="small"
                color="success"
                sx={{ height: 18, fontSize: '0.6rem', '& .MuiChip-label': { px: 0.5 } }}
              />
            )}
          </Stack>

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
