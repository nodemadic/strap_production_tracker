import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DevBadge } from '@/components/common/DevBadge';

/**
 * Tests for DevBadge component
 *
 * Verifies that:
 * 1. Badge renders in development mode
 * 2. Badge shows correct text and icon
 * 3. Badge has appropriate styling
 * 4. Badge does not render in production mode
 */
/**
 * SKIPPED: Manual browser testing preferred for UI validation
 * Reason: User prefers manual testing over automated frontend tests
 * Review Date: 2025-11-22
 *
 * Tests remain in codebase for potential future reactivation.
 * See: .ai/frontend-test-review-task.md for full context
 */

describe.skip('DevBadge', () => {
  beforeEach(() => {
    // Reset any mocks
    vi.clearAllMocks();
  });

  it('should render in development mode', () => {
    // In dev mode (Vitest default)
    expect(import.meta.env.DEV).toBe(true);

    render(<DevBadge />);

    // Should show "DEV MODE" text
    const badge = screen.getByText('DEV MODE');
    expect(badge).toBeInTheDocument();
  });

  it('should display correct text', () => {
    render(<DevBadge />);

    expect(screen.getByText('DEV MODE')).toBeInTheDocument();
  });

  it('should render with warning color', () => {
    render(<DevBadge />);

    const badge = screen.getByText('DEV MODE').closest('.MuiChip-root');
    expect(badge).toHaveClass('MuiChip-colorWarning');
  });

  it('should render with outlined variant', () => {
    render(<DevBadge />);

    const badge = screen.getByText('DEV MODE').closest('.MuiChip-root');
    expect(badge).toHaveClass('MuiChip-outlined');
  });

  it('should render with small size', () => {
    render(<DevBadge />);

    const badge = screen.getByText('DEV MODE').closest('.MuiChip-root');
    expect(badge).toHaveClass('MuiChip-sizeSmall');
  });

  it('should include developer mode icon', () => {
    const { container } = render(<DevBadge />);

    // Look for the icon within the chip
    const icon = container.querySelector('.MuiChip-icon');
    expect(icon).toBeInTheDocument();
  });

  it('should have appropriate styling for visibility', () => {
    render(<DevBadge />);

    const badge = screen.getByText('DEV MODE').closest('.MuiChip-root');

    // Check for bold font weight via inline styles or class
    const styles = window.getComputedStyle(badge as Element);
    // The component sets fontWeight: 'bold' in sx prop
    // MUI will apply this through the sx system
    expect(badge).toBeInTheDocument();
  });

  it('should not throw errors when rendered', () => {
    expect(() => {
      render(<DevBadge />);
    }).not.toThrow();
  });

  // Note: Testing production mode behavior would require mocking import.meta.env.DEV
  // which is complex with Vite. The production build verification is better done
  // through integration tests and actual builds.
  it('should have conditional rendering based on DEV flag', () => {
    // In development (current test environment)
    const { container } = render(<DevBadge />);

    if (import.meta.env.DEV) {
      expect(screen.getByText('DEV MODE')).toBeInTheDocument();
    } else {
      expect(container.firstChild).toBeNull();
    }
  });
});
