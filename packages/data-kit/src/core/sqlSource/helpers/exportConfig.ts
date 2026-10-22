import type { SqlSourceConfigData } from '../types';

type ExportNameKey =
    | 'cellFieldVariableName'
    | 'cellValueVariableName'
    | 'cellRowVariableName'
    | 'cellColVariableName'
    | 'cellRowDataVariableName';

type ExportToggleKey = 'enableCellField' | 'enableCellValue' | 'enableCellRow' | 'enableCellCol' | 'enableCellRowData';

export interface ResolvedSqlSourceTableExportConfig {
    exportCellColVariableName?: string;
    exportCellFieldVariableName?: string;
    exportCellRowDataVariableName?: string;
    exportCellRowVariableName?: string;
    exportCellValueVariableName?: string;
}

const normalizeText = (value: unknown) => {
    if (typeof value !== 'string') {
        return undefined;
    }
    const normalized = value.trim();
    return normalized || undefined;
};

const resolveExportVariableName = ({
    config,
    defaultEnabled,
    explicitNameKey,
    legacyNameKey,
    suffix,
    toggleKey,
}: {
    config?: SqlSourceConfigData;
    defaultEnabled: boolean;
    explicitNameKey: ExportNameKey;
    legacyNameKey:
        | 'exportCellFieldVariableName'
        | 'exportCellValueVariableName'
        | 'exportCellRowVariableName'
        | 'exportCellColVariableName'
        | 'exportCellRowDataVariableName';
    suffix: string;
    toggleKey: ExportToggleKey;
}) => {
    const legacyName = normalizeText(config?.[legacyNameKey]);
    if (legacyName) {
        return legacyName;
    }

    const explicitName = normalizeText(config?.exportConfig?.[explicitNameKey]);
    if (explicitName) {
        return explicitName;
    }

    const instanceKey = normalizeText(config?.instanceKey);
    if (!instanceKey) {
        return undefined;
    }

    const enabled = config?.exportConfig?.[toggleKey];
    if (enabled === false) {
        return undefined;
    }
    if (enabled === true || defaultEnabled) {
        return `${instanceKey}${suffix}`;
    }
    return undefined;
};

export const resolveSqlSourceTableExportConfig = (
    config?: SqlSourceConfigData,
): ResolvedSqlSourceTableExportConfig => ({
    exportCellFieldVariableName: resolveExportVariableName({
        config,
        defaultEnabled: true,
        explicitNameKey: 'cellFieldVariableName',
        legacyNameKey: 'exportCellFieldVariableName',
        suffix: '.selected.column_name',
        toggleKey: 'enableCellField',
    }),
    exportCellValueVariableName: resolveExportVariableName({
        config,
        defaultEnabled: true,
        explicitNameKey: 'cellValueVariableName',
        legacyNameKey: 'exportCellValueVariableName',
        suffix: '.selected.cell_value',
        toggleKey: 'enableCellValue',
    }),
    exportCellRowVariableName: resolveExportVariableName({
        config,
        defaultEnabled: false,
        explicitNameKey: 'cellRowVariableName',
        legacyNameKey: 'exportCellRowVariableName',
        suffix: '.selected.row_index',
        toggleKey: 'enableCellRow',
    }),
    exportCellColVariableName: resolveExportVariableName({
        config,
        defaultEnabled: false,
        explicitNameKey: 'cellColVariableName',
        legacyNameKey: 'exportCellColVariableName',
        suffix: '.selected.col_name',
        toggleKey: 'enableCellCol',
    }),
    exportCellRowDataVariableName: resolveExportVariableName({
        config,
        defaultEnabled: true,
        explicitNameKey: 'cellRowDataVariableName',
        legacyNameKey: 'exportCellRowDataVariableName',
        suffix: '.selected.row_data',
        toggleKey: 'enableCellRowData',
    }),
});
