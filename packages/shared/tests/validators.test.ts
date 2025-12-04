/**
 * Validator Tests
 * Story 6.0.6: Local Development Workflow
 */

import {
  isValidUserRole,
  isValidComponentCategory,
  isValidPCBStatus,
  isValidTestStatus,
  isValidStrapStatus,
  isValidStrapPriority,
  isValidOrderStatus,
  isValidWorkflowStatus,
  isValidAdjustmentType,
  isValidTrackingMode,
  UserRoleValues,
  ComponentCategoryValues,
  PCBStatusValues,
  TestStatusValues,
  StrapStatusValues,
  StrapPriorityValues,
  OrderStatusValues,
  WorkflowStatusValues,
  AdjustmentTypeValues,
  TrackingModeValues,
} from '../src/validators';

describe('Validators', () => {
  describe('isValidUserRole', () => {
    it('should return true for valid roles', () => {
      UserRoleValues.forEach((role) => {
        expect(isValidUserRole(role)).toBe(true);
      });
    });

    it('should return false for invalid roles', () => {
      expect(isValidUserRole('InvalidRole')).toBe(false);
      expect(isValidUserRole('')).toBe(false);
    });
  });

  describe('isValidComponentCategory', () => {
    it('should return true for valid categories', () => {
      ComponentCategoryValues.forEach((cat) => {
        expect(isValidComponentCategory(cat)).toBe(true);
      });
    });

    it('should return false for invalid categories', () => {
      expect(isValidComponentCategory('InvalidCategory')).toBe(false);
    });
  });

  describe('isValidPCBStatus', () => {
    it('should return true for valid statuses', () => {
      PCBStatusValues.forEach((status) => {
        expect(isValidPCBStatus(status)).toBe(true);
      });
    });

    it('should return false for invalid statuses', () => {
      expect(isValidPCBStatus('InvalidStatus')).toBe(false);
    });
  });

  describe('isValidTestStatus', () => {
    it('should return true for valid statuses', () => {
      TestStatusValues.forEach((status) => {
        expect(isValidTestStatus(status)).toBe(true);
      });
    });

    it('should return false for invalid statuses', () => {
      expect(isValidTestStatus('InvalidStatus')).toBe(false);
    });
  });

  describe('isValidStrapStatus', () => {
    it('should return true for valid statuses', () => {
      StrapStatusValues.forEach((status) => {
        expect(isValidStrapStatus(status)).toBe(true);
      });
    });

    it('should return false for invalid statuses', () => {
      expect(isValidStrapStatus('InvalidStatus')).toBe(false);
    });
  });

  describe('isValidStrapPriority', () => {
    it('should return true for valid priorities', () => {
      StrapPriorityValues.forEach((priority) => {
        expect(isValidStrapPriority(priority)).toBe(true);
      });
    });

    it('should return false for invalid priorities', () => {
      expect(isValidStrapPriority('InvalidPriority')).toBe(false);
    });
  });

  describe('isValidOrderStatus', () => {
    it('should return true for valid statuses', () => {
      OrderStatusValues.forEach((status) => {
        expect(isValidOrderStatus(status)).toBe(true);
      });
    });

    it('should return false for invalid statuses', () => {
      expect(isValidOrderStatus('InvalidStatus')).toBe(false);
    });
  });

  describe('isValidWorkflowStatus', () => {
    it('should return true for valid statuses', () => {
      WorkflowStatusValues.forEach((status) => {
        expect(isValidWorkflowStatus(status)).toBe(true);
      });
    });

    it('should return false for invalid statuses', () => {
      expect(isValidWorkflowStatus('InvalidStatus')).toBe(false);
    });
  });

  describe('isValidAdjustmentType', () => {
    it('should return true for valid types', () => {
      AdjustmentTypeValues.forEach((type) => {
        expect(isValidAdjustmentType(type)).toBe(true);
      });
    });

    it('should return false for invalid types', () => {
      expect(isValidAdjustmentType('InvalidType')).toBe(false);
    });
  });

  describe('isValidTrackingMode', () => {
    it('should return true for valid modes', () => {
      TrackingModeValues.forEach((mode) => {
        expect(isValidTrackingMode(mode)).toBe(true);
      });
    });

    it('should return false for invalid modes', () => {
      expect(isValidTrackingMode('InvalidMode')).toBe(false);
    });
  });
});
