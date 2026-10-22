import type { ColumnsType } from 'antd/es/table';
import type { TableProps } from 'antd/es/table';
import type { SqlSnippetBinding, SqlSourceMeta } from '@gobi/data-kit';

export interface TableDataSourceProps<Row extends Record<string, unknown>> {
    binding: SqlSnippetBinding;
    columns: ColumnsType<Row>;
    defaultMeta?: SqlSourceMeta;
    defaultSql?: string;
    pagination?: TableProps<Row>['pagination'];
    params: Record<string, any>;
    scroll: { x?: number | string; y?: number | string };
}
