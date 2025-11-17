/**
 * Auto-Save Hook
 * Story 3.2: Drag-and-Drop Workflow Builder - AC #7
 * Automatically saves workflow changes with debouncing
 */

import { useEffect, useRef, useState } from 'react';
import { debounce } from 'lodash';
import { workflowService } from '@/services/api/workflowService';
import { useWorkflowStore } from '@/stores/workflowStore';
import type { Workflow } from '@shared/types/workflow';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface UseAutoSaveOptions {
  enabled?: boolean;
  debounceMs?: number;
}

/**
 * Auto-save hook with 5-second debounce
 *
 * @param workflowId - ID of workflow to auto-save
 * @param options - Configuration options
 * @returns Current save status
 */
export const useAutoSave = (
  workflowId: string | undefined,
  options: UseAutoSaveOptions = {}
): SaveStatus => {
  const { enabled = true, debounceMs = 5000 } = options;
  const { currentWorkflow, isDirty, markSaved } = useWorkflowStore();
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');

  // Create debounced save function
  const debouncedSave = useRef(
    debounce(async (workflow: Workflow) => {
      if (!workflow.id) return;

      setSaveStatus('saving');
      try {
        await workflowService.autosaveWorkflow(workflow.id, {
          name: workflow.name,
          description: workflow.description,
          steps: workflow.steps,
        });

        markSaved();
        setSaveStatus('saved');

        // Reset to idle after 2 seconds
        setTimeout(() => {
          setSaveStatus('idle');
        }, 2000);
      } catch (error) {
        console.error('Auto-save failed:', error);
        setSaveStatus('error');
      }
    }, debounceMs)
  ).current;

  // Trigger auto-save when workflow changes
  useEffect(() => {
    if (enabled && isDirty && currentWorkflow && workflowId) {
      debouncedSave(currentWorkflow);
    }
  }, [enabled, isDirty, currentWorkflow, workflowId, debouncedSave]);

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      debouncedSave.cancel();
    };
  }, [debouncedSave]);

  return saveStatus;
};

export default useAutoSave;
