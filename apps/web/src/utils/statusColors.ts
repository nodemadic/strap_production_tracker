/**
 * Status Color Configuration Utility
 * Story 5.6: Kanban Enhancements - AC #1, #2
 *
 * Centralized color management for strap status visualization.
 * Provides consistent colors across StrapCard, KanbanFilters, and the entire UI.
 */

import { StrapStatus, StrapPriority } from '@shared/types';

export interface StatusColorConfig {
  background: string;
  border: string;
  textColor: string;
  chipColor: 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';
}

/**
 * Base status colors - used consistently across the UI
 * AC #1: Revised color scheme for strap statuses
 */
export const STATUS_COLORS: Record<StrapStatus, StatusColorConfig> = {
  [StrapStatus.Queued]: {
    background: '#f5f5f5',
    border: '#9e9e9e',
    textColor: '#616161',
    chipColor: 'default',
  },
  [StrapStatus.InProgress]: {
    background: '#e8f5e9',
    border: '#4caf50',
    textColor: '#2e7d32',
    chipColor: 'success',
  },
  [StrapStatus.Blocked]: {
    background: '#fff8e1',
    border: '#ff9800',
    textColor: '#f57c00',
    chipColor: 'warning',
  },
  [StrapStatus.Testing]: {
    background: '#e3f2fd',
    border: '#2196f3',
    textColor: '#1565c0',
    chipColor: 'info',
  },
  [StrapStatus.Complete]: {
    background: '#e3f2fd',
    border: '#2196f3',
    textColor: '#1565c0',
    chipColor: 'info',
  },
  [StrapStatus.Scrapped]: {
    background: '#fce4ec',
    border: '#e91e63',
    textColor: '#c2185b',
    chipColor: 'error',
  },
  [StrapStatus.Shipped]: {
    background: '#ede7f6',
    border: '#673ab7',
    textColor: '#512da8',
    chipColor: 'secondary',
  },
};

/**
 * Priority colors - override status colors when priority is High/Urgent
 * AC #2: Priority remains highest precedence
 */
export const PRIORITY_COLORS: Record<'Urgent' | 'High', StatusColorConfig> = {
  Urgent: {
    background: '#ffebee',
    border: '#f44336',
    textColor: '#c62828',
    chipColor: 'error',
  },
  High: {
    background: '#fff3e0',
    border: '#ff5722',
    textColor: '#e64a19',
    chipColor: 'warning',
  },
};

/**
 * Duration-based warning colors for InProgress straps
 * AC #2: Duration warnings (over estimated, over 2x estimated)
 */
export const DURATION_WARNING_COLORS = {
  overEstimate: {
    background: '#fff8e1',
    border: '#ff9800',
    textColor: '#f57c00',
    chipColor: 'warning' as const,
  },
  criticalOverEstimate: {
    background: '#ffebee',
    border: '#f44336',
    textColor: '#c62828',
    chipColor: 'error' as const,
  },
};

/**
 * Get color config for a strap based on priority, status, and duration
 * AC #1, #2: Consolidated color logic
 *
 * Priority order:
 * 1. Urgent/High priority (highest)
 * 2. Duration warnings for InProgress
 * 3. Status-based colors (lowest)
 */
export function getStrapColorConfig(
  status: StrapStatus,
  priority: StrapPriority,
  elapsedMinutes?: number,
  estimatedDuration?: number
): StatusColorConfig {
  // Priority takes precedence (AC #2)
  if (priority === 'Urgent') {
    return PRIORITY_COLORS.Urgent;
  }

  if (priority === 'High') {
    return PRIORITY_COLORS.High;
  }

  // Duration-based warnings for InProgress status
  if (status === StrapStatus.InProgress && estimatedDuration && elapsedMinutes !== undefined) {
    if (elapsedMinutes > estimatedDuration * 2) {
      // Critical - over 2x estimated
      return DURATION_WARNING_COLORS.criticalOverEstimate;
    }
    if (elapsedMinutes > estimatedDuration) {
      // Warning - over estimated
      return DURATION_WARNING_COLORS.overEstimate;
    }
  }

  // Default to status-based colors (AC #1)
  return STATUS_COLORS[status] || STATUS_COLORS[StrapStatus.InProgress];
}

/**
 * Get chip color for filter badges
 * AC #1: Consistent colors in filter UI
 */
export function getStatusChipColor(
  status: StrapStatus
): 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning' {
  return STATUS_COLORS[status]?.chipColor || 'default';
}

/**
 * Get chip color for priority badges
 */
export function getPriorityChipColor(
  priority: StrapPriority
): 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning' {
  switch (priority) {
    case 'Urgent':
      return 'error';
    case 'High':
      return 'warning';
    case 'Normal':
    case 'Low':
    default:
      return 'default';
  }
}

export default {
  STATUS_COLORS,
  PRIORITY_COLORS,
  DURATION_WARNING_COLORS,
  getStrapColorConfig,
  getStatusChipColor,
  getPriorityChipColor,
};
