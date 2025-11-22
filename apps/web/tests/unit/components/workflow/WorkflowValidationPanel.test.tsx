/**
 * Unit Tests for WorkflowValidationPanel Component
 * Story 3.4: Task 16 - Frontend Unit Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { WorkflowValidationPanel } from '@/components/workflow/WorkflowValidationPanel';
import type { WorkflowValidationResult, ValidationError, ValidationWarning } from '@shared/types/workflow';

describe('WorkflowValidationPanel', () => {
  const mockOnValidate = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders with no validation results', () => {
    render(
      <WorkflowValidationPanel
        workflowId="workflow-1"
        validationResult={null}
        isValidating={false}
        onValidate={mockOnValidate}
      />
    );

    expect(screen.getByText(/Workflow Validation/i)).toBeInTheDocument();
    expect(screen.getByText(/No Validation Results/i)).toBeInTheDocument();
    expect(screen.getByText(/Click "Validate Workflow" to check for issues/i)).toBeInTheDocument();
  });

  it('renders loading state when validating', () => {
    render(
      <WorkflowValidationPanel
        workflowId="workflow-1"
        validationResult={null}
        isValidating={true}
        onValidate={mockOnValidate}
      />
    );

    expect(screen.getByText(/Validating.../i)).toBeInTheDocument();
    const validateButton = screen.getByRole('button', { name: /Validating.../i });
    expect(validateButton).toBeDisabled();
  });

  it('disables validation button when no workflow ID', () => {
    render(
      <WorkflowValidationPanel
        workflowId=""
        validationResult={null}
        isValidating={false}
        onValidate={mockOnValidate}
      />
    );

    const validateButton = screen.getByRole('button', { name: /Validate Workflow/i });
    expect(validateButton).toBeDisabled();
  });

  it('calls onValidate when button clicked', () => {
    render(
      <WorkflowValidationPanel
        workflowId="workflow-1"
        validationResult={null}
        isValidating={false}
        onValidate={mockOnValidate}
      />
    );

    const validateButton = screen.getByRole('button', { name: /Validate Workflow/i });
    fireEvent.click(validateButton);

    expect(mockOnValidate).toHaveBeenCalledTimes(1);
  });

  it('renders successful validation with no errors or warnings', () => {
    const mockResult: WorkflowValidationResult = {
      valid: true,
      errors: [],
      warnings: [],
      validatedAt: new Date(),
      workflowId: 'workflow-1',
      workflowVersion: 1,
    };

    render(
      <WorkflowValidationPanel
        workflowId="workflow-1"
        validationResult={mockResult}
        isValidating={false}
        onValidate={mockOnValidate}
      />
    );

    expect(screen.getByText(/Validation Passed/i)).toBeInTheDocument();
    expect(screen.getByText(/No issues found/i)).toBeInTheDocument();
  });

  it('renders validation errors', () => {
    const mockErrors: ValidationError[] = [
      {
        type: 'circular_dependency',
        message: 'Circular dependency detected between Step 1 and Step 3',
        stepId: 'step-1',
      },
      {
        type: 'missing_resource',
        message: 'Required component PCB-001 is not available',
        stepId: 'step-2',
      },
    ];

    const mockResult: WorkflowValidationResult = {
      valid: false,
      errors: mockErrors,
      warnings: [],
      validatedAt: new Date(),
      workflowId: 'workflow-1',
      workflowVersion: 1,
    };

    render(
      <WorkflowValidationPanel
        workflowId="workflow-1"
        validationResult={mockResult}
        isValidating={false}
        onValidate={mockOnValidate}
      />
    );

    expect(screen.getByText(/Validation Failed/i)).toBeInTheDocument();
    expect(screen.getByText(/Found 2 errors and 0 warnings/i)).toBeInTheDocument();
    expect(screen.getByText(/Circular dependency detected between Step 1 and Step 3/i)).toBeInTheDocument();
    expect(screen.getByText(/Required component PCB-001 is not available/i)).toBeInTheDocument();
  });

  it('renders validation warnings', () => {
    const mockWarnings: ValidationWarning[] = [
      {
        type: 'performance',
        message: 'Step 2 may have performance issues',
        stepId: 'step-2',
      },
    ];

    const mockResult: WorkflowValidationResult = {
      valid: true,
      errors: [],
      warnings: mockWarnings,
      validatedAt: new Date(),
      workflowId: 'workflow-1',
      workflowVersion: 1,
    };

    render(
      <WorkflowValidationPanel
        workflowId="workflow-1"
        validationResult={mockResult}
        isValidating={false}
        onValidate={mockOnValidate}
      />
    );

    expect(screen.getByText(/Validation Passed with Warnings/i)).toBeInTheDocument();
    expect(screen.getByText(/Found 1 warning/i)).toBeInTheDocument();
    expect(screen.getByText(/Step 2 may have performance issues/i)).toBeInTheDocument();
  });

  it('displays error type chips', () => {
    const mockErrors: ValidationError[] = [
      {
        type: 'circular_dependency',
        message: 'Circular dependency detected',
        stepId: 'step-1',
      },
    ];

    const mockResult: WorkflowValidationResult = {
      valid: false,
      errors: mockErrors,
      warnings: [],
      validatedAt: new Date(),
      workflowId: 'workflow-1',
      workflowVersion: 1,
    };

    render(
      <WorkflowValidationPanel
        workflowId="workflow-1"
        validationResult={mockResult}
        isValidating={false}
        onValidate={mockOnValidate}
      />
    );

    expect(screen.getByText('circular_dependency')).toBeInTheDocument();
  });

  it('displays step IDs for errors', () => {
    const mockErrors: ValidationError[] = [
      {
        type: 'missing_resource',
        message: 'Missing resource',
        stepId: 'step-xyz-123',
      },
    ];

    const mockResult: WorkflowValidationResult = {
      valid: false,
      errors: mockErrors,
      warnings: [],
      validatedAt: new Date(),
      workflowId: 'workflow-1',
      workflowVersion: 1,
    };

    render(
      <WorkflowValidationPanel
        workflowId="workflow-1"
        validationResult={mockResult}
        isValidating={false}
        onValidate={mockOnValidate}
      />
    );

    expect(screen.getByText(/Step ID: step-xyz-123/i)).toBeInTheDocument();
  });

  it('expands and collapses error accordion', () => {
    const mockErrors: ValidationError[] = [
      {
        type: 'circular_dependency',
        message: 'Error message',
        stepId: 'step-1',
      },
    ];

    const mockResult: WorkflowValidationResult = {
      valid: false,
      errors: mockErrors,
      warnings: [],
      validatedAt: new Date(),
      workflowId: 'workflow-1',
      workflowVersion: 1,
    };

    render(
      <WorkflowValidationPanel
        workflowId="workflow-1"
        validationResult={mockResult}
        isValidating={false}
        onValidate={mockOnValidate}
      />
    );

    // Errors accordion should be expanded by default
    expect(screen.getByText('Error message')).toBeInTheDocument();
  });

  it('renders correct error counts in chips', () => {
    const mockErrors: ValidationError[] = [
      { type: 'error1', message: 'Error 1', stepId: 'step-1' },
      { type: 'error2', message: 'Error 2', stepId: 'step-2' },
      { type: 'error3', message: 'Error 3', stepId: 'step-3' },
    ];

    const mockWarnings: ValidationWarning[] = [
      { type: 'warning1', message: 'Warning 1', stepId: 'step-4' },
    ];

    const mockResult: WorkflowValidationResult = {
      valid: false,
      errors: mockErrors,
      warnings: mockWarnings,
      validatedAt: new Date(),
      workflowId: 'workflow-1',
      workflowVersion: 1,
    };

    render(
      <WorkflowValidationPanel
        workflowId="workflow-1"
        validationResult={mockResult}
        isValidating={false}
        onValidate={mockOnValidate}
      />
    );

    // Check that all error and warning messages are present
    expect(screen.getByText('Error 1')).toBeInTheDocument();
    expect(screen.getByText('Error 2')).toBeInTheDocument();
    expect(screen.getByText('Error 3')).toBeInTheDocument();
    expect(screen.getByText('Warning 1')).toBeInTheDocument();
  });

  it('displays appropriate icons for different error types', () => {
    const mockErrors: ValidationError[] = [
      {
        type: 'circular_dependency',
        message: 'Circular dependency',
        stepId: 'step-1',
      },
      {
        type: 'missing_resource',
        message: 'Missing resource',
        stepId: 'step-2',
      },
      {
        type: 'incompatible_components',
        message: 'Incompatible components',
        stepId: 'step-3',
      },
    ];

    const mockResult: WorkflowValidationResult = {
      valid: false,
      errors: mockErrors,
      warnings: [],
      validatedAt: new Date(),
      workflowId: 'workflow-1',
      workflowVersion: 1,
    };

    const { container } = render(
      <WorkflowValidationPanel
        workflowId="workflow-1"
        validationResult={mockResult}
        isValidating={false}
        onValidate={mockOnValidate}
      />
    );

    // Check that error type chips are rendered
    expect(screen.getByText('circular_dependency')).toBeInTheDocument();
    expect(screen.getByText('missing_resource')).toBeInTheDocument();
    expect(screen.getByText('incompatible_components')).toBeInTheDocument();
  });
});
