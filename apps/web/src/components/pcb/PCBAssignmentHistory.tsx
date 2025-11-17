/**
 * PCB Assignment History Component
 * Story 4.3: PCB Assignment at Production Stage - AC #6
 */

import React, { useState } from 'react';
import {
  Box,
  Typography,
  Timeline,
  TimelineItem,
  TimelineSeparator,
  TimelineConnector,
  TimelineContent,
  TimelineDot,
  TimelineOppositeContent,
  Paper,
  Chip,
  TextField,
  Link as MuiLink,
} from '@mui/material';
import {
  Assignment as AssignmentIcon,
  Build as BuildIcon,
  Error as ErrorIcon,
  Recycling as RecyclingIcon,
} from '@mui/icons-material';
import { PCBHistoryEntry } from '@strap-tracker/shared/types/pcb';
import { format, parseISO, isAfter, isBefore } from 'date-fns';

interface PCBAssignmentHistoryProps {
  history: PCBHistoryEntry[];
  pcbSerialNumber: string;
}

export const PCBAssignmentHistory: React.FC<PCBAssignmentHistoryProps> = ({
  history,
  pcbSerialNumber,
}) => {
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Filter history by date range
  const filteredHistory = history.filter((entry) => {
    const entryDate = parseISO(entry.timestamp);

    if (startDate && isBefore(entryDate, parseISO(startDate))) {
      return false;
    }

    if (endDate && isAfter(entryDate, parseISO(endDate))) {
      return false;
    }

    return true;
  });

  // Sort by timestamp descending (most recent first)
  const sortedHistory = [...filteredHistory].sort((a, b) => {
    return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
  });

  const getIconForAction = (fromState: string, toState: string) => {
    if (toState === 'Assigned') {
      return <AssignmentIcon />;
    }
    if (toState === 'Salvaged') {
      return <RecyclingIcon />;
    }
    if (toState === 'Failed') {
      return <ErrorIcon />;
    }
    return <BuildIcon />;
  };

  const getColorForAction = (toState: string): 'primary' | 'success' | 'warning' | 'error' | 'grey' => {
    switch (toState) {
      case 'Assigned':
      case 'Available':
        return 'primary';
      case 'Salvaged':
        return 'warning';
      case 'Failed':
        return 'error';
      default:
        return 'grey';
    }
  };

  const formatTimestamp = (timestamp: string) => {
    try {
      return format(parseISO(timestamp), 'MMM dd, yyyy HH:mm:ss');
    } catch {
      return timestamp;
    }
  };

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h6">
          PCB Assignment History: {pcbSerialNumber}
        </Typography>
        <Chip label={`${sortedHistory.length} Events`} size="small" />
      </Box>

      {/* Date Range Filter */}
      <Box display="flex" gap={2} mb={3}>
        <TextField
          label="Start Date"
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          InputLabelProps={{ shrink: true }}
          size="small"
        />
        <TextField
          label="End Date"
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          InputLabelProps={{ shrink: true }}
          size="small"
        />
      </Box>

      {sortedHistory.length === 0 ? (
        <Paper sx={{ p: 3, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            No history entries found
            {(startDate || endDate) && ' for the selected date range'}
          </Typography>
        </Paper>
      ) : (
        <Timeline position="right">
          {sortedHistory.map((entry, index) => (
            <TimelineItem key={`${entry.timestamp}-${index}`}>
              <TimelineOppositeContent color="text.secondary" sx={{ flex: 0.3 }}>
                <Typography variant="caption" display="block">
                  {formatTimestamp(entry.timestamp)}
                </Typography>
                <Typography variant="caption" color="text.disabled">
                  {entry.userName}
                </Typography>
              </TimelineOppositeContent>

              <TimelineSeparator>
                <TimelineDot color={getColorForAction(entry.toState)}>
                  {getIconForAction(entry.fromState, entry.toState)}
                </TimelineDot>
                {index < sortedHistory.length - 1 && <TimelineConnector />}
              </TimelineSeparator>

              <TimelineContent>
                <Paper elevation={2} sx={{ p: 2 }}>
                  <Box display="flex" alignItems="center" gap={1} mb={1}>
                    <Chip
                      label={entry.fromState}
                      size="small"
                      variant="outlined"
                    />
                    <Typography variant="caption">→</Typography>
                    <Chip
                      label={entry.toState}
                      size="small"
                      color={getColorForAction(entry.toState)}
                    />
                  </Box>

                  {entry.strapId && (
                    <Typography variant="body2" gutterBottom>
                      <strong>Strap:</strong>{' '}
                      <MuiLink href={`/production/strap/${entry.strapId}`} underline="hover">
                        {entry.strapId}
                      </MuiLink>
                    </Typography>
                  )}

                  {entry.notes && (
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                      {entry.notes}
                    </Typography>
                  )}
                </Paper>
              </TimelineContent>
            </TimelineItem>
          ))}
        </Timeline>
      )}
    </Box>
  );
};
