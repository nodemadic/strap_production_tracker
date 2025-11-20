"use strict";
/**
 * Workflow Type Definitions
 * Story 3.1: Workflow Data Model and Engine
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.WorkflowStatus = exports.ProductLine = exports.StepType = void 0;
// Step Types (AC #2)
var StepType;
(function (StepType) {
    StepType["Manual"] = "Manual";
    StepType["ResourceConsumption"] = "ResourceConsumption";
    StepType["QualityGate"] = "QualityGate";
    StepType["PCBAssignment"] = "PCBAssignment";
})(StepType || (exports.StepType = StepType = {}));
// Product Line Enum
var ProductLine;
(function (ProductLine) {
    ProductLine["Respiration"] = "Respiration";
    ProductLine["Blast"] = "Blast";
    ProductLine["Internal"] = "Internal";
})(ProductLine || (exports.ProductLine = ProductLine = {}));
// Story 3.5: Workflow Library Management Types
// Workflow Status (AC #3)
var WorkflowStatus;
(function (WorkflowStatus) {
    WorkflowStatus["Draft"] = "Draft";
    WorkflowStatus["Published"] = "Published";
    WorkflowStatus["Archived"] = "Archived";
})(WorkflowStatus || (exports.WorkflowStatus = WorkflowStatus = {}));
//# sourceMappingURL=workflow.js.map