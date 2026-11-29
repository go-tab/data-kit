import type { ColumnsType } from 'antd/es/table';
import type { TableProps } from 'antd/es/table';
import type { SqlSnippetBinding, SqlSourceMeta } from '@go-table/data-kit';

export interface TableDataSourceProps<Row extends Record<string, unknown>> {
    binding: SqlSnippetBinding;
    columns: ColumnsType<Row>;
    defaultMeta?: SqlSourceMeta;
    defaultSql?: string;
    /** rows 变化时透传给板级（KPI 聚合 / 联动参数用），对齐 VTable 壳既有能力 */
    onRowsChange?: (rows: Row[]) => void;
    /** 行点击回调（选中同步/参数导出之后触发），对齐 VTable 壳 onRecordClick 语义 */
    onRowClick?: (record: Row, rowIndex?: number) => void;
    pagination?: TableProps<Row>['pagination'];
    params: Record<string, any>;
    scroll: { x?: number | string; y?: number | string };
    /** 板级外部选中态：命中行输出 qm-row-selected 类（mergeCell 合并组整组扩展），着色由板内 CSS 负责 */
    selectedRowMatch?: (record: Row) => boolean;
}
