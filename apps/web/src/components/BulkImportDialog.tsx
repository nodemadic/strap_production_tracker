import { useState } from 'react';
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
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  Link,
} from '@mui/material';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import DownloadIcon from '@mui/icons-material/Download';
import { useBulkImportComponents } from '@/hooks/useComponents';
import { ComponentCategory, CreateComponentDTO } from '@shared/types';

interface BulkImportDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

/**
 * Bulk Import Dialog for CSV component upload
 * Story 2.1: Component Type Management
 */
export const BulkImportDialog = ({ open, onClose, onSuccess }: BulkImportDialogProps) => {
  const [file, setFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<CreateComponentDTO[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const bulkImportMutation = useBulkImportComponents();

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      parseCSV(selectedFile);
    }
  };

  const parseCSV = async (file: File) => {
    const text = await file.text();
    const lines = text.split('\n').filter((line) => line.trim());
    const headers = lines[0].split(',').map((h) => h.trim());

    const parsed: CreateComponentDTO[] = [];
    const parseErrors: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map((v) => v.trim());
      const row: any = {};

      headers.forEach((header, index) => {
        row[header] = values[index];
      });

      // Basic validation
      if (!row.sku || !row.name || !row.category || !row.unitOfMeasure) {
        parseErrors.push(`Row ${i}: Missing required fields`);
        continue;
      }

      parsed.push({
        sku: row.sku,
        name: row.name,
        category: row.category as ComponentCategory,
        subCategory: row.subCategory,
        description: row.description,
        unitOfMeasure: row.unitOfMeasure,
        reorderThreshold: parseInt(row.reorderThreshold || '10'),
        currentStock: row.currentStock ? parseInt(row.currentStock) : 0,
      });
    }

    setPreviewData(parsed);
    setErrors(parseErrors);
  };

  const handleDownloadTemplate = () => {
    const template = `sku,name,category,subCategory,unitOfMeasure,reorderThreshold,currentStock,description
ENC-001,Metal Enclosure,Enclosure,Metal Case,ea,10,50,Standard metal enclosure
PCB-001,Main PCB,PCB,,ea,5,20,Main circuit board
FIB-001,Fiber Cable,Fiber,SM Fiber,m,100,500,Single-mode fiber cable`;

    const blob = new Blob([template], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'component_import_template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    if (previewData.length === 0) return;

    try {
      const result = await bulkImportMutation.mutateAsync(previewData);
      if (result.success) {
        onSuccess?.();
        onClose();
      } else {
        setErrors(result.errors.map((e) => `Row ${e.row}: ${e.error}`));
      }
    } catch (error) {
      setErrors(['Import failed. Please try again.']);
    }
  };

  const handleClose = () => {
    setFile(null);
    setPreviewData([]);
    setErrors([]);
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>Bulk Import Components</DialogTitle>
      <DialogContent>
        <Box mb={2}>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Upload a CSV file to import multiple components at once.
          </Typography>
          <Button
            startIcon={<DownloadIcon />}
            size="small"
            onClick={handleDownloadTemplate}
            sx={{ mt: 1 }}
          >
            Download Template
          </Button>
        </Box>

        <input
          type="file"
          accept=".csv"
          onChange={handleFileChange}
          style={{ display: 'none' }}
          id="csv-file-input"
        />
        <label htmlFor="csv-file-input">
          <Button
            variant="outlined"
            component="span"
            startIcon={<CloudUploadIcon />}
            fullWidth
          >
            {file ? file.name : 'Select CSV File'}
          </Button>
        </label>

        {errors.length > 0 && (
          <Alert severity="error" sx={{ mt: 2 }}>
            <Typography variant="body2" fontWeight="bold">
              Validation Errors:
            </Typography>
            {errors.map((error, index) => (
              <Typography key={index} variant="body2">
                • {error}
              </Typography>
            ))}
          </Alert>
        )}

        {previewData.length > 0 && (
          <Box mt={2}>
            <Typography variant="subtitle2" gutterBottom>
              Preview ({previewData.length} components):
            </Typography>
            <Box sx={{ maxHeight: 300, overflow: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>SKU</TableCell>
                    <TableCell>Name</TableCell>
                    <TableCell>Category</TableCell>
                    <TableCell>Stock</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {previewData.slice(0, 10).map((item, index) => (
                    <TableRow key={index}>
                      <TableCell>{item.sku}</TableCell>
                      <TableCell>{item.name}</TableCell>
                      <TableCell>{item.category}</TableCell>
                      <TableCell>{item.currentStock}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {previewData.length > 10 && (
                <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
                  ... and {previewData.length - 10} more
                </Typography>
              )}
            </Box>
          </Box>
        )}

        {bulkImportMutation.isLoading && (
          <Box display="flex" alignItems="center" gap={2} mt={2}>
            <CircularProgress size={24} />
            <Typography>Importing components...</Typography>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={handleImport}
          disabled={previewData.length === 0 || errors.length > 0 || bulkImportMutation.isLoading}
        >
          Import {previewData.length} Components
        </Button>
      </DialogActions>
    </Dialog>
  );
};
