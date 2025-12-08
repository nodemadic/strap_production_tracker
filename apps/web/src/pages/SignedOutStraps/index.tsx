/**
 * Signed-Out Straps Dashboard Page
 * Story 5.7: Engineer Sign-Out System - AC #7, #8
 *
 * Displays list of currently signed-out straps with filtering and sign-in actions.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Button,
  Typography,
  TextField,
  Stack,
  Chip,
  Alert,
  Paper,
  Card,
  CardContent,
  Grid,
  IconButton,
  Tooltip,
  Autocomplete,
} from '@mui/material';
import { DataGrid, GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import {
  Refresh as RefreshIcon,
  FileDownload as ExportIcon,
  Login as SignInIcon,
  Person as PersonIcon,
  Schedule as ScheduleIcon,
} from '@mui/icons-material';
import { format, parseISO, isPast } from 'date-fns';
import strapService from '@/services/api/strapService';
import { SignedOutStrapListItem } from '@strap-tracker/shared/types';
import SignInDialog from '@/components/strap/SignInDialog';
import { useAuthStore } from '@/stores/authStore';

interface User {
  id: string;
  name: string;
  email: string;
}

export const SignedOutStrapsPage = () => {
  const user = useAuthStore((state) => state.user);
  const [straps, setStraps] = useState<SignedOutStrapListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [selectedEngineer, setSelectedEngineer] = useState<User | null>(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Engineers list for filter dropdown
  const [engineers, setEngineers] = useState<User[]>([]);

  // Sign-in dialog state
  const [signInDialogOpen, setSignInDialogOpen] = useState(false);
  const [selectedStrap, setSelectedStrap] = useState<SignedOutStrapListItem | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Load signed-out straps
  const loadStraps = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const filters: any = {
        page: page + 1,
        limit: pageSize,
      };

      if (selectedEngineer) filters.engineerId = selectedEngineer.id;
      if (fromDate) filters.fromDate = new Date(fromDate).toISOString();
      if (toDate) filters.toDate = new Date(toDate).toISOString();

      const response = await strapService.getSignedOutStraps(filters);
      setStraps(response.items);
      setTotal(response.pagination.total);

      // Extract unique engineers for filter dropdown
      const uniqueEngineers = Array.from(
        new Map(
          response.items.map((item) => [item.borrower.id, item.borrower])
        ).values()
      );
      setEngineers((prev) => {
        const merged = [...prev, ...uniqueEngineers];
        return Array.from(new Map(merged.map((e) => [e.id, e])).values());
      });
    } catch (err: any) {
      setError(err.message || 'Failed to load signed-out straps');
      console.error('Failed to load signed-out straps:', err);
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, selectedEngineer, fromDate, toDate]);

  // Load on mount and when filters change
  useEffect(() => {
    loadStraps();
  }, [loadStraps]);

  // Handle sign-in
  const handleSignInClick = (strap: SignedOutStrapListItem) => {
    setSelectedStrap(strap);
    setSignInDialogOpen(true);
  };

  const handleSignInSubmit = async (notes?: string) => {
    if (!selectedStrap) return;

    setIsSigningIn(true);
    try {
      await strapService.signInStrap(selectedStrap.strapUid, { notes });
      setSignInDialogOpen(false);
      setSelectedStrap(null);
      await loadStraps(); // Refresh the list
    } catch (err: any) {
      setError(err.response?.data?.error?.message || 'Failed to sign in strap');
    } finally {
      setIsSigningIn(false);
    }
  };

  // Handle export
  const handleExport = () => {
    const csvContent = [
      ['Strap UID', 'Borrower', 'Email', 'Signed Out At', 'Expected Return', 'Reason', 'Product Line'],
      ...straps.map((strap) => [
        strap.strapUid,
        strap.borrower.name,
        strap.borrower.email,
        format(parseISO(strap.signedOutAt), 'yyyy-MM-dd HH:mm:ss'),
        strap.expectedReturnDate
          ? format(parseISO(strap.expectedReturnDate), 'yyyy-MM-dd')
          : '',
        strap.signOutReason,
        strap.strap.productLine?.name || '',
      ]),
    ]
      .map((row) => row.map((cell) => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `signed-out-straps-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  };

  // Check if user can sign in this strap
  // borrower.id now contains the username (not UUID) since signedOutBy stores username
  const canSignIn = (strap: SignedOutStrapListItem): boolean => {
    if (!user) return false;
    const currentUsername = user.username || user.email;
    return strap.borrower.id === currentUsername || user.role === 'Admin';
  };

  // DataGrid columns
  const columns: GridColDef[] = [
    {
      field: 'strapUid',
      headerName: 'Strap UID',
      width: 180,
      renderCell: (params: GridRenderCellParams<SignedOutStrapListItem>) => (
        <Typography variant="body2" fontFamily="monospace">
          {params.value}
        </Typography>
      ),
    },
    {
      field: 'borrower',
      headerName: 'Borrower',
      width: 180,
      renderCell: (params: GridRenderCellParams<SignedOutStrapListItem>) => (
        <Stack direction="row" alignItems="center" spacing={1}>
          <PersonIcon fontSize="small" color="action" />
          <Typography variant="body2">{params.row.borrower.name}</Typography>
        </Stack>
      ),
    },
    {
      field: 'signedOutAt',
      headerName: 'Signed Out',
      width: 170,
      renderCell: (params: GridRenderCellParams<SignedOutStrapListItem>) => (
        <Typography variant="body2">
          {format(parseISO(params.value), 'MMM dd, yyyy HH:mm')}
        </Typography>
      ),
    },
    {
      field: 'expectedReturnDate',
      headerName: 'Expected Return',
      width: 150,
      renderCell: (params: GridRenderCellParams<SignedOutStrapListItem>) => {
        if (!params.value) {
          return <Typography variant="body2" color="text.secondary">Not set</Typography>;
        }

        const date = parseISO(params.value);
        const isOverdue = isPast(date);

        return (
          <Stack direction="row" alignItems="center" spacing={0.5}>
            <ScheduleIcon
              fontSize="small"
              color={isOverdue ? 'error' : 'action'}
            />
            <Typography
              variant="body2"
              color={isOverdue ? 'error.main' : 'text.primary'}
            >
              {format(date, 'MMM dd, yyyy')}
            </Typography>
          </Stack>
        );
      },
    },
    {
      field: 'signOutReason',
      headerName: 'Reason',
      flex: 1,
      minWidth: 200,
      renderCell: (params: GridRenderCellParams<SignedOutStrapListItem>) => (
        <Tooltip title={params.value}>
          <Typography
            variant="body2"
            sx={{
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {params.value}
          </Typography>
        </Tooltip>
      ),
    },
    {
      field: 'productLine',
      headerName: 'Product Line',
      width: 130,
      valueGetter: (params: any) => params.row.strap.productLine?.name || 'N/A',
      renderCell: (params: GridRenderCellParams<SignedOutStrapListItem>) => (
        <Chip
          label={params.row.strap.productLine?.name || 'N/A'}
          size="small"
          variant="outlined"
        />
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 100,
      sortable: false,
      renderCell: (params: GridRenderCellParams<SignedOutStrapListItem>) => {
        const strap = params.row;
        const canPerformSignIn = canSignIn(strap);

        return (
          <Tooltip
            title={canPerformSignIn ? 'Sign In' : 'Only borrower or admin can sign in'}
          >
            <span>
              <IconButton
                size="small"
                onClick={() => handleSignInClick(strap)}
                disabled={!canPerformSignIn}
                color="success"
                aria-label="Sign in strap"
              >
                <SignInIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        );
      },
    },
  ];

  return (
    <Box sx={{ p: 3 }}>
      <Paper sx={{ p: 3 }}>
        {/* Header */}
        <Box
          sx={{
            mb: 3,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Typography variant="h4" component="h1">
            Signed-Out Straps
          </Typography>

          <Stack direction="row" spacing={1}>
            <Tooltip title="Refresh">
              <IconButton onClick={() => loadStraps()} color="primary">
                <RefreshIcon />
              </IconButton>
            </Tooltip>
            <Button
              variant="outlined"
              startIcon={<ExportIcon />}
              onClick={handleExport}
              disabled={straps.length === 0}
            >
              Export CSV
            </Button>
          </Stack>
        </Box>

        {/* Summary Cards */}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} sm={4}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary">
                  Currently Signed Out
                </Typography>
                <Typography variant="h4">{total}</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Card variant="outlined" sx={{ borderColor: 'warning.main' }}>
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary">
                  Overdue Returns
                </Typography>
                <Typography variant="h4" color="warning.main">
                  {
                    straps.filter(
                      (s) =>
                        s.expectedReturnDate && isPast(parseISO(s.expectedReturnDate))
                    ).length
                  }
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="subtitle2" color="text.secondary">
                  Unique Borrowers
                </Typography>
                <Typography variant="h4">
                  {new Set(straps.map((s) => s.borrower.id)).size}
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Filters */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Filters
          </Typography>

          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={4}>
              <Autocomplete
                value={selectedEngineer}
                onChange={(_, value) => setSelectedEngineer(value)}
                options={engineers}
                getOptionLabel={(option) => option.name}
                isOptionEqualToValue={(option, value) => option.id === value.id}
                renderInput={(params) => (
                  <TextField {...params} label="Engineer" fullWidth />
                )}
                renderOption={(props, option) => (
                  <li {...props}>
                    <Stack>
                      <Typography variant="body2">{option.name}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {option.email}
                      </Typography>
                    </Stack>
                  </li>
                )}
              />
            </Grid>

            <Grid item xs={12} sm={6} md={4}>
              <TextField
                label="From Date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                fullWidth
                InputLabelProps={{ shrink: true }}
              />
            </Grid>

            <Grid item xs={12} sm={6} md={4}>
              <TextField
                label="To Date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                fullWidth
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
          </Grid>
        </Box>

        {/* Error Alert */}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* Data Grid */}
        <Box sx={{ height: 600, width: '100%' }}>
          <DataGrid
            rows={straps}
            columns={columns}
            getRowId={(row) => row.strapUid}
            rowCount={total}
            loading={isLoading}
            pageSizeOptions={[10, 25, 50, 100]}
            paginationModel={{ page, pageSize }}
            paginationMode="server"
            onPaginationModelChange={(model) => {
              setPage(model.page);
              setPageSize(model.pageSize);
            }}
            disableRowSelectionOnClick
            sx={{
              '& .MuiDataGrid-row:hover': {
                backgroundColor: 'action.hover',
              },
            }}
          />
        </Box>
      </Paper>

      {/* Sign-In Dialog */}
      <SignInDialog
        open={signInDialogOpen}
        onClose={() => {
          setSignInDialogOpen(false);
          setSelectedStrap(null);
        }}
        onSubmit={handleSignInSubmit}
        strapUid={selectedStrap?.strapUid}
        borrowerName={selectedStrap?.borrower.name}
        isLoading={isSigningIn}
      />
    </Box>
  );
};

export default SignedOutStrapsPage;
