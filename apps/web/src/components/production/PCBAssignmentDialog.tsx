/**
 * PCB Assignment Dialog Component
 * Story 4.3: PCB Assignment at Production Stage - AC #1, #2, #3
 */

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Autocomplete,
  Box,
  Typography,
  CircularProgress,
  Alert,
  Chip,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PCBAssignmentSchema } from '@strap-tracker/shared/schemas/strap.schema';
import {
  PCBAssignment,
  PCBAssignmentResponse,
  StrapComponent,
  PCBConflict,
} from '@strap-tracker/shared/types';
import { PCB } from '@strap-tracker/shared/types/pcb';
import strapService from '../../services/api/strapService';
import { pcbService } from '../../services/api/pcbService';

interface PCBAssignmentDialogProps {
  open: boolean;
  strapUid: string;
  strapComponents: StrapComponent[];
  onClose: () => void;
  onAssigned: (response: PCBAssignmentResponse) => void;
  onConflict: (conflict: PCBConflict, pcbSerialNumber: string) => void;
}

export const PCBAssignmentDialog: React.FC<PCBAssignmentDialogProps> = ({
  open,
  strapUid,
  onClose,
  onAssigned,
  onConflict,
}) => {
  const [availablePCBs, setAvailablePCBs] = useState<PCB[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isAssigning, setIsAssigning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPCB, setSelectedPCB] = useState<PCB | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<PCBAssignment>({
    resolver: zodResolver(PCBAssignmentSchema),
    defaultValues: {
      pcbSerialNumber: '',
      notes: undefined,
      forceScrap: false,
      scrapReason: undefined,
    },
  });

  // Fetch available PCBs when dialog opens
  useEffect(() => {
    if (open) {
      fetchAvailablePCBs();
    }
  }, [open]);

  const fetchAvailablePCBs = async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Don't pass componentIds - we want all available PCBs
      // Compatibility filtering happens on the backend via the PCB service
      const response = await pcbService.getAvailable();
      setAvailablePCBs(response.data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch available PCBs');
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (data: PCBAssignment) => {
    console.log('Form submitted with data:', data);
    setIsAssigning(true);
    setError(null);

    try {
      const response = await strapService.assignPCB(strapUid, data);
      console.log('PCB assigned successfully:', response);
      setIsAssigning(false);
      onAssigned(response);
      handleClose();
    } catch (err: any) {
      console.error('PCB assignment failed:', err);
      console.error('Error response:', err.response?.data);
      setIsAssigning(false);

      // Handle 409 Conflict - PCB already assigned
      if (err.response?.status === 409) {
        const conflictData = err.response.data?.error?.details as PCBConflict;
        if (conflictData) {
          onConflict(conflictData, data.pcbSerialNumber);
          return;
        }
      }

      setError(err.response?.data?.error?.message || err.message || 'Failed to assign PCB');
    }
  };

  const handleClose = () => {
    setSelectedPCB(null);
    setError(null);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <DialogTitle>Assign PCB to Strap</DialogTitle>
      <DialogContent>
        <Box component="form" sx={{ mt: 2 }}>
          {error && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}

          {isLoading ? (
            <Box display="flex" justifyContent="center" alignItems="center" py={4}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Strap UID: <strong>{strapUid}</strong>
              </Typography>

              <Controller
                name="pcbSerialNumber"
                control={control}
                render={({ field }) => (
                  <Autocomplete
                    options={availablePCBs}
                    getOptionLabel={(option) => option.serialNumber}
                    value={selectedPCB}
                    onChange={(_, newValue) => {
                      setSelectedPCB(newValue);
                      field.onChange(newValue?.serialNumber || '');
                    }}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="PCB Serial Number *"
                        error={!!errors.pcbSerialNumber}
                        helperText={errors.pcbSerialNumber?.message}
                        margin="normal"
                        fullWidth
                      />
                    )}
                    renderOption={(props, option) => (
                      <li {...props}>
                        <Box>
                          <Typography variant="body1">{option.serialNumber}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            Firmware: {option.firmwareVersion || 'N/A'} | Test: {option.testStatus || 'N/A'}
                          </Typography>
                        </Box>
                      </li>
                    )}
                  />
                )}
              />

              {selectedPCB && (
                <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.100', borderRadius: 1 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    PCB Details
                  </Typography>
                  <Box display="flex" gap={1} flexWrap="wrap" mt={1}>
                    <Chip label={`Status: ${selectedPCB.status}`} size="small" color="primary" />
                    <Chip label={`Firmware: ${selectedPCB.firmwareVersion || 'N/A'}`} size="small" />
                    <Chip label={`Test: ${selectedPCB.testStatus || 'N/A'}`} size="small" />
                  </Box>
                  {selectedPCB.component && (
                    <Typography variant="caption" display="block" mt={1}>
                      Component: {selectedPCB.component.name} ({selectedPCB.component.sku})
                    </Typography>
                  )}
                </Box>
              )}

              <Controller
                name="notes"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Notes (Optional)"
                    multiline
                    rows={3}
                    fullWidth
                    margin="normal"
                    error={!!errors.notes}
                    helperText={errors.notes?.message}
                  />
                )}
              />
            </>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose} disabled={isAssigning}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit(
            (data) => {
              console.log('Form validation passed, submitting with data:', data);
              onSubmit(data);
            },
            (errors) => {
              console.error('Form validation failed with errors:', errors);
            }
          )}
          variant="contained"
          disabled={isLoading || isAssigning || !selectedPCB}
        >
          {isAssigning ? <CircularProgress size={24} /> : 'Assign PCB'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
