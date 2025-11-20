"use strict";
/**
 * Shared compatibility types used across frontend and backend
 * Story 2.4: Component Compatibility Matrix
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CompatibilityStatus = void 0;
/**
 * Cell status for matrix UI (AC #5)
 */
var CompatibilityStatus;
(function (CompatibilityStatus) {
    CompatibilityStatus["Compatible"] = "compatible";
    CompatibilityStatus["Incompatible"] = "incompatible";
    CompatibilityStatus["Undefined"] = "undefined";
    CompatibilityStatus["Expired"] = "expired";
    CompatibilityStatus["Future"] = "future";
})(CompatibilityStatus || (exports.CompatibilityStatus = CompatibilityStatus = {}));
//# sourceMappingURL=compatibility.js.map