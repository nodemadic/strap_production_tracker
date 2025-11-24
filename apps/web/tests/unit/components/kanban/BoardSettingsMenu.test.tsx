import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BoardSettingsMenu } from '../../../../src/components/kanban/BoardSettingsMenu';
import { useKanbanStore } from '../../../../src/stores/kanbanStore';

// Mock the kanban store
vi.mock('../../../../src/stores/kanbanStore');

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('BoardSettingsMenu', () => {
  const mockUserId = 'user-123';
  const mockSetSortOrder = vi.fn();
  const mockSavePreferences = vi.fn();
  const mockResetPreferences = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();

    // Default store state
    (useKanbanStore as any).mockReturnValue({
      preferences: {
        columnWidths: {},
        collapsedColumns: [],
        defaultFilters: {},
        sortOrder: 'priority',
      },
      preferencesSaving: false,
      setSortOrder: mockSetSortOrder,
      savePreferences: mockSavePreferences,
      resetPreferences: mockResetPreferences,
    });
  });

  it('renders settings button', () => {
    render(<BoardSettingsMenu userId={mockUserId} />);

    const settingsButton = screen.getByTestId('board-settings-button');
    expect(settingsButton).toBeInTheDocument();
  });

  it('opens menu when settings button is clicked', async () => {
    render(<BoardSettingsMenu userId={mockUserId} />);

    const settingsButton = screen.getByTestId('board-settings-button');
    fireEvent.click(settingsButton);

    await waitFor(() => {
      expect(screen.getByText('Board Settings')).toBeInTheDocument();
    });
  });

  it('displays current sort order', async () => {
    render(<BoardSettingsMenu userId={mockUserId} />);

    fireEvent.click(screen.getByTestId('board-settings-button'));

    await waitFor(() => {
      const priorityRadio = screen.getByLabelText('Priority (High → Low)');
      expect(priorityRadio).toBeChecked();
    });
  });

  it('changes sort order when radio button is clicked', async () => {
    render(<BoardSettingsMenu userId={mockUserId} />);

    fireEvent.click(screen.getByTestId('board-settings-button'));

    await waitFor(() => {
      const durationRadio = screen.getByLabelText('Duration (Longest → Shortest)');
      fireEvent.click(durationRadio);
    });

    expect(mockSetSortOrder).toHaveBeenCalledWith('duration');
  });

  it('saves preferences when Save button is clicked', async () => {
    mockSavePreferences.mockResolvedValue(undefined);

    render(<BoardSettingsMenu userId={mockUserId} />);

    fireEvent.click(screen.getByTestId('board-settings-button'));

    await waitFor(() => {
      const saveButton = screen.getByText('Save Preferences');
      fireEvent.click(saveButton);
    });

    expect(mockSavePreferences).toHaveBeenCalledWith(mockUserId);
  });

  it('disables save button when saving', async () => {
    (useKanbanStore as any).mockReturnValue({
      preferences: {
        columnWidths: {},
        collapsedColumns: [],
        defaultFilters: {},
        sortOrder: 'priority',
      },
      preferencesSaving: true,
      setSortOrder: mockSetSortOrder,
      savePreferences: mockSavePreferences,
      resetPreferences: mockResetPreferences,
    });

    render(<BoardSettingsMenu userId={mockUserId} />);

    fireEvent.click(screen.getByTestId('board-settings-button'));

    await waitFor(() => {
      const saveButton = screen.getByText('Save Preferences').closest('li');
      expect(saveButton).toHaveClass('Mui-disabled');
    });
  });

  it('shows loading indicator when saving', async () => {
    (useKanbanStore as any).mockReturnValue({
      preferences: {
        columnWidths: {},
        collapsedColumns: [],
        defaultFilters: {},
        sortOrder: 'priority',
      },
      preferencesSaving: true,
      setSortOrder: mockSetSortOrder,
      savePreferences: mockSavePreferences,
      resetPreferences: mockResetPreferences,
    });

    render(<BoardSettingsMenu userId={mockUserId} />);

    fireEvent.click(screen.getByTestId('board-settings-button'));

    await waitFor(() => {
      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });
  });

  it('resets preferences when Reset button is clicked', async () => {
    render(<BoardSettingsMenu userId={mockUserId} />);

    fireEvent.click(screen.getByTestId('board-settings-button'));

    await waitFor(() => {
      const resetButton = screen.getByText('Reset to Defaults');
      fireEvent.click(resetButton);
    });

    expect(mockResetPreferences).toHaveBeenCalled();
  });

  it('closes menu after successful save', async () => {
    mockSavePreferences.mockResolvedValue(undefined);

    render(<BoardSettingsMenu userId={mockUserId} />);

    fireEvent.click(screen.getByTestId('board-settings-button'));

    await waitFor(() => {
      expect(screen.getByText('Board Settings')).toBeInTheDocument();
    });

    const saveButton = screen.getByText('Save Preferences');
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(screen.queryByText('Board Settings')).not.toBeInTheDocument();
    });
  });

  it('handles save error gracefully', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockSavePreferences.mockRejectedValue(new Error('Save failed'));

    render(<BoardSettingsMenu userId={mockUserId} />);

    fireEvent.click(screen.getByTestId('board-settings-button'));

    await waitFor(() => {
      const saveButton = screen.getByText('Save Preferences');
      fireEvent.click(saveButton);
    });

    await waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith('Failed to save preferences:', expect.any(Error));
    });

    consoleError.mockRestore();
  });
});
