/**
 * Workflow Comparison View Component
 * Story 5.5: Workflow Versioning and Copying
 * AC #7 - Side-by-side comparison of workflow versions
 */

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Alert,
  CircularProgress,
  IconButton,
  Paper,
  Grid,
  Chip,
  Divider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import {
  Close as CloseIcon,
  CompareArrows as CompareIcon,
  Add as AddIcon,
  Remove as RemoveIcon,
  Edit as EditIcon,
  ExpandMore as ExpandMoreIcon,
} from '@mui/icons-material';
import * as workflowService from '@/services/api/workflowService';
import type { WorkflowVersion, WorkflowComparison, WorkflowDiff } from '@shared/types/workflow';

interface WorkflowComparisonViewProps {
  workflowId: string;
  workflowName: string;
  versions: WorkflowVersion[];
  open: boolean;
  onClose: () => void;
}

export const WorkflowComparisonView: React.FC<WorkflowComparisonViewProps> = ({
  workflowId,
  workflowName,
  versions,
  open,
  onClose,
}) => {
  const [version1Id, setVersion1Id] = useState<string>('');
  const [version2Id, setVersion2Id] = useState<string>('');
  const [comparison, setComparison] = useState<WorkflowComparison | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize with first two versions when dialog opens
  useEffect(() => {
    if (open && versions.length >= 2) {
      setVersion1Id(versions[0].id);
      setVersion2Id(versions[1].id);
      setComparison(null);
      setError(null);
    }
  }, [open, versions]);

  // Load comparison when both versions are selected
  useEffect(() => {
    if (version1Id && version2Id && version1Id !== version2Id) {
      loadComparison();
    }
  }, [version1Id, version2Id]);

  const loadComparison = async () => {
    if (!version1Id || !version2Id) return;

    try {
      setLoading(true);
      setError(null);
      const result = await workflowService.compareVersions(version1Id, version2Id);
      setComparison(result);
    } catch (err: any) {
      setError(err.message || 'Failed to load comparison');
    } finally {
      setLoading(false);
    }
  };

  const getChangeIcon = (changeType: string) => {
    switch (changeType) {
      case 'added':
        return <AddIcon fontSize="small" sx={{ color: 'success.main' }} />;
      case 'removed':
        return <RemoveIcon fontSize="small" sx={{ color: 'error.main' }} />;
      case 'modified':
        return <EditIcon fontSize="small" sx={{ color: 'warning.main' }} />;
      default:
        return null;
    }
  };

  const getChangeColor = (changeType: string) => {
    switch (changeType) {
      case 'added':
        return 'success';
      case 'removed':
        return 'error';
      case 'modified':
        return 'warning';
      default:
        return 'default';
    }
  };

  const formatValue = (value: unknown): string => {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'object') return JSON.stringify(value, null, 2);
    return String(value);
  };

  const groupDifferencesByCategory = (differences: WorkflowDiff[]) => {
    const groups: Record<string, WorkflowDiff[]> = {
      steps: [],
      tags: [],
      configuration: [],
      other: [],
    };

    differences.forEach((diff) => {
      if (diff.field.startsWith('steps')) {
        groups.steps.push(diff);
      } else if (diff.field === 'tags') {
        groups.tags.push(diff);
      } else if (
        diff.field === 'sizeConfiguration' ||
        diff.field === 'documentation' ||
        diff.field === 'description'
      ) {
        groups.configuration.push(diff);
      } else {
        groups.other.push(diff);
      }
    });

    return groups;
  };

  const renderDiffTable = (differences: WorkflowDiff[], title: string) => {
    if (differences.length === 0) return null;

    return (
      <Accordion defaultExpanded>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle1">{title}</Typography>
            <Chip label={differences.length} size="small" />
          </Box>
        </AccordionSummary>
        <AccordionDetails>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell width="5%">Type</TableCell>
                  <TableCell width="25%">Field</TableCell>
                  <TableCell width="35%">
                    v{comparison?.workflow1.version} Value
                  </TableCell>
                  <TableCell width="35%">
                    v{comparison?.workflow2.version} Value
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {differences.map((diff, index) => (
                  <TableRow key={index}>
                    <TableCell>
                      <Chip
                        icon={getChangeIcon(diff.changeType) || undefined}
                        label={diff.changeType}
                        size="small"
                        color={getChangeColor(diff.changeType) as any}
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                        {diff.field}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Box
                        sx={{
                          maxHeight: 100,
                          overflow: 'auto',
                          bgcolor: diff.changeType === 'removed' ? 'error.50' : 'grey.50',
                          p: 1,
                          borderRadius: 1,
                        }}
                      >
                        <Typography
                          variant="body2"
                          sx={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap', fontSize: '0.75rem' }}
                        >
                          {formatValue(diff.workflow1Value)}
                        </Typography>
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Box
                        sx={{
                          maxHeight: 100,
                          overflow: 'auto',
                          bgcolor: diff.changeType === 'added' ? 'success.50' : 'grey.50',
                          p: 1,
                          borderRadius: 1,
                        }}
                      >
                        <Typography
                          variant="body2"
                          sx={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap', fontSize: '0.75rem' }}
                        >
                          {formatValue(diff.workflow2Value)}
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </AccordionDetails>
      </Accordion>
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
    >
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CompareIcon />
            <Typography variant="h6">Compare Versions</Typography>
          </Box>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </Box>
        <Typography variant="body2" color="text.secondary">
          {workflowName}
        </Typography>
      </DialogTitle>

      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* Version Selectors */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={5}>
            <FormControl fullWidth>
              <InputLabel>Version 1</InputLabel>
              <Select
                value={version1Id}
                label="Version 1"
                onChange={(e) => setVersion1Id(e.target.value)}
              >
                {versions.map((v) => (
                  <MenuItem key={v.id} value={v.id} disabled={v.id === version2Id}>
                    v{v.version} - {v.status}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={2} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CompareIcon sx={{ fontSize: 32, color: 'text.secondary' }} />
          </Grid>
          <Grid item xs={5}>
            <FormControl fullWidth>
              <InputLabel>Version 2</InputLabel>
              <Select
                value={version2Id}
                label="Version 2"
                onChange={(e) => setVersion2Id(e.target.value)}
              >
                {versions.map((v) => (
                  <MenuItem key={v.id} value={v.id} disabled={v.id === version1Id}>
                    v{v.version} - {v.status}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
        </Grid>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : comparison ? (
          <>
            {/* Summary */}
            <Paper sx={{ p: 2, mb: 3, bgcolor: 'grey.50' }}>
              <Typography variant="subtitle1" gutterBottom>
                Comparison Summary
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={3}>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant="h4">{comparison.summary.totalChanges}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Total Changes
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={3}>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant="h4" color="success.main">
                      {comparison.summary.added}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Added
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={3}>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant="h4" color="error.main">
                      {comparison.summary.removed}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Removed
                    </Typography>
                  </Box>
                </Grid>
                <Grid item xs={3}>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant="h4" color="warning.main">
                      {comparison.summary.modified}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Modified
                    </Typography>
                  </Box>
                </Grid>
              </Grid>
            </Paper>

            {/* Differences */}
            {comparison.summary.totalChanges === 0 ? (
              <Alert severity="info">
                These two versions are identical. No differences found.
              </Alert>
            ) : (
              <Box>
                {(() => {
                  const groups = groupDifferencesByCategory(comparison.differences);
                  return (
                    <>
                      {renderDiffTable(groups.steps, 'Step Changes')}
                      {renderDiffTable(groups.tags, 'Tag Changes')}
                      {renderDiffTable(groups.configuration, 'Configuration Changes')}
                      {renderDiffTable(groups.other, 'Other Changes')}
                    </>
                  );
                })()}
              </Box>
            )}
          </>
        ) : (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <Typography color="text.secondary">
              Select two versions to compare
            </Typography>
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export default WorkflowComparisonView;
