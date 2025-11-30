/**
 * Shared types exported from the shared package
 */

export * from './auth';
export * from './user';
export * from './component';
export * from './pcb';
export * from './inventory';
export * from './compatibility';
export * from './workflow';
export * from './strap';
export * from './kanban';
export * from './production';
export * from './standing-inventory';
export * from './order';
export * from './search';

// Product Line types - explicitly export to avoid conflicts with workflow.ts legacy types
// Note: ProductLine enum from workflow.ts is for legacy workflow references
// ProductLineEntity from productLine.ts is the new database-backed entity
export {
  type SizeOption as ProductLineSizeOption,
  type ProductLine as ProductLineEntity,
  type ProductLineWithWorkflows,
  type CreateProductLineRequest,
  type UpdateProductLineRequest,
  type ProductLineResponse,
  type ProductLineListQuery,
  type ProductLineListResponse,
  type ProductLineWorkflow,
  type ProductLineDetailResponse,
  type ProductLineDeleteCheck,
} from './productLine';
