import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { DashboardPage } from '@/pages/Dashboard/DashboardPage';
import { healthService } from '@/services/api/healthService';

// Mock healthService
vi.mock('@/services/api/healthService', () => ({
  healthService: {
    getHealth: vi.fn(),
  },
}));

/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('DashboardPage Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should display loading state initially', () => {
    vi.mocked(healthService.getHealth).mockImplementation(
      () => new Promise(() => {}) // Never resolves
    );

    render(<DashboardPage />);

    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('should display health data after successful fetch', async () => {
    const mockHealthData = {
      status: 'healthy',
      timestamp: '2025-10-20T12:00:00Z',
      version: '1.0.0',
    };

    vi.mocked(healthService.getHealth).mockResolvedValue(mockHealthData);

    render(<DashboardPage />);

    // Wait for loading to complete
    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    // Verify system status is displayed
    expect(screen.getByText('System Dashboard')).toBeInTheDocument();
    expect(screen.getByText('System Status')).toBeInTheDocument();
    expect(screen.getByText('healthy')).toBeInTheDocument();

    // Verify API version is displayed
    expect(screen.getByText('API Version')).toBeInTheDocument();
    expect(screen.getByText('1.0.0')).toBeInTheDocument();

    // Verify timestamp is displayed
    expect(screen.getByText('Last Update')).toBeInTheDocument();
    const formattedDate = new Date(mockHealthData.timestamp).toLocaleString();
    expect(screen.getByText(formattedDate)).toBeInTheDocument();
  });

  it('should display error message on fetch failure', async () => {
    const errorMessage = 'Failed to connect to API';

    vi.mocked(healthService.getHealth).mockRejectedValue({
      response: {
        data: {
          error: {
            message: errorMessage,
          },
        },
      },
    });

    render(<DashboardPage />);

    // Wait for error to be displayed
    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    expect(screen.getByText(errorMessage)).toBeInTheDocument();
  });

  it('should display default error message when no specific error provided', async () => {
    vi.mocked(healthService.getHealth).mockRejectedValue(new Error('Network error'));

    render(<DashboardPage />);

    // Wait for error to be displayed
    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    expect(screen.getByText('Failed to fetch health data')).toBeInTheDocument();
  });

  it('should handle missing version in health data', async () => {
    const mockHealthData = {
      status: 'healthy',
      timestamp: '2025-10-20T12:00:00Z',
    };

    vi.mocked(healthService.getHealth).mockResolvedValue(mockHealthData);

    render(<DashboardPage />);

    await waitFor(() => {
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    expect(screen.getByText('System Status')).toBeInTheDocument();
    expect(screen.getByText('healthy')).toBeInTheDocument();

    // Should display N/A for missing version
    const versionCards = screen.getAllByText('N/A');
    expect(versionCards.length).toBeGreaterThan(0);
  });
});
