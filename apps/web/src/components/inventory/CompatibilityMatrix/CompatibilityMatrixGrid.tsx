import { useState, useMemo } from 'react';
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Stack,
  Tooltip,
  Typography,
  CircularProgress,
  Alert,
} from '@mui/material';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { compatibilityService } from '@/services/api/compatibilityService';
import { ComponentCategory } from '@shared/types';
import type {
  Component,
  CompatibilityRule,
  CompatibilityStatus,
  CreateCompatibilityRuleDTO,
} from '@shared/types';
import { format } from 'date-fns';

/**
 * Compatibility Matrix Grid Component
 * Story 2.4: Component Compatibility Matrix - Task 7
 * AC #1, #5: Visual matrix with color-coded compatibility display
 */

interface MatrixCellData {
  componentAId: string;
  componentBId: string;
  status: CompatibilityStatus;
  rule?: CompatibilityRule;
}

const CATEGORY_OPTIONS: ComponentCategory[] = [
  ComponentCategory.Enclosure,
  ComponentCategory.PCB,
  ComponentCategory.Fiber,
  ComponentCategory.Material,
  ComponentCategory.Other,
];

export const CompatibilityMatrixGrid = () => {
  const queryClient = useQueryClient();
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');

  // Fetch matrix data
  const { data, isLoading, error } = useQuery({
    queryKey: ['compatibility-matrix', categoryFilter],
    queryFn: () => compatibilityService.getMatrix(categoryFilter || undefined),
  });

  // Create/update rule mutation with optimistic updates
  const createRuleMutation = useMutation({
    mutationFn: (ruleData: CreateCompatibilityRuleDTO) =>
      compatibilityService.createRule(ruleData),
    onMutate: async (newRule) => {
      // Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['compatibility-matrix'] });

      // Snapshot previous value
      const previousData = queryClient.getQueryData(['compatibility-matrix', categoryFilter]);

      // Optimistically update
      queryClient.setQueryData(['compatibility-matrix', categoryFilter], (old: any) => {
        if (!old) return old;
        return {
          ...old,
          rules: [
            ...old.rules,
            {
              id: 'temp-' + Date.now(),
              ...newRule,
              createdAt: new Date(),
            },
          ],
        };
      });

      return { previousData };
    },
    onError: (_err, _newRule, context) => {
      // Rollback on error
      if (context?.previousData) {
        queryClient.setQueryData(
          ['compatibility-matrix', categoryFilter],
          context.previousData
        );
      }
    },
    onSettled: () => {
      // Refetch to ensure consistency
      queryClient.invalidateQueries({ queryKey: ['compatibility-matrix'] });
    },
  });

  // Filter and search components
  const filteredComponents = useMemo(() => {
    if (!data?.components) return [];

    let filtered = data.components;

    // Apply search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (c) =>
          c.name.toLowerCase().includes(term) ||
          c.sku.toLowerCase().includes(term) ||
          c.description?.toLowerCase().includes(term)
      );
    }

    return filtered;
  }, [data?.components, searchTerm]);

  // Build matrix cell data
  const getCellData = (componentA: Component, componentB: Component): MatrixCellData => {
    // Same component - always compatible with itself
    if (componentA.id === componentB.id) {
      return {
        componentAId: componentA.id,
        componentBId: componentB.id,
        status: 'compatible' as CompatibilityStatus,
      };
    }

    // Find rule (bidirectional check)
    const rule = data?.rules.find(
      (r) =>
        (r.componentAId === componentA.id && r.componentBId === componentB.id) ||
        (r.componentAId === componentB.id && r.componentBId === componentA.id)
    );

    if (!rule) {
      return {
        componentAId: componentA.id,
        componentBId: componentB.id,
        status: 'undefined' as CompatibilityStatus,
      };
    }

    // Check effective dates
    const now = new Date();
    const effectiveDate = rule.effectiveDate ? new Date(rule.effectiveDate) : null;
    const expiryDate = rule.expiryDate ? new Date(rule.expiryDate) : null;

    if (effectiveDate && effectiveDate > now) {
      return {
        componentAId: componentA.id,
        componentBId: componentB.id,
        status: 'future' as CompatibilityStatus,
        rule,
      };
    }

    if (expiryDate && expiryDate <= now) {
      return {
        componentAId: componentA.id,
        componentBId: componentB.id,
        status: 'expired' as CompatibilityStatus,
        rule,
      };
    }

    return {
      componentAId: componentA.id,
      componentBId: componentB.id,
      status: rule.isCompatible
        ? ('compatible' as CompatibilityStatus)
        : ('incompatible' as CompatibilityStatus),
      rule,
    };
  };

  // Get cell color based on status
  const getCellColor = (status: CompatibilityStatus, isSelf: boolean): string => {
    if (isSelf) return '#e0e0e0'; // Gray for diagonal (self)

    switch (status) {
      case 'compatible':
        return '#4caf50'; // Green
      case 'incompatible':
        return '#f44336'; // Red
      case 'undefined':
        return '#9e9e9e'; // Gray
      case 'expired':
        return '#ff9800'; // Orange
      case 'future':
        return '#2196f3'; // Blue
      default:
        return '#9e9e9e';
    }
  };

  // Handle cell click to toggle compatibility
  const handleCellClick = (cellData: MatrixCellData) => {
    // Can't edit self-compatibility
    if (cellData.componentAId === cellData.componentBId) return;

    // Can't edit if undefined status (no rule exists) - need proper form
    // For now, just create a new rule with opposite of current state
    if (cellData.status === 'undefined') {
      // Create new rule as compatible (toggle from undefined/incompatible default)
      createRuleMutation.mutate({
        componentAId: cellData.componentAId,
        componentBId: cellData.componentBId,
        isCompatible: true,
      });
    } else if (cellData.rule) {
      // Toggle existing rule
      createRuleMutation.mutate({
        componentAId: cellData.componentAId,
        componentBId: cellData.componentBId,
        isCompatible: !cellData.rule.isCompatible,
      });
    }
  };

  // Build tooltip content
  const getTooltipContent = (cellData: MatrixCellData): string => {
    if (cellData.componentAId === cellData.componentBId) {
      return 'Same component (always compatible)';
    }

    if (!cellData.rule) {
      return 'No compatibility rule defined (Click to create)';
    }

    const parts: string[] = [];
    parts.push(`Status: ${cellData.status}`);
    parts.push(`Compatible: ${cellData.rule.isCompatible ? 'Yes' : 'No'}`);

    if (cellData.rule.effectiveDate) {
      parts.push(`Effective: ${format(new Date(cellData.rule.effectiveDate), 'MMM dd, yyyy')}`);
    }

    if (cellData.rule.expiryDate) {
      parts.push(`Expires: ${format(new Date(cellData.rule.expiryDate), 'MMM dd, yyyy')}`);
    }

    if (cellData.rule.notes) {
      parts.push(`Notes: ${cellData.rule.notes}`);
    }

    return parts.join('\n');
  };

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight={400}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error">
        Error loading compatibility matrix: {(error as Error).message}
      </Alert>
    );
  }

  return (
    <Box>
      {/* Filters */}
      <Stack direction="row" spacing={2} sx={{ mb: 3 }}>
        <FormControl sx={{ minWidth: 200 }}>
          <InputLabel>Filter by Category</InputLabel>
          <Select
            value={categoryFilter}
            label="Filter by Category"
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <MenuItem value="">All Categories</MenuItem>
            {CATEGORY_OPTIONS.map((cat) => (
              <MenuItem key={cat} value={cat}>
                {cat}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <TextField
          label="Search Components"
          variant="outlined"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search by SKU, name, or description"
          sx={{ flexGrow: 1 }}
        />
      </Stack>

      {/* Legend */}
      <Stack direction="row" spacing={2} sx={{ mb: 2 }}>
        <Typography variant="body2">Legend:</Typography>
        <Box display="flex" alignItems="center" gap={0.5}>
          <Box sx={{ width: 16, height: 16, bgcolor: '#4caf50' }} />
          <Typography variant="body2">Compatible</Typography>
        </Box>
        <Box display="flex" alignItems="center" gap={0.5}>
          <Box sx={{ width: 16, height: 16, bgcolor: '#f44336' }} />
          <Typography variant="body2">Incompatible</Typography>
        </Box>
        <Box display="flex" alignItems="center" gap={0.5}>
          <Box sx={{ width: 16, height: 16, bgcolor: '#9e9e9e' }} />
          <Typography variant="body2">Undefined</Typography>
        </Box>
        <Box display="flex" alignItems="center" gap={0.5}>
          <Box sx={{ width: 16, height: 16, bgcolor: '#ff9800' }} />
          <Typography variant="body2">Expired</Typography>
        </Box>
        <Box display="flex" alignItems="center" gap={0.5}>
          <Box sx={{ width: 16, height: 16, bgcolor: '#2196f3' }} />
          <Typography variant="body2">Future</Typography>
        </Box>
      </Stack>

      {/* Matrix Table */}
      <TableContainer component={Paper} sx={{ maxHeight: 600 }}>
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 'bold', minWidth: 150 }}>Component</TableCell>
              {filteredComponents.map((comp) => (
                <TableCell
                  key={comp.id}
                  align="center"
                  sx={{
                    fontWeight: 'bold',
                    minWidth: 80,
                    maxWidth: 120,
                    fontSize: '0.75rem',
                    transform: 'rotate(-45deg)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  <Tooltip title={`${comp.name} (${comp.sku})`}>
                    <span>{comp.sku}</span>
                  </Tooltip>
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredComponents.map((rowComp) => (
              <TableRow key={rowComp.id}>
                <TableCell sx={{ fontWeight: 'bold', fontSize: '0.875rem' }}>
                  <Tooltip title={rowComp.name}>
                    <span>{rowComp.sku}</span>
                  </Tooltip>
                </TableCell>
                {filteredComponents.map((colComp) => {
                  const cellData = getCellData(rowComp, colComp);
                  const isSelf = rowComp.id === colComp.id;

                  return (
                    <TableCell
                      key={colComp.id}
                      align="center"
                      sx={{
                        bgcolor: getCellColor(cellData.status, isSelf),
                        cursor: isSelf ? 'default' : 'pointer',
                        '&:hover': {
                          opacity: isSelf ? 1 : 0.8,
                        },
                        transition: 'opacity 0.2s',
                        padding: 1,
                        minWidth: 80,
                      }}
                      onClick={() => !isSelf && handleCellClick(cellData)}
                    >
                      <Tooltip title={getTooltipContent(cellData)} arrow>
                        <Box sx={{ width: '100%', height: 40 }} />
                      </Tooltip>
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {filteredComponents.length === 0 && (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <Typography variant="body1" color="text.secondary">
            No components found. Adjust your filters or search term.
          </Typography>
        </Box>
      )}
    </Box>
  );
};
