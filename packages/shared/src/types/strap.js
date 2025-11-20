"use strict";
/**
 * Strap Type Definitions
 * Story 3.1: Workflow Data Model and Engine
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScrapReason = exports.StrapSize = exports.StrapPriority = exports.StrapStatus = void 0;
// Strap Status Enum (AC #4)
var StrapStatus;
(function (StrapStatus) {
    StrapStatus["Queued"] = "Queued";
    StrapStatus["InProgress"] = "InProgress";
    StrapStatus["Blocked"] = "Blocked";
    StrapStatus["Testing"] = "Testing";
    StrapStatus["Complete"] = "Complete";
    StrapStatus["Scrapped"] = "Scrapped";
})(StrapStatus || (exports.StrapStatus = StrapStatus = {}));
// Strap Priority Enum
var StrapPriority;
(function (StrapPriority) {
    StrapPriority["Low"] = "Low";
    StrapPriority["Normal"] = "Normal";
    StrapPriority["High"] = "High";
    StrapPriority["Urgent"] = "Urgent";
})(StrapPriority || (exports.StrapPriority = StrapPriority = {}));
// Story 4.5.3: Strap Size Enum
var StrapSize;
(function (StrapSize) {
    StrapSize["S"] = "S";
    StrapSize["M"] = "M";
    StrapSize["L"] = "L";
    StrapSize["NA"] = "N/A";
})(StrapSize || (exports.StrapSize = StrapSize = {}));
// Story 4.6: Scrap and Salvage Operations
// Scrap Reason Enum
var ScrapReason;
(function (ScrapReason) {
    ScrapReason["DefectiveComponent"] = "DefectiveComponent";
    ScrapReason["AssemblyError"] = "AssemblyError";
    ScrapReason["QualityFailure"] = "QualityFailure";
    ScrapReason["Damaged"] = "Damaged";
    ScrapReason["IncorrectParts"] = "IncorrectParts";
    ScrapReason["FiberIssue"] = "FiberIssue";
    ScrapReason["PCBFailure"] = "PCBFailure";
    ScrapReason["Other"] = "Other";
})(ScrapReason || (exports.ScrapReason = ScrapReason = {}));
//# sourceMappingURL=strap.js.map