import type { SqlSourceConfigData } from '@go-table/data-kit';

const buildColumnExportFields = (
    columns: Array<Record<string, any>> | undefined,
    flag: 'exportField' | 'sharedExportField',
) =>
    (columns || [])
        .filter((column) => column?.[flag] === true)
        .map((column) => {
            const field = String(column.dataIndex || column.key || '').trim();
            return field
                ? {
                      field,
                      variableName: field,
                      enabled: true,
                  }
                : null;
        })
        .filter(Boolean) as Array<{ enabled: true; field: string; variableName: string }>;

export const resolveTableRowExportFields = (config?: SqlSourceConfigData) => [
    ...buildColumnExportFields(config?.columns as Array<Record<string, any>> | undefined, 'exportField'),
    ...((config?.exportFields || []) as Array<Record<string, any>>),
].filter(Boolean);

export const resolveTableRowSharedExportFields = (config?: SqlSourceConfigData) => [
    ...buildColumnExportFields(config?.columns as Array<Record<string, any>> | undefined, 'sharedExportField'),
    ...((config?.sharedExportFields || []) as Array<Record<string, any>>),
].filter(Boolean);

export const buildTableRowExportPayload = (record: Record<string, unknown>, rowIndex?: number) => ({
    ...record,
    __table_row: rowIndex,
    __table_row_data: JSON.stringify(record ?? {}),
});
