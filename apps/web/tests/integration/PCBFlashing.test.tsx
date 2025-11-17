/**
 * PCB Flashing Page Integration Tests
 * Story 2.2: PCB Serial Number Assignment System
 *
 * IMPLEMENTATION NOTE (Story 3.6, Task 8):
 * Refactored to use MSW (Mock Service Worker) instead of Vitest vi.mock()
 * This resolves React Query hook mocking issues by intercepting HTTP requests
 * at the network level. Same solution as applied to BulkSerialAssignment tests (Task 7).
 *
 * MSW BENEFITS:
 * - Works seamlessly with React Query's data fetching
 * - Provides realistic network-level mocking
 * - Better test isolation and reliability
 * - Easier to maintain and debug
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PCBFlashingPage from '@/pages/Inventory/PCBFlashing';
import { server } from '../utils/msw/server';
import { createCustomHandlers } from '../utils/msw/handlers';
import { http, HttpResponse } from 'msw';

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
      mutations: {
        retry: false,
      },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>{children}</BrowserRouter>
    </QueryClientProvider>
  );
};

describe('PCB Flashing Page Integration Tests', () => {
  beforeEach(() => {
    // MSW handlers are reset automatically in setup.ts
  });

  describe('Page Load and Navigation', () => {
    it('should fetch next serial number on page load', async () => {
      server.use(createCustomHandlers.nextSerial('000042'));

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByDisplayValue('000042')).toBeInTheDocument();
      });
    });

    it('should render both Single and Bulk tabs', async () => {
      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByRole('tab', { name: /single/i })).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: /bulk/i })).toBeInTheDocument();
      });
    });

    it('should switch between Single and Bulk modes', async () => {
      const user = userEvent.setup();

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByRole('tab', { name: /single/i })).toBeInTheDocument();
      });

      const bulkTab = screen.getByRole('tab', { name: /bulk/i });
      await user.click(bulkTab);

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });
    });
  });

  describe('Single PCB Registration Workflow', () => {
    it('should complete full single PCB registration workflow', async () => {
      const user = userEvent.setup();

      const mockCreatedPCB = {
        id: 'pcb-1',
        serialNumber: '000042',
        firmwareVersion: 'v2.1.0',
        componentId: 'comp-1',
        status: 'Flashed' as const,
        flashedAt: '2025-10-21T10:30:00Z',
        flashedBy: 'user-123',
        createdAt: '2025-10-21T10:30:00Z',
        updatedAt: '2025-10-21T10:30:00Z',
      };

      server.use(
        createCustomHandlers.nextSerial('000042'),
        http.post('http://localhost:3000/api/v1/pcbs', async ({ request }) => {
          const body = await request.json() as any;
          return HttpResponse.json({
            ...mockCreatedPCB,
            serialNumber: body.serialNumber,
            firmwareVersion: body.firmwareVersion,
            componentId: body.componentId,
          });
        })
      );

      // Set up next serial after creation
      let creationCount = 0;
      server.use(
        http.get('http://localhost:3000/api/v1/pcbs/next-serial', () => {
          creationCount++;
          return HttpResponse.json({
            serialNumber: creationCount === 0 ? '000042' : '000043',
          });
        })
      );

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      // Wait for page to load
      await waitFor(() => {
        expect(screen.getByDisplayValue('000042')).toBeInTheDocument();
      });

      // Fill in firmware version
      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v2.1.0');

      // Select component
      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);

      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      // Submit form
      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      // Verify success message appears
      await waitFor(() => {
        expect(screen.getByText(/successfully registered PCB/i)).toBeInTheDocument();
      });
    });

    it('should create PCB with suggested serial number', async () => {
      const user = userEvent.setup();

      let capturedRequest: any = null;
      server.use(
        http.post('http://localhost:3000/api/v1/pcbs', async ({ request }) => {
          capturedRequest = await request.json();
          return HttpResponse.json({
            id: 'pcb-1',
            serialNumber: '000001',
            firmwareVersion: 'v1.0.0',
            componentId: 'comp-1',
            status: 'Flashed' as const,
            flashedAt: '2025-10-21T00:00:00Z',
            flashedBy: 'user-123',
            createdAt: '2025-10-21T00:00:00Z',
            updatedAt: '2025-10-21T00:00:00Z',
          });
        })
      );

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Use suggested serial (don't change it)
      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(capturedRequest).toBeTruthy();
        expect(capturedRequest.serialNumber).toBe('000001');
      });
    });

    it('should create PCB with manually entered serial number', async () => {
      const user = userEvent.setup();

      let capturedRequest: any = null;
      server.use(
        http.post('http://localhost:3000/api/v1/pcbs', async ({ request }) => {
          capturedRequest = await request.json();
          return HttpResponse.json({
            id: 'pcb-1',
            serialNumber: '999999',
            firmwareVersion: 'v1.0.0',
            componentId: 'comp-1',
            status: 'Flashed' as const,
            flashedAt: '2025-10-21T00:00:00Z',
            flashedBy: 'user-123',
            createdAt: '2025-10-21T00:00:00Z',
            updatedAt: '2025-10-21T00:00:00Z',
          });
        })
      );

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Manually enter different serial
      const serialInput = screen.getByLabelText(/serial number/i);
      await user.clear(serialInput);
      await user.type(serialInput, '999999');

      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(capturedRequest).toBeTruthy();
        expect(capturedRequest.serialNumber).toBe('999999');
      });
    });

    it('should prevent duplicate serial numbers', async () => {
      const user = userEvent.setup();

      server.use(createCustomHandlers.duplicateSerialError('000001'));

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      // Verify error message is displayed
      await waitFor(() => {
        expect(screen.getByText(/serial number 000001 already exists/i)).toBeInTheDocument();
      });
    });

    it('should validate serial number format before submission', async () => {
      const user = userEvent.setup();

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Enter invalid serial
      const serialInput = screen.getByLabelText(/serial number/i);
      await user.clear(serialInput);
      await user.type(serialInput, '123'); // Too short

      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      // Validation error should prevent API call
      await waitFor(() => {
        expect(screen.getByText(/must be exactly 6 digits/i)).toBeInTheDocument();
      });
    });
  });

  describe('Bulk PCB Registration Workflow', () => {
    it('should complete full bulk PCB registration workflow', async () => {
      const user = userEvent.setup();

      server.use(createCustomHandlers.nextSerial('000100'));

      const mockCreatedPCBs = [
        {
          id: 'pcb-1',
          serialNumber: '000100',
          firmwareVersion: 'v3.0.0',
          componentId: 'comp-2',
          status: 'Flashed' as const,
          flashedAt: '2025-10-21T00:00:00Z',
          flashedBy: 'user-123',
          createdAt: '2025-10-21T00:00:00Z',
          updatedAt: '2025-10-21T00:00:00Z',
        },
        {
          id: 'pcb-2',
          serialNumber: '000101',
          firmwareVersion: 'v3.0.0',
          componentId: 'comp-2',
          status: 'Flashed' as const,
          flashedAt: '2025-10-21T00:00:00Z',
          flashedBy: 'user-123',
          createdAt: '2025-10-21T00:00:00Z',
          updatedAt: '2025-10-21T00:00:00Z',
        },
        {
          id: 'pcb-3',
          serialNumber: '000102',
          firmwareVersion: 'v3.0.0',
          componentId: 'comp-2',
          status: 'Flashed' as const,
          flashedAt: '2025-10-21T00:00:00Z',
          flashedBy: 'user-123',
          createdAt: '2025-10-21T00:00:00Z',
          updatedAt: '2025-10-21T00:00:00Z',
        },
      ];

      server.use(
        http.post('http://localhost:3000/api/v1/pcbs/bulk', () => {
          return HttpResponse.json(mockCreatedPCBs);
        })
      );

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      // Switch to bulk tab
      await waitFor(() => {
        expect(screen.getByRole('tab', { name: /bulk/i })).toBeInTheDocument();
      });

      const bulkTab = screen.getByRole('tab', { name: /bulk/i });
      await user.click(bulkTab);

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      // Enter batch size
      const batchSizeInput = screen.getByLabelText(/batch size/i);
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '3');

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      // Verify sequential serials generated
      await waitFor(() => {
        expect(screen.getByDisplayValue('000100')).toBeInTheDocument();
        expect(screen.getByDisplayValue('000101')).toBeInTheDocument();
        expect(screen.getByDisplayValue('000102')).toBeInTheDocument();
      });

      // Set common firmware version
      const commonFirmwareInput = screen.getByLabelText(/common firmware version/i);
      await user.type(commonFirmwareInput, 'v3.0.0');

      // Set common component
      const commonComponentSelect = screen.getByLabelText(/common component/i);
      await user.click(commonComponentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev B/i);
      await user.click(pcbOption);

      // Apply common values
      const applyButton = screen.getByRole('button', { name: /apply to all/i });
      await user.click(applyButton);

      // Submit batch
      const submitButton = screen.getByRole('button', { name: /flash batch/i });
      await user.click(submitButton);

      // Verify success message
      await waitFor(() => {
        expect(screen.getByText(/successfully registered 3 PCBs/i)).toBeInTheDocument();
      });
    });

    it('should handle bulk validation errors', async () => {
      const user = userEvent.setup();

      server.use(createCustomHandlers.bulkDuplicateError('000001'));

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      // Switch to bulk tab
      const bulkTab = screen.getByRole('tab', { name: /bulk/i });
      await user.click(bulkTab);

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      // Generate batch
      const batchSizeInput = screen.getByLabelText(/batch size/i);
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '2');

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      // Fill common values
      const commonFirmwareInput = screen.getByLabelText(/common firmware version/i);
      await user.type(commonFirmwareInput, 'v1.0.0');

      const commonComponentSelect = screen.getByLabelText(/common component/i);
      await user.click(commonComponentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const applyButton = screen.getByRole('button', { name: /apply to all/i });
      await user.click(applyButton);

      // Submit and expect error
      const submitButton = screen.getByRole('button', { name: /flash batch/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/duplicate serial number in batch/i)).toBeInTheDocument();
      });
    });

    it('should enforce batch size limit of 100 PCBs', async () => {
      const user = userEvent.setup();

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      const bulkTab = screen.getByRole('tab', { name: /bulk/i });
      await user.click(bulkTab);

      await waitFor(() => {
        expect(screen.getByLabelText(/batch size/i)).toBeInTheDocument();
      });

      const batchSizeInput = screen.getByLabelText(/batch size/i);
      await user.clear(batchSizeInput);
      await user.type(batchSizeInput, '150');

      const generateButton = screen.getByRole('button', { name: /generate batch/i });
      await user.click(generateButton);

      await waitFor(() => {
        expect(screen.getByText(/batch size cannot exceed 100/i)).toBeInTheDocument();
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle network errors gracefully', async () => {
      const user = userEvent.setup();

      server.use(
        http.post('http://localhost:3000/api/v1/pcbs', () => {
          return HttpResponse.error();
        })
      );

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByDisplayValue('000001')).toBeInTheDocument();
      });

      const firmwareInput = screen.getByLabelText(/firmware version/i);
      await user.type(firmwareInput, 'v1.0.0');

      const componentSelect = screen.getByLabelText(/component/i);
      await user.click(componentSelect);
      const pcbOption = await screen.findByText(/Main PCB Rev A/i);
      await user.click(pcbOption);

      const submitButton = screen.getByRole('button', { name: /flash & register/i });
      await user.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText(/failed to register PCB/i)).toBeInTheDocument();
      });
    });

    it('should display error when next serial fetch fails', async () => {
      server.use(createCustomHandlers.networkError('/pcbs/next-serial'));

      render(<PCBFlashingPage />, { wrapper: createWrapper() });

      await waitFor(() => {
        expect(screen.getByText(/failed to load next serial/i)).toBeInTheDocument();
      });
    });
  });
});
