import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { KanbanFilters } from '../../../../src/components/kanban/KanbanFilters';
import type { KanbanFilters as KanbanFiltersType } from '@strap-tracker/shared/types';

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('KanbanFilters', () => {
  const mockOnFiltersChange = vi.fn();
  const mockOnClearFilters = vi.fn();

  const defaultProps = {
    filters: {},
    onFiltersChange: mockOnFiltersChange,
    onClearFilters: mockOnClearFilters,
  };

  it('should render filter controls', () => {
    render(<KanbanFilters {...defaultProps} />);

    expect(screen.getByText('Filters')).toBeInTheDocument();
    expect(screen.getByLabelText('Product Line')).toBeInTheDocument();
    expect(screen.getByLabelText('Status')).toBeInTheDocument();
    expect(screen.getByLabelText('Priority')).toBeInTheDocument();
  });

  it('should show clear filters button when filters are active', () => {
    const filters: KanbanFiltersType = {
      productLine: 'Respiration',
    };

    render(<KanbanFilters {...defaultProps} filters={filters} />);

    expect(screen.getByText('Clear Filters')).toBeInTheDocument();
  });

  it('should not show clear filters button when no filters are active', () => {
    render(<KanbanFilters {...defaultProps} />);

    expect(screen.queryByText('Clear Filters')).not.toBeInTheDocument();
  });
});
