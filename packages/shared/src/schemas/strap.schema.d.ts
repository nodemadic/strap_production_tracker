/**
 * Strap Validation Schemas
 * Story 4.2: Strap Creation and Initialization
 *
 * Shared between frontend form validation and backend request validation
 */
import { z } from 'zod';
import { StrapPriority, StrapSize } from '../types/strap';
export declare const StrapCreateSchema: z.ZodObject<{
    workflowId: z.ZodString;
    priority: z.ZodDefault<z.ZodOptional<z.ZodNativeEnum<typeof StrapPriority>>>;
    orderId: z.ZodOptional<z.ZodString>;
    notes: z.ZodOptional<z.ZodString>;
    size: z.ZodOptional<z.ZodNativeEnum<typeof StrapSize>>;
}, "strip", z.ZodTypeAny, {
    priority: StrapPriority;
    workflowId: string;
    notes?: string | undefined;
    orderId?: string | undefined;
    size?: StrapSize | undefined;
}, {
    workflowId: string;
    priority?: StrapPriority | undefined;
    notes?: string | undefined;
    orderId?: string | undefined;
    size?: StrapSize | undefined;
}>;
export declare const StrapCreateBatchSchema: z.ZodObject<{
    workflowId: z.ZodString;
    quantity: z.ZodNumber;
    priority: z.ZodDefault<z.ZodOptional<z.ZodNativeEnum<typeof StrapPriority>>>;
    orderId: z.ZodOptional<z.ZodString>;
    notes: z.ZodOptional<z.ZodString>;
    size: z.ZodOptional<z.ZodNativeEnum<typeof StrapSize>>;
}, "strip", z.ZodTypeAny, {
    priority: StrapPriority;
    quantity: number;
    workflowId: string;
    notes?: string | undefined;
    orderId?: string | undefined;
    size?: StrapSize | undefined;
}, {
    quantity: number;
    workflowId: string;
    priority?: StrapPriority | undefined;
    notes?: string | undefined;
    orderId?: string | undefined;
    size?: StrapSize | undefined;
}>;
export type StrapCreateInput = z.infer<typeof StrapCreateSchema>;
export type StrapCreateBatchInput = z.infer<typeof StrapCreateBatchSchema>;
export declare const PCBAssignmentSchema: z.ZodEffects<z.ZodObject<{
    pcbSerialNumber: z.ZodString;
    notes: z.ZodOptional<z.ZodString>;
    forceScrap: z.ZodOptional<z.ZodBoolean>;
    scrapReason: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    pcbSerialNumber: string;
    notes?: string | undefined;
    scrapReason?: string | undefined;
    forceScrap?: boolean | undefined;
}, {
    pcbSerialNumber: string;
    notes?: string | undefined;
    scrapReason?: string | undefined;
    forceScrap?: boolean | undefined;
}>, {
    pcbSerialNumber: string;
    notes?: string | undefined;
    scrapReason?: string | undefined;
    forceScrap?: boolean | undefined;
}, {
    pcbSerialNumber: string;
    notes?: string | undefined;
    scrapReason?: string | undefined;
    forceScrap?: boolean | undefined;
}>;
export declare const BulkPCBAssignmentSchema: z.ZodObject<{
    assignments: z.ZodArray<z.ZodObject<{
        strapUid: z.ZodString;
        pcbSerialNumber: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        strapUid: string;
        pcbSerialNumber: string;
    }, {
        strapUid: string;
        pcbSerialNumber: string;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    assignments: {
        strapUid: string;
        pcbSerialNumber: string;
    }[];
}, {
    assignments: {
        strapUid: string;
        pcbSerialNumber: string;
    }[];
}>;
export type PCBAssignmentInput = z.infer<typeof PCBAssignmentSchema>;
export type BulkPCBAssignmentInput = z.infer<typeof BulkPCBAssignmentSchema>;
export declare const StepCompletionSchema: z.ZodObject<{
    notes: z.ZodOptional<z.ZodString>;
    consumptionOverrides: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
}, "strip", z.ZodTypeAny, {
    notes?: string | undefined;
    consumptionOverrides?: Record<string, number> | undefined;
}, {
    notes?: string | undefined;
    consumptionOverrides?: Record<string, number> | undefined;
}>;
export declare const BlockStrapSchema: z.ZodObject<{
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    reason: string;
}, {
    reason: string;
}>;
export declare const UnblockStrapSchema: z.ZodObject<{
    notes: z.ZodString;
}, "strip", z.ZodTypeAny, {
    notes: string;
}, {
    notes: string;
}>;
export declare const SkipStepSchema: z.ZodObject<{
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    reason: string;
}, {
    reason: string;
}>;
export declare const UndoStepSchema: z.ZodObject<{
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    reason: string;
}, {
    reason: string;
}>;
export type StepCompletionInput = z.infer<typeof StepCompletionSchema>;
export type BlockStrapInput = z.infer<typeof BlockStrapSchema>;
export type UnblockStrapInput = z.infer<typeof UnblockStrapSchema>;
export type SkipStepInput = z.infer<typeof SkipStepSchema>;
export type UndoStepInput = z.infer<typeof UndoStepSchema>;
export declare const CompleteStrapSchema: z.ZodObject<{
    qualityCheckConfirmed: z.ZodLiteral<true>;
    verifiedBy: z.ZodString;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    qualityCheckConfirmed: true;
    verifiedBy: string;
    notes?: string | undefined;
}, {
    qualityCheckConfirmed: true;
    verifiedBy: string;
    notes?: string | undefined;
}>;
export declare const QuarantineStrapSchema: z.ZodObject<{
    reason: z.ZodEnum<["Quality Issue", "Component Defect", "PCB Failure", "Other"]>;
    issueDescription: z.ZodString;
    quarantinedBy: z.ZodString;
    salvagedPcb: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    reason: "Other" | "Quality Issue" | "Component Defect" | "PCB Failure";
    issueDescription: string;
    quarantinedBy: string;
    salvagedPcb?: boolean | undefined;
}, {
    reason: "Other" | "Quality Issue" | "Component Defect" | "PCB Failure";
    issueDescription: string;
    quarantinedBy: string;
    salvagedPcb?: boolean | undefined;
}>;
export type CompleteStrapInput = z.infer<typeof CompleteStrapSchema>;
export type QuarantineStrapInput = z.infer<typeof QuarantineStrapSchema>;
export declare const ScrapStrapSchema: z.ZodObject<{
    reason: z.ZodEnum<["DefectiveComponent", "AssemblyError", "QualityFailure", "Damaged", "IncorrectParts", "FiberIssue", "PCBFailure", "Other"]>;
    salvagePCB: z.ZodBoolean;
    salvageComponents: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    reason: "Other" | "DefectiveComponent" | "AssemblyError" | "QualityFailure" | "Damaged" | "IncorrectParts" | "FiberIssue" | "PCBFailure";
    salvagePCB: boolean;
    notes?: string | undefined;
    salvageComponents?: string[] | undefined;
}, {
    reason: "Other" | "DefectiveComponent" | "AssemblyError" | "QualityFailure" | "Damaged" | "IncorrectParts" | "FiberIssue" | "PCBFailure";
    salvagePCB: boolean;
    notes?: string | undefined;
    salvageComponents?: string[] | undefined;
}>;
export declare const BulkScrapSchema: z.ZodObject<{
    strapUids: z.ZodArray<z.ZodString, "many">;
    reason: z.ZodEnum<["DefectiveComponent", "AssemblyError", "QualityFailure", "Damaged", "IncorrectParts", "FiberIssue", "PCBFailure", "Other"]>;
    salvagePCB: z.ZodBoolean;
    notes: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    reason: "Other" | "DefectiveComponent" | "AssemblyError" | "QualityFailure" | "Damaged" | "IncorrectParts" | "FiberIssue" | "PCBFailure";
    salvagePCB: boolean;
    strapUids: string[];
    notes?: string | undefined;
}, {
    reason: "Other" | "DefectiveComponent" | "AssemblyError" | "QualityFailure" | "Damaged" | "IncorrectParts" | "FiberIssue" | "PCBFailure";
    salvagePCB: boolean;
    strapUids: string[];
    notes?: string | undefined;
}>;
export declare const UnscrapStrapSchema: z.ZodObject<{
    reason: z.ZodString;
}, "strip", z.ZodTypeAny, {
    reason: string;
}, {
    reason: string;
}>;
export type ScrapStrapInput = z.infer<typeof ScrapStrapSchema>;
export type BulkScrapInput = z.infer<typeof BulkScrapSchema>;
export type UnscrapStrapInput = z.infer<typeof UnscrapStrapSchema>;
//# sourceMappingURL=strap.schema.d.ts.map