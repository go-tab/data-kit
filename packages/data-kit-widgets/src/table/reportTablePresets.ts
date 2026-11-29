import type { SqlSourceMeta } from '@go-table/data-kit';

export const qualityReportTableDefaultMeta: SqlSourceMeta = {
    config: {
        tableWidth: '100%',
        tableAlign: 'center',
        tableHeaderBgColor: '#f5f7fb',
        tableHeaderFontColor: '#111827',
        tableHeaderFontSize: 14,
        tableHeaderFontWeight: 700,
        tableBodyBgColor: '#ffffff',
        tableFontColor: '#1f2937',
        tableFontSize: 14,
        tableHoverBgColor: '#f0f7ff',
        tableDefaultRowHeight: 39,
        tableDefaultHeaderRowHeight: 40,
        antdTable: {
            tableLayout: 'fixed',
            tableSize: 'small',
        },
    },
};
