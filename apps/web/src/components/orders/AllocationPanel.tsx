/**
 * Allocation Panel Component
 * Story 5.2: Inventory Allocation to Orders
 *
 * Provides interface for viewing available straps and allocating/de-allocating
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Button,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Checkbox,
  Chip,
  CircularProgress,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Tabs,
  Tab,
  IconButton,
  Tooltip,
  LinearProgress,
  Collapse,
} from '@mui/material';
import {
  Add as AddIcon,
  Remove as RemoveIcon,
  AutoMode as AutoModeIcon,
  History as HistoryIcon,
  Refresh as RefreshIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
} from '@mui/icons-material';
import { orderService } from '@/services/api/orderService';
import type {
  Order,
  OrderItem,
  AvailableStrap,
  AllocationHistoryEntry,
  AllocationStrategy,
} from '@shared/types';

interface AllocationPanelProps {
  order: Order;
  onOrderUpdated: (order: Order) => void;
}

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

const TabPanel: React.FC<TabPanelProps> = ({ children, value, index }) => (
  <div role="tabpanel" hidden={value !== index}>
    {value === index && <Box sx={{ pt: 2 }}>{children}</Box>}
  </div>
);

const PRIORITY_COLORS: Record<string, 'default' | 'primary' | 'secondary' | 'error' | 'warning' | 'info'> = {
  Low: 'default',
  Normal: 'primary',
  High: 'warning',
  Urgent: 'error',
};

export const AllocationPanel: React.FC<AllocationPanelProps> = ({ order, onOrderUpdated }) => {
  const [tabValue, setTabValue] = useState(0);
  const [selectedItemIndex, setSelectedItemIndex] = useState(0);
  const [availableStraps, setAvailableStraps] = useState<AvailableStrap[]>([]);
  const [availableTotal, setAvailableTotal] = useState(0);
  const [selectedStraps, setSelectedStraps] = useState<Set<string>>(new Set());
  const [selectedAllocated, setSelectedAllocated] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [allocationHistory, setAllocationHistory] = useState<AllocationHistoryEntry[]>([]);

  // Dialog states
  const [autoAllocateDialogOpen, setAutoAllocateDialogOpen] = useState(false);
  const [deallocateDialogOpen, setDeallocateDialogOpen] = useState(false);
  const [deallocateReason, setDeallocateReason] = useState('');
  const [autoAllocateStrategy, setAutoAllocateStrategy] = useState<AllocationStrategy>('fifo');

  // Expanded sections
  const [historyExpanded, setHistoryExpanded] = useState(false);

  // Load available straps for selected item
  const loadAvailableStraps = useCallback(async () => {
    if (!order.items[selectedItemIndex]) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await orderService.getAvailableStraps(order.id, selectedItemIndex, {
        sortBy: 'completedAt',
        sortOrder: 'asc',
        limit: 100,
      });
      setAvailableStraps(result.straps);
      setAvailableTotal(result.total);
      setSelectedStraps(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load available straps');
    } finally {
      setIsLoading(false);
    }
  }, [order.id, selectedItemIndex]);

  // Load allocation history
  const loadAllocationHistory = useCallback(async () => {
    try {
      const history = await orderService.getAllocationHistory(order.id);
      setAllocationHistory(history);
    } catch (err) {
      console.error('Failed to load allocation history:', err);
    }
  }, [order.id]);

  useEffect(() => {
    loadAvailableStraps();
    loadAllocationHistory();
  }, [loadAvailableStraps, loadAllocationHistory]);

  // Handle manual allocation
  const handleAllocate = async () => {
    if (selectedStraps.size === 0) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await orderService.allocateStraps(
        order.id,
        Array.from(selectedStraps),
        selectedItemIndex
      );

      if (result.failedUids.length > 0) {
        setError(`Some straps could not be allocated: ${result.failedUids.join(', ')}`);
      }

      onOrderUpdated(result.order);
      setSelectedStraps(new Set());
      await loadAvailableStraps();
      await loadAllocationHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to allocate straps');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle de-allocation
  const handleDeallocate = async () => {
    if (selectedAllocated.size === 0 || !deallocateReason.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await orderService.deallocateStraps(
        order.id,
        Array.from(selectedAllocated),
        deallocateReason
      );

      if (result.failedUids.length > 0) {
        setError(`Some straps could not be de-allocated: ${result.failedUids.join(', ')}`);
      }

      onOrderUpdated(result.order);
      setSelectedAllocated(new Set());
      setDeallocateDialogOpen(false);
      setDeallocateReason('');
      await loadAvailableStraps();
      await loadAllocationHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to de-allocate straps');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle auto-allocation
  const handleAutoAllocate = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await orderService.autoAllocate(order.id, autoAllocateStrategy);

      if (result.allocatedCount === 0) {
        setError('No straps could be auto-allocated. Check inventory availability.');
      }

      onOrderUpdated(result.order);
      setAutoAllocateDialogOpen(false);
      await loadAvailableStraps();
      await loadAllocationHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to auto-allocate straps');
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle strap selection
  const toggleStrapSelection = (uid: string) => {
    const newSelected = new Set(selectedStraps);
    if (newSelected.has(uid)) {
      newSelected.delete(uid);
    } else {
      newSelected.add(uid);
    }
    setSelectedStraps(newSelected);
  };

  // Toggle allocated strap selection
  const toggleAllocatedSelection = (uid: string) => {
    const newSelected = new Set(selectedAllocated);
    if (newSelected.has(uid)) {
      newSelected.delete(uid);
    } else {
      newSelected.add(uid);
    }
    setSelectedAllocated(newSelected);
  };

  // Calculate allocation progress
  const currentItem = order.items[selectedItemIndex] as OrderItem | undefined;
  const allocationProgress = currentItem
    ? (currentItem.allocatedQuantity / currentItem.quantity) * 100
    : 0;

  // Check if order can be modified
  const canModify = !['Shipped', 'Delivered', 'Cancelled'].includes(order.status);

  return (
    <Paper sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" sx={{ flexGrow: 1 }}>
          Inventory Allocation
        </Typography>
        <Tooltip title="Auto-allocate">
          <span>
            <IconButton
              onClick={() => setAutoAllocateDialogOpen(true)}
              disabled={!canModify || isLoading}
            >
              <AutoModeIcon />
            </IconButton>
          </span>
        </Tooltip>
        <Tooltip title="Refresh">
          <IconButton onClick={() => loadAvailableStraps()} color="primary">
            <RefreshIcon />
          </IconButton>
        </Tooltip>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Order Item Selector */}
      <FormControl fullWidth sx={{ mb: 2 }}>
        <InputLabel>Order Item</InputLabel>
        <Select
          value={selectedItemIndex}
          label="Order Item"
          onChange={(e) => setSelectedItemIndex(Number(e.target.value))}
        >
          {order.items.map((item, index) => (
            <MenuItem key={index} value={index}>
              {item.productType} - {item.specifications?.size || 'Any Size'} ({item.allocatedQuantity}/{item.quantity})
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      {/* Allocation Progress */}
      {currentItem && (
        <Box sx={{ mb: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="body2">
              Allocated: {currentItem.allocatedQuantity} / {currentItem.quantity}
            </Typography>
            <Typography variant="body2">{Math.round(allocationProgress)}%</Typography>
          </Box>
          <LinearProgress
            variant="determinate"
            value={allocationProgress}
            color={allocationProgress >= 100 ? 'success' : 'primary'}
          />
        </Box>
      )}

      {/* Tabs */}
      <Tabs value={tabValue} onChange={(_, v) => setTabValue(v)} sx={{ mb: 2 }}>
        <Tab label={`Available (${availableTotal})`} />
        <Tab label={`Allocated (${order.allocatedStraps.length})`} />
      </Tabs>

      {/* Available Straps Tab */}
      <TabPanel value={tabValue} index={0}>
        {isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
            <CircularProgress />
          </Box>
        ) : availableStraps.length === 0 ? (
          <Alert severity="info">No available straps matching this order item's requirements.</Alert>
        ) : (
          <>
            <TableContainer sx={{ maxHeight: 400 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={selectedStraps.size === availableStraps.length && availableStraps.length > 0}
                        indeterminate={selectedStraps.size > 0 && selectedStraps.size < availableStraps.length}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedStraps(new Set(availableStraps.map((s) => s.uid)));
                          } else {
                            setSelectedStraps(new Set());
                          }
                        }}
                        disabled={!canModify}
                      />
                    </TableCell>
                    <TableCell>UID</TableCell>
                    <TableCell>Size</TableCell>
                    <TableCell>Priority</TableCell>
                    <TableCell>Completed</TableCell>
                    <TableCell>PCB</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {availableStraps.map((strap) => (
                    <TableRow
                      key={strap.uid}
                      hover
                      selected={selectedStraps.has(strap.uid)}
                      onClick={() => canModify && toggleStrapSelection(strap.uid)}
                      sx={{ cursor: canModify ? 'pointer' : 'default' }}
                    >
                      <TableCell padding="checkbox">
                        <Checkbox
                          checked={selectedStraps.has(strap.uid)}
                          disabled={!canModify}
                        />
                      </TableCell>
                      <TableCell>{strap.uid}</TableCell>
                      <TableCell>{strap.size || '-'}</TableCell>
                      <TableCell>
                        <Chip
                          label={strap.priority}
                          size="small"
                          color={PRIORITY_COLORS[strap.priority] || 'default'}
                        />
                      </TableCell>
                      <TableCell>
                        {new Date(strap.completedAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>{strap.pcbSerialNumber || '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={handleAllocate}
                disabled={selectedStraps.size === 0 || !canModify || isLoading}
              >
                Allocate Selected ({selectedStraps.size})
              </Button>
            </Box>
          </>
        )}
      </TabPanel>

      {/* Allocated Straps Tab */}
      <TabPanel value={tabValue} index={1}>
        {order.allocatedStraps.length === 0 ? (
          <Alert severity="info">No straps allocated to this order yet.</Alert>
        ) : (
          <>
            <TableContainer sx={{ maxHeight: 400 }}>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell padding="checkbox">
                      <Checkbox
                        checked={selectedAllocated.size === order.allocatedStraps.length && order.allocatedStraps.length > 0}
                        indeterminate={selectedAllocated.size > 0 && selectedAllocated.size < order.allocatedStraps.length}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedAllocated(new Set(order.allocatedStraps));
                          } else {
                            setSelectedAllocated(new Set());
                          }
                        }}
                        disabled={!canModify}
                      />
                    </TableCell>
                    <TableCell>Strap UID</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {order.allocatedStraps.map((uid) => (
                    <TableRow
                      key={uid}
                      hover
                      selected={selectedAllocated.has(uid)}
                      onClick={() => canModify && toggleAllocatedSelection(uid)}
                      sx={{ cursor: canModify ? 'pointer' : 'default' }}
                    >
                      <TableCell padding="checkbox">
                        <Checkbox
                          checked={selectedAllocated.has(uid)}
                          disabled={!canModify}
                        />
                      </TableCell>
                      <TableCell>{uid}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                variant="outlined"
                color="error"
                startIcon={<RemoveIcon />}
                onClick={() => setDeallocateDialogOpen(true)}
                disabled={selectedAllocated.size === 0 || !canModify || isLoading}
              >
                De-allocate Selected ({selectedAllocated.size})
              </Button>
            </Box>
          </>
        )}
      </TabPanel>

      {/* Allocation History */}
      <Box sx={{ mt: 2 }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            cursor: 'pointer',
            mb: 1,
          }}
          onClick={() => setHistoryExpanded(!historyExpanded)}
        >
          <HistoryIcon sx={{ mr: 1 }} />
          <Typography variant="subtitle1">Allocation History</Typography>
          {historyExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        </Box>
        <Collapse in={historyExpanded}>
          {allocationHistory.length === 0 ? (
            <Alert severity="info">No allocation history yet.</Alert>
          ) : (
            <TableContainer sx={{ maxHeight: 300 }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Action</TableCell>
                    <TableCell>Strap</TableCell>
                    <TableCell>By</TableCell>
                    <TableCell>Time</TableCell>
                    <TableCell>Reason</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {allocationHistory.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>
                        <Chip
                          label={entry.action}
                          size="small"
                          color={entry.action === 'allocate' ? 'success' : 'warning'}
                        />
                      </TableCell>
                      <TableCell>{entry.strapUid}</TableCell>
                      <TableCell>{entry.performedByName}</TableCell>
                      <TableCell>
                        {new Date(entry.timestamp).toLocaleString()}
                      </TableCell>
                      <TableCell>{entry.reason || '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Collapse>
      </Box>

      {/* Auto-allocate Dialog */}
      <Dialog open={autoAllocateDialogOpen} onClose={() => setAutoAllocateDialogOpen(false)}>
        <DialogTitle>Auto-allocate Straps</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Automatically allocate available straps to this order based on the selected strategy.
          </Typography>
          <FormControl fullWidth>
            <InputLabel>Strategy</InputLabel>
            <Select
              value={autoAllocateStrategy}
              label="Strategy"
              onChange={(e) => setAutoAllocateStrategy(e.target.value as AllocationStrategy)}
            >
              <MenuItem value="fifo">FIFO (First In, First Out)</MenuItem>
              <MenuItem value="priority">Priority (Urgent first)</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAutoAllocateDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleAutoAllocate}
            variant="contained"
            disabled={isLoading}
          >
            Auto-allocate
          </Button>
        </DialogActions>
      </Dialog>

      {/* De-allocate Dialog */}
      <Dialog open={deallocateDialogOpen} onClose={() => setDeallocateDialogOpen(false)}>
        <DialogTitle>De-allocate Straps</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            Please provide a reason for de-allocating {selectedAllocated.size} strap(s).
          </Typography>
          <TextField
            autoFocus
            fullWidth
            label="Reason"
            value={deallocateReason}
            onChange={(e) => setDeallocateReason(e.target.value)}
            multiline
            rows={3}
            required
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeallocateDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleDeallocate}
            variant="contained"
            color="error"
            disabled={!deallocateReason.trim() || isLoading}
          >
            De-allocate
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
};
