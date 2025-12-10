/**
 * KanbanFilters Component
 * Story 5.6: Kanban Enhancements - AC #1 (Color Consistency)
 *
 * Updated to use centralized status colors for filter chips.
 * Uses enums from shared types to avoid hardcoded values.
 */

import React, { useMemo } from 'react';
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
import FilterListIcon from '@mui/icons-material/FilterList';
import ClearIcon from '@mui/icons-material/Clear';
import type { KanbanFilters as KanbanFiltersType } from '@strap-tracker/shared/types';
import { StrapStatus, StrapPriority } from '@strap-tracker/shared/types';
import { getStatusChipColor, getPriorityChipColor } from '../../utils/statusColors';
import { useProductLines } from '../../hooks/useProductLines';

// Kanban-relevant statuses (excludes Scrapped and Shipped which are terminal states)
const KANBAN_STATUSES = [
  StrapStatus.Queued,
  StrapStatus.InProgress,
  StrapStatus.Blocked,
  StrapStatus.Testing,
  StrapStatus.Complete,
] as const;

// All priority values from enum
const PRIORITY_VALUES = Object.values(StrapPriority);

// Human-readable labels for status values
const STATUS_LABELS: Record<string, string> = {
  [StrapStatus.Queued]: 'Queued',
  [StrapStatus.InProgress]: 'In Progress',
  [StrapStatus.Blocked]: 'Blocked',
  [StrapStatus.Testing]: 'Testing',
  [StrapStatus.Complete]: 'Complete',
};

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
  // Fetch available product lines dynamically
  const { data: productLinesData } = useProductLines({ isActive: true });
  const productLines = productLinesData?.data || [];

  // Get available sizes based on selected product line, or aggregate all sizes if none selected
  const availableSizes = useMemo(() => {
    if (filters.productLine) {
      const selectedProductLine = productLines.find(pl => pl.name === filters.productLine);
      return selectedProductLine?.availableSizes || [];
    }
    // When no product line is selected, aggregate all unique sizes from all product lines
    const allSizes = new Set<string>();
    productLines.forEach(pl => {
      pl.availableSizes?.forEach(size => allSizes.add(size));
    });
    return Array.from(allSizes).sort();
  }, [filters.productLine, productLines]);

  const handleProductLineChange = (event: SelectChangeEvent) => {
    const value = event.target.value;
    onFiltersChange({
      productLine: value || undefined,
      // Clear size filter if the new product line doesn't support the currently selected size
      size: undefined, // Reset size when product line changes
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

  const hasActiveFilters = Boolean(
    filters.productLine ||
      (filters.status && filters.status.length > 0) ||
      (filters.priority && filters.priority.length > 0) ||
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
            {productLines.map((pl) => (
              <MenuItem key={pl.id} value={pl.name}>{pl.name}</MenuItem>
            ))}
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
                    label={STATUS_LABELS[value] || value}
                    size="small"
                    color={getStatusChipColor(value as StrapStatus)}
                  />
                ))}
              </Box>
            )}
          >
            {KANBAN_STATUSES.map((status) => (
              <MenuItem key={status} value={status}>
                {STATUS_LABELS[status] || status}
              </MenuItem>
            ))}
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
            {PRIORITY_VALUES.map((priority) => (
              <MenuItem key={priority} value={priority}>
                {priority}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>Size</InputLabel>
          <Select
            value={filters.size || ''}
            label="Size"
            onChange={handleSizeChange}
            disabled={availableSizes.length === 0}
          >
            <MenuItem value="">All Sizes</MenuItem>
            {availableSizes.map((size) => (
              <MenuItem key={size} value={size}>
                {size}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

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
