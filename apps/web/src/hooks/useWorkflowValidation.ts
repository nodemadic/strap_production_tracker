/**
 * Workflow Validation Hook
 * Story 3.2: Drag-and-Drop Workflow Builder - AC #4
 * Performs live validation of workflow structure
 */

import { useEffect, useMemo } from 'react';
import { debounce } from 'lodash';
import { workflowService } from '@/services/api/workflowService';
import { useWorkflowStore } from '@/stores/workflowStore';

interface UseWorkflowValidationOptions {
  enabled?: boolean;
  debounceMs?: number;
}

/**
 * Live workflow validation hook with debouncing
 *
 * @param options - Configuration options
 */
export const useWorkflowValidation = (
  options: UseWorkflowValidationOptions = {}
) => {
  const { enabled = true, debounceMs = 500 } = options;
  const { currentWorkflow, setValidationResults } = useWorkflowStore();

  // Create debounced validation function
  const debouncedValidate = useMemo(
    () =>
      debounce(async (steps: any[]) => {
        try {
          const result = await workflowService.validateWorkflow(steps);
          setValidationResults(result.errors, result.warnings);
        } catch (error) {
          console.error('Validation failed:', error);
          setValidationResults(
            [
              {
                type: 'VALIDATION_ERROR',
                message: 'Failed to validate workflow',
              },
            ],
            []
          );
        }
      }, debounceMs),
    [setValidationResults, debounceMs]
  );

  // Run validation when workflow steps change
  useEffect(() => {
    if (enabled && currentWorkflow?.steps && currentWorkflow.steps.length > 0) {
      debouncedValidate(currentWorkflow.steps);
    } else if (enabled && currentWorkflow?.steps.length === 0) {
      // Clear validation when no steps
      setValidationResults([], []);
    }

    // Cleanup
    return () => {
      debouncedValidate.cancel();
    };
  }, [enabled, currentWorkflow?.steps, debouncedValidate, setValidationResults]);
};

export default useWorkflowValidation;
