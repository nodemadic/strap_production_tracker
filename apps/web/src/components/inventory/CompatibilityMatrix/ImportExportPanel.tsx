import { useState, useRef } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Stack,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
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
  Chip,
  CircularProgress,
  Divider,
  List,
  ListItem,
  ListItemText,
} from '@mui/material';
import DownloadIcon from '@mui/icons-material/Download';
import UploadIcon from '@mui/icons-material/Upload';
import WarningIcon from '@mui/icons-material/Warning';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { compatibilityService } from '@/services/api/compatibilityService';
import { ComponentCategory } from '@shared/types';
import type {
  ExportFormat,
  ImportRuleData,
  ImportResult,
  CompatibilityImportRequest,
} from '@shared/types';

const CATEGORY_OPTIONS: ComponentCategory[] = [
  ComponentCategory.Enclosure,
  ComponentCategory.PCB,
  ComponentCategory.Fiber,
  ComponentCategory.Material,
  ComponentCategory.Other,
];

/**
 * Import/Export Panel Component
 * Story 2.4: Component Compatibility Matrix - Task 10
 * AC #7: Import/export compatibility rules with validation
 */
export const ImportExportPanel = () => {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Export state
  const [exportFormat, setExportFormat] = useState<ExportFormat>('json');
  const [exportCategory, setExportCategory] = useState<ComponentCategory | ''>('');
  const [isExporting, setIsExporting] = useState(false);

  // Import state
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<ImportRuleData[]>([]);
  const [importFormat, setImportFormat] = useState<ExportFormat>('json');
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);

  // Handle export
  const handleExport = async () => {
    try {
      setIsExporting(true);
      await compatibilityService.downloadExport(
        exportFormat,
        exportCategory || undefined,
        false
      );
    } catch (error) {
      console.error('Export failed:', error);
      alert('Failed to export compatibility rules');
    } finally {
      setIsExporting(false);
    }
  };

  // Handle file selection
  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setImportFile(file);

    // Parse file for preview
    try {
      const text = await file.text();
      let rules: ImportRuleData[] = [];

      if (file.name.endsWith('.json')) {
        const data = JSON.parse(text);
        rules = Array.isArray(data) ? data : data.rules || [];
        setImportFormat('json');
      } else if (file.name.endsWith('.csv')) {
        // Simple CSV parsing (in production, use a proper CSV library)
        const lines = text.split('\n').filter((line) => line.trim());
        const headers = lines[0].split(',');

        rules = lines.slice(1).map((line) => {
          const values = line.split(',');
          const rule: any = {};

          headers.forEach((header, idx) => {
            const key = header.trim();
            const value = values[idx]?.trim();

            if (key === 'isCompatible') {
              rule[key] = value.toLowerCase() === 'true';
            } else if (key === 'effectiveDate' || key === 'expiryDate') {
              rule[key] = value || undefined;
            } else {
              rule[key] = value;
            }
          });

          return rule;
        });
        setImportFormat('csv');
      }

      setImportPreview(rules);
      setImportDialogOpen(true);
    } catch (error) {
      console.error('Failed to parse import file:', error);
      alert('Failed to parse file. Please ensure it is a valid JSON or CSV file.');
      setImportFile(null);
    }
  };

  // Import mutation
  const importMutation = useMutation({
    mutationFn: (request: CompatibilityImportRequest) =>
      compatibilityService.importRules(request),
    onSuccess: (result) => {
      setImportResult(result);
      queryClient.invalidateQueries({ queryKey: ['compatibility-matrix'] });
      queryClient.invalidateQueries({ queryKey: ['compatibility-rules'] });
    },
  });

  // Handle import confirmation
  const handleImportConfirm = async () => {
    if (!importFile || importPreview.length === 0) return;

    const request: CompatibilityImportRequest = {
      format: importFormat,
      overwriteExisting,
      rules: importPreview,
    };

    await importMutation.mutateAsync(request);
  };

  // Handle import dialog close
  const handleImportDialogClose = () => {
    setImportDialogOpen(false);
    setImportFile(null);
    setImportPreview([]);
    setImportResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Trigger file input
  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" gutterBottom>
        Import / Export Compatibility Rules
      </Typography>

      <Stack spacing={3}>
        {/* Export Section */}
        <Box>
          <Typography variant="subtitle2" gutterBottom>
            Export Rules
          </Typography>

          <Stack direction="row" spacing={2} alignItems="center">
            <FormControl sx={{ minWidth: 150 }}>
              <InputLabel>Format</InputLabel>
              <Select
                value={exportFormat}
                label="Format"
                onChange={(e) => setExportFormat(e.target.value as ExportFormat)}
                size="small"
              >
                <MenuItem value="json">JSON</MenuItem>
                <MenuItem value="csv">CSV</MenuItem>
              </Select>
            </FormControl>

            <FormControl sx={{ minWidth: 200 }}>
              <InputLabel>Category Filter</InputLabel>
              <Select
                value={exportCategory}
                label="Category Filter"
                onChange={(e) => setExportCategory(e.target.value as ComponentCategory | '')}
                size="small"
              >
                <MenuItem value="">All Categories</MenuItem>
                {CATEGORY_OPTIONS.map((cat) => (
                  <MenuItem key={cat} value={cat}>
                    {cat}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Button
              variant="contained"
              startIcon={isExporting ? <CircularProgress size={20} /> : <DownloadIcon />}
              onClick={handleExport}
              disabled={isExporting}
            >
              Export
            </Button>
          </Stack>
        </Box>

        <Divider />

        {/* Import Section */}
        <Box>
          <Typography variant="subtitle2" gutterBottom>
            Import Rules
          </Typography>

          <Alert severity="info" sx={{ mb: 2 }}>
            Upload a JSON or CSV file containing compatibility rules. The file will be validated
            before import.
          </Alert>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.csv"
            style={{ display: 'none' }}
            onChange={handleFileSelect}
          />

          <Button
            variant="outlined"
            startIcon={<UploadIcon />}
            onClick={handleImportClick}
            fullWidth
          >
            Select File to Import
          </Button>
        </Box>
      </Stack>

      {/* Import Dialog */}
      <Dialog
        open={importDialogOpen}
        onClose={handleImportDialogClose}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Import Compatibility Rules
          {importFile && (
            <Typography variant="caption" display="block" color="text.secondary">
              File: {importFile.name} ({importPreview.length} rules)
            </Typography>
          )}
        </DialogTitle>

        <DialogContent>
          {/* Import Result */}
          {importResult && (
            <Box sx={{ mb: 3 }}>
              {importResult.success ? (
                <Alert severity="success" icon={<CheckCircleIcon />}>
                  Successfully imported {importResult.importedCount} rule
                  {importResult.importedCount !== 1 ? 's' : ''}!
                  {importResult.skippedCount > 0 &&
                    ` (Skipped ${importResult.skippedCount} duplicate${
                      importResult.skippedCount !== 1 ? 's' : ''
                    })`}
                </Alert>
              ) : (
                <Alert severity="error" icon={<ErrorIcon />}>
                  Import failed with {importResult.errorCount} error
                  {importResult.errorCount !== 1 ? 's' : ''}
                </Alert>
              )}

              {importResult.errors.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    Errors:
                  </Typography>
                  <List dense>
                    {importResult.errors.slice(0, 10).map((err, idx) => (
                      <ListItem key={idx}>
                        <ListItemText
                          primary={`Line ${err.line}: ${err.message}`}
                          secondary={
                            err.componentASku && err.componentBSku
                              ? `${err.componentASku} ↔ ${err.componentBSku}`
                              : undefined
                          }
                        />
                      </ListItem>
                    ))}
                    {importResult.errors.length > 10 && (
                      <ListItem>
                        <ListItemText
                          secondary={`... and ${importResult.errors.length - 10} more errors`}
                        />
                      </ListItem>
                    )}
                  </List>
                </Box>
              )}
            </Box>
          )}

          {/* Import Preview (before import) */}
          {!importResult && importPreview.length > 0 && (
            <Box>
              <Alert severity="warning" icon={<WarningIcon />} sx={{ mb: 2 }}>
                Please review the rules before importing. This action will create{' '}
                {importPreview.length} new compatibility rule
                {importPreview.length !== 1 ? 's' : ''}.
              </Alert>

              <FormControl fullWidth sx={{ mb: 2 }}>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <input
                    type="checkbox"
                    checked={overwriteExisting}
                    onChange={(e) => setOverwriteExisting(e.target.checked)}
                    id="overwrite-checkbox"
                  />
                  <label htmlFor="overwrite-checkbox">
                    <Typography variant="body2">
                      Overwrite existing rules (if unchecked, duplicates will be skipped)
                    </Typography>
                  </label>
                </Stack>
              </FormControl>

              <TableContainer sx={{ maxHeight: 400 }}>
                <Table stickyHeader size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Component A</TableCell>
                      <TableCell>Component B</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell>Notes</TableCell>
                      <TableCell>Effective</TableCell>
                      <TableCell>Expires</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {importPreview.slice(0, 50).map((rule, idx) => (
                      <TableRow key={idx}>
                        <TableCell>{rule.componentASku}</TableCell>
                        <TableCell>{rule.componentBSku}</TableCell>
                        <TableCell>
                          <Chip
                            label={rule.isCompatible ? 'Compatible' : 'Incompatible'}
                            color={rule.isCompatible ? 'success' : 'error'}
                            size="small"
                          />
                        </TableCell>
                        <TableCell>{rule.notes || '-'}</TableCell>
                        <TableCell>
                          {rule.effectiveDate
                            ? new Date(rule.effectiveDate).toLocaleDateString()
                            : '-'}
                        </TableCell>
                        <TableCell>
                          {rule.expiryDate ? new Date(rule.expiryDate).toLocaleDateString() : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                    {importPreview.length > 50 && (
                      <TableRow>
                        <TableCell colSpan={6} align="center">
                          <Typography variant="caption" color="text.secondary">
                            ... and {importPreview.length - 50} more rules
                          </Typography>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {importMutation.isPending && (
            <Box display="flex" justifyContent="center" alignItems="center" py={4}>
              <CircularProgress />
              <Typography variant="body2" sx={{ ml: 2 }}>
                Importing rules...
              </Typography>
            </Box>
          )}
        </DialogContent>

        <DialogActions>
          <Button onClick={handleImportDialogClose}>
            {importResult ? 'Close' : 'Cancel'}
          </Button>
          {!importResult && (
            <Button
              variant="contained"
              onClick={handleImportConfirm}
              disabled={importMutation.isPending || importPreview.length === 0}
              startIcon={importMutation.isPending ? <CircularProgress size={20} /> : <UploadIcon />}
            >
              Import {importPreview.length} Rule{importPreview.length !== 1 ? 's' : ''}
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </Paper>
  );
};
