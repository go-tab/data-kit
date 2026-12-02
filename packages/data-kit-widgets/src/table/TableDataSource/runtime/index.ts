// 对外契约保持不变：以下符号已拆到同目录子模块，此处统一转发。
export { applyTableColumnConfig, buildTableColumnMeta, isForeignColumnConfig } from './columnConfig';
export { buildColumnDisplayValue } from './displayValue';
export { buildMergeCellRowSpanMaps, composeOnCellWithRowSpan, resolveMergeSelectedCellRecords } from './mergeCell';
export { resolveAntdTableRowStyle, triggerTableRowEvent } from './rowStyle';

