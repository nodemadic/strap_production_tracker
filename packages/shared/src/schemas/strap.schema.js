"use strict";
/**
 * Strap Validation Schemas
 * Story 4.2: Strap Creation and Initialization
 *
 * Shared between frontend form validation and backend request validation
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.UnscrapStrapSchema = exports.BulkScrapSchema = exports.ScrapStrapSchema = exports.QuarantineStrapSchema = exports.CompleteStrapSchema = exports.UndoStepSchema = exports.SkipStepSchema = exports.UnblockStrapSchema = exports.BlockStrapSchema = exports.StepCompletionSchema = exports.BulkPCBAssignmentSchema = exports.PCBAssignmentSchema = exports.StrapCreateBatchSchema = exports.StrapCreateSchema = void 0;
const zod_1 = require("zod");
const strap_1 = require("../types/strap");
// Strap Creation Schema (AC: 1, 2, 3, 5, 6, 7)
exports.StrapCreateSchema = zod_1.z.object({
    workflowId: zod_1.z.string().uuid({ message: 'Valid workflow ID is required' }),
    priority: zod_1.z.nativeEnum(strap_1.StrapPriority).optional().default(strap_1.StrapPriority.Normal),
    orderId: zod_1.z.string().uuid({ message: 'Valid order ID is required' }).optional(),
    notes: zod_1.z.string().max(1000, { message: 'Notes must not exceed 1000 characters' }).optional(),
    size: zod_1.z.nativeEnum(strap_1.StrapSize).optional(), // Story 4.5.3: Optional size field
});
// Batch Strap Creation Schema (AC: 4, 5)
exports.StrapCreateBatchSchema = zod_1.z.object({
    workflowId: zod_1.z.string().uuid({ message: 'Valid workflow ID is required' }),
    quantity: zod_1.z.coerce.number()
        .int({ message: 'Quantity must be an integer' })
        .min(1, { message: 'Quantity must be at least 1' })
        .max(100, { message: 'Quantity cannot exceed 100' }),
    priority: zod_1.z.nativeEnum(strap_1.StrapPriority).optional().default(strap_1.StrapPriority.Normal),
    orderId: zod_1.z.string().uuid({ message: 'Valid order ID is required' }).optional(),
    notes: zod_1.z.string().max(1000, { message: 'Notes must not exceed 1000 characters' }).optional(),
    size: zod_1.z.nativeEnum(strap_1.StrapSize).optional(), // Story 4.5.3: Optional size field
});
// Story 4.3: PCB Assignment Schemas
exports.PCBAssignmentSchema = zod_1.z.object({
    pcbSerialNumber: zod_1.z.string().regex(/^[0-9]{6}$/, 'Serial must be 6 digits'),
    notes: zod_1.z.string().optional(),
    forceScrap: zod_1.z.boolean().optional(),
    scrapReason: zod_1.z.string().min(1).optional()
}).refine((data) => !data.forceScrap || data.scrapReason, { message: 'Scrap reason required when force scrap is true', path: ['scrapReason'] });
exports.BulkPCBAssignmentSchema = zod_1.z.object({
    assignments: zod_1.z.array(zod_1.z.object({
        strapUid: zod_1.z.string(),
        pcbSerialNumber: zod_1.z.string().regex(/^[0-9]{6}$/)
    })).min(1).max(100)
});
// Story 4.4: Production Step Execution - Frontend Validation Schemas
// Step completion schema (AC: 1, 3)
exports.StepCompletionSchema = zod_1.z.object({
    notes: zod_1.z.string().max(500, 'Notes must not exceed 500 characters').optional(),
    consumptionOverrides: zod_1.z.record(zod_1.z.string(), zod_1.z.number().int().positive('Override quantity must be positive')).optional(),
});
// Block strap schema (AC: 4)
exports.BlockStrapSchema = zod_1.z.object({
    reason: zod_1.z.string().min(1, 'Reason is required').max(500, 'Reason must not exceed 500 characters'),
});
// Unblock strap schema (AC: 4)
exports.UnblockStrapSchema = zod_1.z.object({
    notes: zod_1.z.string().min(1, 'Notes are required').max(500, 'Notes must not exceed 500 characters'),
});
// Skip step schema (AC: 5)
exports.SkipStepSchema = zod_1.z.object({
    reason: zod_1.z.string().min(1, 'Reason is required').max(500, 'Reason must not exceed 500 characters'),
});
// Undo step schema (AC: 6)
exports.UndoStepSchema = zod_1.z.object({
    reason: zod_1.z.string().min(1, 'Reason is required').max(500, 'Reason must not exceed 500 characters'),
});
// Story 4.5: Strap Completion and Inventory Entry - Frontend Validation Schemas
// Complete strap schema (AC: 2)
exports.CompleteStrapSchema = zod_1.z.object({
    qualityCheckConfirmed: zod_1.z.literal(true, {
        errorMap: () => ({ message: 'Quality check must be confirmed to complete strap' }),
    }),
    verifiedBy: zod_1.z.string().uuid('Invalid user ID format'),
    notes: zod_1.z.string().max(1000, 'Completion notes must not exceed 1000 characters').optional(),
});
// Quarantine strap schema (AC: 7)
exports.QuarantineStrapSchema = zod_1.z.object({
    reason: zod_1.z.enum(['Quality Issue', 'Component Defect', 'PCB Failure', 'Other'], {
        errorMap: () => ({ message: 'Please select a quarantine reason' }),
    }),
    issueDescription: zod_1.z.string()
        .min(1, 'Issue description is required')
        .max(1000, 'Issue description must not exceed 1000 characters'),
    quarantinedBy: zod_1.z.string().uuid('Invalid user ID format'),
    salvagedPcb: zod_1.z.boolean().optional(),
});
// Story 4.6: Scrap and Salvage Operations - Frontend Validation Schemas
// Scrap strap schema (AC #1, #2, #4)
exports.ScrapStrapSchema = zod_1.z.object({
    reason: zod_1.z.enum([
        'DefectiveComponent',
        'AssemblyError',
        'QualityFailure',
        'Damaged',
        'IncorrectParts',
        'FiberIssue',
        'PCBFailure',
        'Other',
    ], {
        errorMap: () => ({ message: 'Please select a scrap reason' }),
    }),
    salvagePCB: zod_1.z.boolean(),
    salvageComponents: zod_1.z.array(zod_1.z.string().uuid()).optional(),
    notes: zod_1.z.string().max(500, 'Notes must not exceed 500 characters').optional(),
});
// Bulk scrap schema (AC #6)
exports.BulkScrapSchema = zod_1.z.object({
    strapUids: zod_1.z.array(zod_1.z.string())
        .min(1, 'At least one strap UID is required')
        .max(50, 'Cannot scrap more than 50 straps at once'),
    reason: zod_1.z.enum([
        'DefectiveComponent',
        'AssemblyError',
        'QualityFailure',
        'Damaged',
        'IncorrectParts',
        'FiberIssue',
        'PCBFailure',
        'Other',
    ], {
        errorMap: () => ({ message: 'Please select a scrap reason' }),
    }),
    salvagePCB: zod_1.z.boolean(),
    notes: zod_1.z.string().max(500, 'Notes must not exceed 500 characters').optional(),
});
// Unscrap schema (AC #7)
exports.UnscrapStrapSchema = zod_1.z.object({
    reason: zod_1.z.string()
        .min(1, 'Reason is required')
        .max(500, 'Reason must not exceed 500 characters'),
});
//# sourceMappingURL=strap.schema.js.map