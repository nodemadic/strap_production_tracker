/**
 * Workflow Validation Panel Component
 * Story 3.4: Workflow Validation and Testing (AC #1)
 * Displays validation results with error/warning categorization
 */

import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Alert,
  AlertTitle,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Chip,
  CircularProgress,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Divider,
} from '@mui/material';
import {
  ExpandMore as ExpandMoreIcon,
  Error as ErrorIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
  PlayArrow as PlayArrowIcon,
  AccountTree as AccountTreeIcon,
  Inventory as InventoryIcon,
  Link as LinkIcon,
} from '@mui/icons-material';
import type { WorkflowValidationResult, ValidationError, ValidationWarning } from '@shared/types/workflow';

interface WorkflowValidationPanelProps {
  workflowId: string;
  validationResult: WorkflowValidationResult | null;
  isValidating: boolean;
  onValidate: () => void;
}

export const WorkflowValidationPanel: React.FC<WorkflowValidationPanelProps> = ({
  workflowId,
  validationResult,
  isValidating,
  onValidate,
}) => {
  const [expandedSection, setExpandedSection] = useState<string | false>('errors');

  const handleAccordionChange = (panel: string) => (_event: React.SyntheticEvent, isExpanded: boolean) => {
    setExpandedSection(isExpanded ? panel : false);
  };

  const getErrorIcon = (errorType: string) => {
    switch (errorType) {
      case 'circular_dependency':
        return <AccountTreeIcon color="error" />;
      case 'missing_resource':
        return <InventoryIcon color="error" />;
      case 'incompatible_components':
        return <LinkIcon color="error" />;
      default:
        return <ErrorIcon color="error" />;
    }
  };

  const getWarningIcon = (warningType: string) => {
    switch (warningType) {
      case 'performance':
        return <WarningIcon color="warning" />;
      default:
        return <WarningIcon color="warning" />;
    }
  };

  const renderValidationSummary = () => {
    if (!validationResult) {
      return (
        <Alert severity="info">
          <AlertTitle>No Validation Results</AlertTitle>
          Click "Validate Workflow" to check for issues.
        </Alert>
      );
    }

    const { valid, errors, warnings } = validationResult;

    if (valid && errors.length === 0 && warnings.length === 0) {
      return (
        <Alert severity="success" icon={<CheckCircleIcon />}>
          <AlertTitle>Validation Passed</AlertTitle>
          No issues found. Workflow is ready for production use.
        </Alert>
      );
    }

    if (errors.length > 0) {
      return (
        <Alert severity="error" icon={<ErrorIcon />}>
          <AlertTitle>Validation Failed</AlertTitle>
          Found {errors.length} error{errors.length > 1 ? 's' : ''} and {warnings.length} warning
          {warnings.length !== 1 ? 's' : ''}. Please fix errors before publishing.
        </Alert>
      );
    }

    if (warnings.length > 0) {
      return (
        <Alert severity="warning" icon={<WarningIcon />}>
          <AlertTitle>Validation Passed with Warnings</AlertTitle>
          Found {warnings.length} warning{warnings.length !== 1 ? 's' : ''}. Review before publishing.
        </Alert>
      );
    }

    return null;
  };

  const renderErrorsList = (errors: ValidationError[]) => {
    if (errors.length === 0) {
      return (
        <Typography variant="body2" color="text.secondary">
          No errors found
        </Typography>
      );
    }

    return (
      <List dense>
        {errors.map((error, index) => (
          <React.Fragment key={index}>
            <ListItem alignItems="flex-start">
              <ListItemIcon sx={{ minWidth: 40 }}>{getErrorIcon(error.type)}</ListItemIcon>
              <ListItemText
                primary={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="body2" fontWeight="medium">
                      {error.message}
                    </Typography>
                    <Chip label={error.type} size="small" color="error" variant="outlined" />
                  </Box>
                }
                secondary={
                  error.stepId && (
                    <Typography variant="caption" color="text.secondary">
                      Step ID: {error.stepId}
                    </Typography>
                  )
                }
              />
            </ListItem>
            {index < errors.length - 1 && <Divider component="li" />}
          </React.Fragment>
        ))}
      </List>
    );
  };

  const renderWarningsList = (warnings: ValidationWarning[]) => {
    if (warnings.length === 0) {
      return (
        <Typography variant="body2" color="text.secondary">
          No warnings found
        </Typography>
      );
    }

    return (
      <List dense>
        {warnings.map((warning, index) => (
          <React.Fragment key={index}>
            <ListItem alignItems="flex-start">
              <ListItemIcon sx={{ minWidth: 40 }}>{getWarningIcon(warning.type)}</ListItemIcon>
              <ListItemText
                primary={
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="body2" fontWeight="medium">
                      {warning.message}
                    </Typography>
                    <Chip label={warning.type} size="small" color="warning" variant="outlined" />
                  </Box>
                }
                secondary={
                  warning.stepId && (
                    <Typography variant="caption" color="text.secondary">
                      Step ID: {warning.stepId}
                    </Typography>
                  )
                }
              />
            </ListItem>
            {index < warnings.length - 1 && <Divider component="li" />}
          </React.Fragment>
        ))}
      </List>
    );
  };

  return (
    <Paper elevation={2} sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h6" fontWeight="bold">
          Workflow Validation
        </Typography>
        <Button
          variant="contained"
          color="primary"
          startIcon={isValidating ? <CircularProgress size={20} color="inherit" /> : <PlayArrowIcon />}
          onClick={onValidate}
          disabled={isValidating || !workflowId}
        >
          {isValidating ? 'Validating...' : 'Validate Workflow'}
        </Button>
      </Box>

      <Box sx={{ mb: 3 }}>{renderValidationSummary()}</Box>

      {validationResult && (
        <Box>
          <Accordion
            expanded={expandedSection === 'errors'}
            onChange={handleAccordionChange('errors')}
            disabled={validationResult.errors.length === 0}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ErrorIcon color={validationResult.errors.length > 0 ? 'error' : 'disabled'} />
                <Typography>Errors</Typography>
                <Chip
                  label={validationResult.errors.length}
                  size="small"
                  color={validationResult.errors.length > 0 ? 'error' : 'default'}
                />
              </Box>
            </AccordionSummary>
            <AccordionDetails>{renderErrorsList(validationResult.errors)}</AccordionDetails>
          </Accordion>

          <Accordion
            expanded={expandedSection === 'warnings'}
            onChange={handleAccordionChange('warnings')}
            disabled={validationResult.warnings.length === 0}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <WarningIcon color={validationResult.warnings.length > 0 ? 'warning' : 'disabled'} />
                <Typography>Warnings</Typography>
                <Chip
                  label={validationResult.warnings.length}
                  size="small"
                  color={validationResult.warnings.length > 0 ? 'warning' : 'default'}
                />
              </Box>
            </AccordionSummary>
            <AccordionDetails>{renderWarningsList(validationResult.warnings)}</AccordionDetails>
          </Accordion>
        </Box>
      )}
    </Paper>
  );
};

export default WorkflowValidationPanel;
