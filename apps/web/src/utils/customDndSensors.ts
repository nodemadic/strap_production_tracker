/**
 * Custom DnD Sensors
 *
 * Custom pointer sensor that prevents drag activation from modal/dialog elements.
 * This fixes the issue where clicks on dialogs/popovers pass through to kanban cards.
 */

import { PointerSensor, PointerSensorOptions } from '@dnd-kit/core';
import type { PointerEvent } from 'react';

/**
 * Checks if an element is inside a modal, dialog, popover, or other overlay
 */
function isInteractiveOverlayElement(element: Element | null): boolean {
  if (!element) return false;

  // Check for MUI overlay components
  if (
    element.closest('.MuiDialog-root') ||
    element.closest('.MuiModal-root') ||
    element.closest('.MuiPopover-root') ||
    element.closest('.MuiMenu-root') ||
    element.closest('.MuiBackdrop-root') ||
    element.closest('.MuiDrawer-root')
  ) {
    return true;
  }

  // Check for ARIA role attributes
  if (
    element.closest('[role="dialog"]') ||
    element.closest('[role="presentation"]') ||
    element.closest('[role="menu"]') ||
    element.closest('[role="listbox"]')
  ) {
    return true;
  }

  // Check for portal containers (MUI renders modals in portals)
  if (element.closest('[data-mui-portal]')) {
    return true;
  }

  return false;
}

/**
 * Custom PointerSensor that ignores events from modal/dialog elements
 *
 * This prevents the DnD system from capturing pointer events that originate
 * from overlay elements like dialogs, popovers, and menus.
 */
export class ModalAwarePointerSensor extends PointerSensor {
  static activators = [
    {
      eventName: 'onPointerDown' as const,
      handler: (
        { nativeEvent: event }: PointerEvent,
        _options: PointerSensorOptions
      ): boolean => {
        // Don't activate drag if the event target is inside a modal/dialog
        if (isInteractiveOverlayElement(event.target as Element)) {
          return false;
        }

        // Also check if any modal is currently open by looking at body attributes
        // MUI adds aria-hidden to root when modal is open
        const root = document.getElementById('root');
        if (root?.getAttribute('aria-hidden') === 'true') {
          return false;
        }

        // Check if there are any open MUI dialogs in the DOM
        const openDialogs = document.querySelectorAll('.MuiDialog-root');
        if (openDialogs.length > 0) {
          // Check if the click target is outside the kanban board (inside dialog)
          const kanbanBoard = (event.target as Element).closest('[data-dnd-context]');
          if (!kanbanBoard) {
            return false;
          }
        }

        return true;
      },
    },
  ];
}
