/**
 * KanbanFilters Component
 * Story 5.6: Kanban Enhancements - AC #1 (Color Consistency)
 *
 * Updated to use centralized status colors for filter chips.
 */

import React from 'react';
import {
  Box,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Button,
  Stack,
  Chip,
  SelectChangeEvent,
} from '@mui/material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import FilterListIcon from '@mui/icons-material/FilterList';
import ClearIcon from '@mui/icons-material/Clear';
import type { KanbanFilters as KanbanFiltersType, StrapStatus, StrapPriority } from '@strap-tracker/shared/types';
import { getStatusChipColor, getPriorityChipColor } from '../../utils/statusColors';

interface KanbanFiltersProps {
  filters: KanbanFiltersType;
  onFiltersChange: (filters: Partial<KanbanFiltersType>) => void;
  onClearFilters: () => void;
}

export const KanbanFilters: React.FC<KanbanFiltersProps> = ({
  filters,
  onFiltersChange,
  onClearFilters,
}) => {
  const handleProductLineChange = (event: SelectChangeEvent) => {
    const value = event.target.value;
    onFiltersChange({
      productLine: value ? (value as 'Respiration' | 'Blast' | 'Internal') : undefined,
    });
  };

  const handleStatusChange = (event: SelectChangeEvent<string[]>) => {
    const value = event.target.value as string[];
    onFiltersChange({
      status: value.length > 0 ? (value as StrapStatus[]) : undefined,
    });
  };

  const handlePriorityChange = (event: SelectChangeEvent<string[]>) => {
    const value = event.target.value as string[];
    onFiltersChange({
      priority: value.length > 0 ? (value as StrapPriority[]) : undefined,
    });
  };

  const handleSizeChange = (event: SelectChangeEvent) => {
    const value = event.target.value;
    onFiltersChange({
      size: value || undefined,
    });
  };

  const handleDateRangeChange = (field: 'start' | 'end', date: Date | null) => {
    if (!date) {
      if (!filters.dateRange) return;

      if (field === 'start' && !filters.dateRange.end) {
        // Both would be cleared
        onFiltersChange({ dateRange: undefined });
      } else if (field === 'end' && !filters.dateRange.start) {
        // Both would be cleared
        onFiltersChange({ dateRange: undefined });
      } else {
        // Keep the other date
        onFiltersChange({
          dateRange: {
            start: field === 'start' ? new Date() : filters.dateRange.start,
            end: field === 'end' ? new Date() : filters.dateRange.end,
          },
        });
      }
      return;
    }

    onFiltersChange({
      dateRange: {
        start: field === 'start' ? date : filters.dateRange?.start || new Date(),
        end: field === 'end' ? date : filters.dateRange?.end || new Date(),
      },
    });
  };

  const hasActiveFilters = Boolean(
    filters.productLine ||
      (filters.status && filters.status.length > 0) ||
      (filters.priority && filters.priority.length > 0) ||
      filters.dateRange ||
      filters.assignedTo ||
      filters.size
  );

  return (
    <Box sx={{ mb: 3 }}>
      <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
        <Chip
          icon={<FilterListIcon />}
          label="Filters"
          variant="outlined"
          sx={{ fontWeight: 'bold' }}
        />

        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Product Line</InputLabel>
          <Select
            value={filters.productLine || ''}
            label="Product Line"
            onChange={handleProductLineChange}
          >
            <MenuItem value="">All</MenuItem>
            <MenuItem value="Respiration">Respiration</MenuItem>
            <MenuItem value="Blast">Blast</MenuItem>
            <MenuItem value="Internal">Internal</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Status</InputLabel>
          <Select
            multiple
            value={filters.status || []}
            label="Status"
            onChange={handleStatusChange}
            renderValue={(selected) => (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {selected.map((value) => (
                  <Chip
                    key={value}
                    label={value}
                    size="small"
                    color={getStatusChipColor(value as StrapStatus)}
                  />
                ))}
              </Box>
            )}
          >
            <MenuItem value="Queued">Queued</MenuItem>
            <MenuItem value="InProgress">In Progress</MenuItem>
            <MenuItem value="Blocked">Blocked</MenuItem>
            <MenuItem value="Testing">Testing</MenuItem>
            <MenuItem value="Complete">Complete</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel>Priority</InputLabel>
          <Select
            multiple
            value={filters.priority || []}
            label="Priority"
            onChange={handlePriorityChange}
            renderValue={(selected) => (
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {selected.map((value) => (
                  <Chip
                    key={value}
                    label={value}
                    size="small"
                    color={getPriorityChipColor(value as StrapPriority)}
                  />
                ))}
              </Box>
            )}
          >
            <MenuItem value="Normal">Normal</MenuItem>
            <MenuItem value="High">High</MenuItem>
            <MenuItem value="Urgent">Urgent</MenuItem>
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>Size</InputLabel>
          <Select
            value={filters.size || ''}
            label="Size"
            onChange={handleSizeChange}
          >
            <MenuItem value="">All Sizes</MenuItem>
            <MenuItem value="S">S</MenuItem>
            <MenuItem value="M">M</MenuItem>
            <MenuItem value="L">L</MenuItem>
          </Select>
        </FormControl>

        <LocalizationProvider dateAdapter={AdapterDateFns}>
          <DatePicker
            label="Start Date"
            value={filters.dateRange?.start || null}
            onChange={(date) => handleDateRangeChange('start', date)}
            slotProps={{ textField: { size: 'small', sx: { width: 150 } } }}
          />
          <DatePicker
            label="End Date"
            value={filters.dateRange?.end || null}
            onChange={(date) => handleDateRangeChange('end', date)}
            slotProps={{ textField: { size: 'small', sx: { width: 150 } } }}
          />
        </LocalizationProvider>

        {hasActiveFilters && (
          <Button
            variant="outlined"
            size="small"
            startIcon={<ClearIcon />}
            onClick={onClearFilters}
          >
            Clear Filters
          </Button>
        )}
      </Stack>
    </Box>
  );
};
