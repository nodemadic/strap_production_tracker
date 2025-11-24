/**
 * Order Status Stepper Component
 * Story 5.1: Order Entry and Management - AC #2
 *
 * Visualizes order status workflow progression
 */

import React from 'react';
import {
  Stepper,
  Step,
  StepLabel,
  Paper,
  Box,
  Typography,
} from '@mui/material';
import { OrderStatus } from '@shared/types';

interface OrderStatusStepperProps {
  currentStatus: OrderStatus;
}

// Define the order workflow steps
const WORKFLOW_STEPS: OrderStatus[] = [
  OrderStatus.Draft,
  OrderStatus.Confirmed,
  OrderStatus.Allocated,
  OrderStatus.InProduction,
  OrderStatus.Fulfilled,
  OrderStatus.ReadyToShip,
  OrderStatus.Shipped,
  OrderStatus.Delivered,
];

// Map status to display labels
const STATUS_LABELS: Record<OrderStatus, string> = {
  [OrderStatus.Draft]: 'Draft',
  [OrderStatus.Confirmed]: 'Confirmed',
  [OrderStatus.Allocated]: 'Allocated',
  [OrderStatus.InProduction]: 'In Production',
  [OrderStatus.Fulfilled]: 'Fulfilled',
  [OrderStatus.ReadyToShip]: 'Ready to Ship',
  [OrderStatus.Shipped]: 'Shipped',
  [OrderStatus.Delivered]: 'Delivered',
  [OrderStatus.Cancelled]: 'Cancelled',
};

export const OrderStatusStepper: React.FC<OrderStatusStepperProps> = ({
  currentStatus,
}) => {
  // Handle cancelled status
  if (currentStatus === OrderStatus.Cancelled) {
    return (
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" gutterBottom>
          Order Status
        </Typography>
        <Box
          sx={{
            p: 2,
            bgcolor: 'error.light',
            color: 'error.contrastText',
            borderRadius: 1,
            textAlign: 'center',
          }}
        >
          <Typography variant="h6">Order Cancelled</Typography>
        </Box>
      </Paper>
    );
  }

  // Find the active step index
  const activeStep = WORKFLOW_STEPS.indexOf(currentStatus);

  return (
    <Paper sx={{ p: 3, mb: 3 }}>
      <Typography variant="h6" gutterBottom>
        Order Status Workflow
      </Typography>
      <Stepper activeStep={activeStep} alternativeLabel>
        {WORKFLOW_STEPS.map((status, index) => (
          <Step key={status} completed={index < activeStep}>
            <StepLabel>{STATUS_LABELS[status]}</StepLabel>
          </Step>
        ))}
      </Stepper>
    </Paper>
  );
};
