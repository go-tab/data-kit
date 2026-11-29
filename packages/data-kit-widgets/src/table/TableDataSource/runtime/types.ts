import { SqlSourceColumnConfig } from '@go-table/data-kit';
import type { ColumnsType } from 'antd/es/table';

export const DEFAULT_TABLE_COLUMN_WIDTH = 160;

export type ExtendedSqlSourceColumnConfig = SqlSourceColumnConfig & {
    emptyText?: string;
    prefix?: string;
    suffix?: string;
    headerWrap?: boolean;
};

export const getColumnKey = (column: ColumnsType<any>[number]) => {
    if ('dataIndex' in column && column.dataIndex) return String(column.dataIndex);
    if ('key' in column && column.key) return String(column.key);
    return '';
};

export const getConfigDataIndex = (config: SqlSourceColumnConfig) => config.dataIndex || config.key;
