/**
 * Unit Tests for ValidationHistory Component
 * Story 3.4: Task 16 - Frontend Unit Tests
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ValidationHistory } from '@/components/workflow/ValidationHistory';
import type { ValidationHistoryEntry } from '@shared/types/workflow';

describe('ValidationHistory', () => {
  const mockOnRefresh = vi.fn();
  const mockOnViewDetails = vi.fn();
  const mockOnExport = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders with no workflow selected', () => {
    render(
      <ValidationHistory
        workflowId=""
        history={[]}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText(/Validation History/i)).toBeInTheDocument();
    expect(screen.getByText(/No Workflow Selected/i)).toBeInTheDocument();
  });

  it('renders with empty history', () => {
    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={[]}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText(/No Validation History/i)).toBeInTheDocument();
    expect(screen.getByText(/No validation runs found for this workflow/i)).toBeInTheDocument();
  });

  it('displays loading state', () => {
    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={[]}
        isLoading={true}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('calls onRefresh when refresh button clicked', () => {
    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={[]}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    const refreshButton = screen.getByRole('button', { name: /Refresh history/i });
    fireEvent.click(refreshButton);

    expect(mockOnRefresh).toHaveBeenCalledTimes(1);
  });

  it('displays validation history entries', () => {
    const mockHistory: ValidationHistoryEntry[] = [
      {
        id: 'val-1',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        validationType: 'full',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-1',
        performedByName: 'John Doe',
        performedAt: new Date('2024-01-15T10:00:00Z'),
      },
      {
        id: 'val-2',
        workflowId: 'workflow-1',
        workflowVersion: 2,
        validationType: 'structure',
        result: 'failed',
        errorCount: 3,
        warningCount: 1,
        performedBy: 'user-2',
        performedByName: 'Jane Smith',
        performedAt: new Date('2024-01-16T15:30:00Z'),
      },
    ];

    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    expect(screen.getByText(/Passed/i)).toBeInTheDocument();
    expect(screen.getByText(/Failed \(3 errors\)/i)).toBeInTheDocument();
  });

  it('displays validation types as chips', () => {
    const mockHistory: ValidationHistoryEntry[] = [
      {
        id: 'val-1',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        validationType: 'full',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-1',
        performedAt: new Date(),
      },
    ];

    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText('full')).toBeInTheDocument();
  });

  it('displays workflow version', () => {
    const mockHistory: ValidationHistoryEntry[] = [
      {
        id: 'val-1',
        workflowId: 'workflow-1',
        workflowVersion: 5,
        validationType: 'full',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-1',
        performedAt: new Date(),
      },
    ];

    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText('v5')).toBeInTheDocument();
  });

  it('formats date and time correctly', () => {
    const mockHistory: ValidationHistoryEntry[] = [
      {
        id: 'val-1',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        validationType: 'full',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-1',
        performedAt: new Date('2024-01-15T14:30:45Z'),
      },
    ];

    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    // Check that date is formatted (actual format may vary by locale)
    const dateCell = screen.getByText(/Jan/i);
    expect(dateCell).toBeInTheDocument();
  });

  it('displays error and warning counts', () => {
    const mockHistory: ValidationHistoryEntry[] = [
      {
        id: 'val-1',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        validationType: 'full',
        result: 'failed',
        errorCount: 5,
        warningCount: 3,
        performedBy: 'user-1',
        performedAt: new Date(),
      },
    ];

    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('filters history by status', () => {
    const mockHistory: ValidationHistoryEntry[] = [
      {
        id: 'val-1',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        validationType: 'full',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-1',
        performedByName: 'Pass User',
        performedAt: new Date(),
      },
      {
        id: 'val-2',
        workflowId: 'workflow-1',
        workflowVersion: 2,
        validationType: 'full',
        result: 'failed',
        errorCount: 2,
        warningCount: 0,
        performedBy: 'user-2',
        performedByName: 'Fail User',
        performedAt: new Date(),
      },
    ];

    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    // Initially both should be visible
    expect(screen.getByText('Pass User')).toBeInTheDocument();
    expect(screen.getByText('Fail User')).toBeInTheDocument();

    // Filter to only failed
    const statusFilter = screen.getByLabelText(/Status/i);
    fireEvent.mouseDown(statusFilter);
    const failedOption = screen.getByRole('option', { name: /Failed/i });
    fireEvent.click(failedOption);

    // Only failed should be visible now
    expect(screen.queryByText('Pass User')).not.toBeInTheDocument();
    expect(screen.getByText('Fail User')).toBeInTheDocument();
  });

  it('filters history by validation type', () => {
    const mockHistory: ValidationHistoryEntry[] = [
      {
        id: 'val-1',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        validationType: 'full',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-1',
        performedByName: 'Full Validation User',
        performedAt: new Date(),
      },
      {
        id: 'val-2',
        workflowId: 'workflow-1',
        workflowVersion: 2,
        validationType: 'structure',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-2',
        performedByName: 'Structure Validation User',
        performedAt: new Date(),
      },
    ];

    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    // Initially both should be visible
    expect(screen.getByText('Full Validation User')).toBeInTheDocument();
    expect(screen.getByText('Structure Validation User')).toBeInTheDocument();

    // Filter to only structure
    const typeFilter = screen.getByLabelText(/Type/i);
    fireEvent.mouseDown(typeFilter);
    const structureOption = screen.getByRole('option', { name: /structure/i });
    fireEvent.click(structureOption);

    // Only structure validation should be visible now
    expect(screen.queryByText('Full Validation User')).not.toBeInTheDocument();
    expect(screen.getByText('Structure Validation User')).toBeInTheDocument();
  });

  it('supports pagination', () => {
    const mockHistory: ValidationHistoryEntry[] = Array.from({ length: 25 }, (_, i) => ({
      id: `val-${i}`,
      workflowId: 'workflow-1',
      workflowVersion: 1,
      validationType: 'full',
      result: 'passed',
      errorCount: 0,
      warningCount: 0,
      performedBy: `user-${i}`,
      performedByName: `User ${i}`,
      performedAt: new Date(),
    }));

    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    // Should show pagination controls
    expect(screen.getByText(/1–10 of 25/i)).toBeInTheDocument();
  });

  it('calls onViewDetails when view details button clicked', () => {
    const mockHistory: ValidationHistoryEntry[] = [
      {
        id: 'val-1',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        validationType: 'full',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-1',
        performedAt: new Date(),
      },
    ];

    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
        onViewDetails={mockOnViewDetails}
      />
    );

    const viewButton = screen.getByRole('button', { name: /View details/i });
    fireEvent.click(viewButton);

    expect(mockOnViewDetails).toHaveBeenCalledWith(mockHistory[0]);
  });

  it('calls onExport when export button clicked', () => {
    const mockHistory: ValidationHistoryEntry[] = [
      {
        id: 'val-1',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        validationType: 'full',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-1',
        performedAt: new Date(),
      },
    ];

    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
        onExport={mockOnExport}
      />
    );

    const exportButton = screen.getByRole('button', { name: /Export report/i });
    fireEvent.click(exportButton);

    expect(mockOnExport).toHaveBeenCalledWith(mockHistory[0]);
  });

  it('displays appropriate icons for different result types', () => {
    const mockHistory: ValidationHistoryEntry[] = [
      {
        id: 'val-1',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        validationType: 'full',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-1',
        performedAt: new Date(),
      },
      {
        id: 'val-2',
        workflowId: 'workflow-1',
        workflowVersion: 2,
        validationType: 'full',
        result: 'failed',
        errorCount: 1,
        warningCount: 0,
        performedBy: 'user-2',
        performedAt: new Date(),
      },
      {
        id: 'val-3',
        workflowId: 'workflow-1',
        workflowVersion: 3,
        validationType: 'full',
        result: 'warning',
        errorCount: 0,
        warningCount: 1,
        performedBy: 'user-3',
        performedAt: new Date(),
      },
    ];

    const { container } = render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    // Check for result chips
    expect(screen.getByText(/Passed/i)).toBeInTheDocument();
    expect(screen.getByText(/Failed \(1 errors\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Warning \(1 warnings\)/i)).toBeInTheDocument();
  });

  it('displays performer name or fallback to performer ID', () => {
    const mockHistory: ValidationHistoryEntry[] = [
      {
        id: 'val-1',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        validationType: 'full',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-1',
        performedByName: 'John Doe',
        performedAt: new Date(),
      },
      {
        id: 'val-2',
        workflowId: 'workflow-1',
        workflowVersion: 2,
        validationType: 'full',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-2',
        // No performedByName, should fallback to performedBy
        performedAt: new Date(),
      },
    ];

    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('user-2')).toBeInTheDocument();
  });

  it('shows zero count chip for entries with no issues', () => {
    const mockHistory: ValidationHistoryEntry[] = [
      {
        id: 'val-1',
        workflowId: 'workflow-1',
        workflowVersion: 1,
        validationType: 'full',
        result: 'passed',
        errorCount: 0,
        warningCount: 0,
        performedBy: 'user-1',
        performedAt: new Date(),
      },
    ];

    render(
      <ValidationHistory
        workflowId="workflow-1"
        history={mockHistory}
        isLoading={false}
        onRefresh={mockOnRefresh}
      />
    );

    // Should show a success chip with 0 count
    expect(screen.getByText('0')).toBeInTheDocument();
  });
});
