/**
 * Workflow Import Dialog Component
 * Story 3.5: Workflow Library Management
 * Handles workflow import with file upload and validation
 */

import React, { useState, useRef } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Chip,
  Divider,
} from '@mui/material';
import {
  Close as CloseIcon,
  CloudUpload as UploadIcon,
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
} from '@mui/icons-material';
import * as workflowService from '@/services/api/workflowService';
import type { WorkflowExport } from '@shared/types/workflow';

interface WorkflowImportDialogProps {
  open: boolean;
  onClose: () => void;
  onImportSuccess?: () => void;
}

export const WorkflowImportDialog: React.FC<WorkflowImportDialogProps> = ({
  open,
  onClose,
  onImportSuccess,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<WorkflowExport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    // Validate file type
    if (!selectedFile.name.endsWith('.json')) {
      setError('Please select a JSON file');
      return;
    }

    setFile(selectedFile);
    setError(null);

    // Read file and parse JSON
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const data = JSON.parse(content) as WorkflowExport;

        // Basic validation
        if (!data.workflow || !data.exportedAt || !data.version) {
          setError('Invalid workflow export format. Missing required fields.');
          setPreviewData(null);
          return;
        }

        if (!data.workflow.name || !data.workflow.productLine || !data.workflow.steps) {
          setError('Invalid workflow data. Missing workflow name, product line, or steps.');
          setPreviewData(null);
          return;
        }

        setPreviewData(data);
        setError(null);
      } catch (err) {
        setError('Failed to parse JSON file. Please ensure the file is valid JSON.');
        setPreviewData(null);
      }
    };
    reader.onerror = () => {
      setError('Failed to read file');
      setPreviewData(null);
    };
    reader.readAsText(selectedFile);
  };

  const handleImport = async () => {
    if (!previewData) return;

    try {
      setImporting(true);
      setError(null);
      await workflowService.importWorkflow(previewData);
      onImportSuccess?.();
      handleClose();
    } catch (err: any) {
      if (err.message?.includes('security') || err.message?.includes('malicious')) {
        setError('Import rejected: The workflow contains invalid or potentially malicious data.');
      } else if (err.message?.includes('format') || err.message?.includes('version')) {
        setError('Import failed: Unsupported workflow export format version.');
      } else {
        setError(err.message || 'Failed to import workflow');
      }
    } finally {
      setImporting(false);
    }
  };

  const handleClose = () => {
    setFile(null);
    setPreviewData(null);
    setError(null);
    setImporting(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    onClose();
  };

  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">Import Workflow</Typography>
          <IconButton onClick={handleClose} size="small" disabled={importing}>
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* File Upload Section */}
        {!previewData && (
          <Box>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileSelect}
              style={{ display: 'none' }}
            />

            <Paper
              elevation={0}
              sx={{
                p: 4,
                border: 2,
                borderStyle: 'dashed',
                borderColor: 'divider',
                textAlign: 'center',
                cursor: 'pointer',
                '&:hover': {
                  bgcolor: 'action.hover',
                },
              }}
              onClick={handleBrowseClick}
            >
              <UploadIcon sx={{ fontSize: 60, color: 'text.secondary', mb: 2 }} />
              <Typography variant="h6" gutterBottom>
                Upload Workflow File
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Click to browse or drag and drop a JSON workflow export file
              </Typography>
              <Button variant="outlined" onClick={handleBrowseClick}>
                Browse Files
              </Button>
            </Paper>

            <Alert severity="info" sx={{ mt: 2 }}>
              <Typography variant="body2" fontWeight="bold" gutterBottom>
                Supported Format
              </Typography>
              <Typography variant="body2">
                • JSON workflow export files (.json)
                <br />
                • Files must include workflow metadata and steps
                <br />• Export format version 1.0 or compatible
              </Typography>
            </Alert>
          </Box>
        )}

        {/* Preview Section */}
        {previewData && (
          <Box>
            <Alert severity="success" icon={<CheckCircleIcon />} sx={{ mb: 2 }}>
              File loaded successfully. Review the workflow details below before importing.
            </Alert>

            <Paper elevation={0} sx={{ p: 2, bgcolor: 'grey.50', mb: 2 }}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                File Information
              </Typography>
              <List dense>
                <ListItem>
                  <ListItemText
                    primary="Filename"
                    secondary={file?.name || 'Unknown'}
                  />
                </ListItem>
                <ListItem>
                  <ListItemText
                    primary="Export Format Version"
                    secondary={previewData.version}
                  />
                </ListItem>
                <ListItem>
                  <ListItemText
                    primary="Exported At"
                    secondary={new Date(previewData.exportedAt).toLocaleString()}
                  />
                </ListItem>
              </List>
            </Paper>

            <Divider sx={{ my: 2 }} />

            <Paper elevation={0} sx={{ p: 2, bgcolor: 'grey.50' }}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                Workflow Details
              </Typography>
              <List dense>
                <ListItem>
                  <ListItemText
                    primary="Name"
                    secondary={previewData.workflow.name}
                  />
                </ListItem>
                <ListItem>
                  <ListItemText
                    primary="Product Line"
                    secondary={
                      <Chip
                        label={previewData.workflow.productLine}
                        size="small"
                        variant="outlined"
                      />
                    }
                  />
                </ListItem>
                <ListItem>
                  <ListItemText
                    primary="Description"
                    secondary={previewData.workflow.description || 'No description'}
                  />
                </ListItem>
                <ListItem>
                  <ListItemText
                    primary="Version"
                    secondary={`v${previewData.workflow.version}`}
                  />
                </ListItem>
                <ListItem>
                  <ListItemText
                    primary="Steps"
                    secondary={`${previewData.workflow.steps.length} steps configured`}
                  />
                </ListItem>
                {previewData.workflow.status && (
                  <ListItem>
                    <ListItemText
                      primary="Status"
                      secondary={
                        <Chip
                          label={previewData.workflow.status}
                          size="small"
                          color={
                            previewData.workflow.status === 'Published'
                              ? 'success'
                              : 'default'
                          }
                        />
                      }
                    />
                  </ListItem>
                )}
                {previewData.workflow.tags && previewData.workflow.tags.length > 0 && (
                  <ListItem>
                    <ListItemText
                      primary="Tags"
                      secondary={
                        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 0.5 }}>
                          {previewData.workflow.tags.map((tag) => (
                            <Chip key={tag} label={tag} size="small" />
                          ))}
                        </Box>
                      }
                    />
                  </ListItem>
                )}
              </List>
            </Paper>

            <Alert severity="warning" sx={{ mt: 2 }}>
              <Typography variant="body2">
                <strong>Note:</strong> Importing this workflow will create a new workflow in your
                library. A new unique ID will be assigned, and the imported workflow will be set
                to Draft status.
              </Typography>
            </Alert>
          </Box>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose} disabled={importing}>
          Cancel
        </Button>
        {previewData && (
          <Button
            onClick={handleImport}
            variant="contained"
            disabled={importing}
            startIcon={importing ? <CircularProgress size={16} /> : <UploadIcon />}
          >
            {importing ? 'Importing...' : 'Import Workflow'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default WorkflowImportDialog;
