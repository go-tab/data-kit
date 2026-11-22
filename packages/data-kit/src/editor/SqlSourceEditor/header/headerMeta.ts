import { resolveSqlSourceTableExportConfig, type SqlSourceConfigData, type SqlSourceKind } from '../../../core/sqlSource';

export interface SqlSourceEditorHeaderMeta {
    apiRoute?: string;
    componentKey?: string;
    exportVariableNames: string[];
    kindLabel: string;
    sourceName?: string;
}

const KIND_LABELS: Record<SqlSourceKind, string> = {
    indicator: '指标',
    chart: '图表',
    table: '表格',
    select: '选择器',
};

const LEGACY_VARIABLE_SUFFIXES = [
    '_column_name',
    '_cell_value',
    '_row_data',
    '_row_name',
    '_col_name',
    '_row_index',
] as const;
const DOT_SELECTED_MARKER = '.selected.';

const normalizeText = (value: unknown) => {
    if (typeof value !== 'string') {
        return undefined;
    }
    const normalized = value.trim();
    return normalized || undefined;
};

const extractComponentKeyFromVariableName = (variableName: string) => {
    const markerIndex = variableName.indexOf(DOT_SELECTED_MARKER);
    if (markerIndex > 0) {
        const componentKey = variableName.slice(0, markerIndex).trim();
        return componentKey || undefined;
    }

    if (!variableName.startsWith('selected_')) {
        return undefined;
    }

    const body = variableName.slice('selected_'.length);
    for (const suffix of LEGACY_VARIABLE_SUFFIXES) {
        if (body.endsWith(suffix)) {
            const componentKey = body.slice(0, -suffix.length).trim();
            return componentKey || undefined;
        }
    }

    return undefined;
};

export const buildSqlSourceEditorHeaderMeta = ({
    apiRoute,
    config,
    kind,
    name,
}: {
    apiRoute?: string;
    config?: SqlSourceConfigData;
    kind: SqlSourceKind;
    name?: string;
}): SqlSourceEditorHeaderMeta => {
    const resolvedTableExportConfig = resolveSqlSourceTableExportConfig(config);
    const exportVariableNames = [
        ...(config?.exportFields || [])
            .filter((field) => field?.enabled !== false)
            .map((field) => normalizeText(field?.variableName))
            .filter((field): field is string => Boolean(field)),
        normalizeText(resolvedTableExportConfig.exportCellFieldVariableName),
        normalizeText(resolvedTableExportConfig.exportCellValueVariableName),
        normalizeText(resolvedTableExportConfig.exportCellRowVariableName),
        normalizeText(resolvedTableExportConfig.exportCellColVariableName),
        normalizeText(resolvedTableExportConfig.exportCellRowDataVariableName),
    ].filter((field, index, list): field is string => Boolean(field) && list.indexOf(field) === index);

    const componentKey = exportVariableNames.map(extractComponentKeyFromVariableName).find(Boolean);

    return {
        kindLabel: KIND_LABELS[kind] || kind,
        componentKey,
        sourceName: normalizeText(name),
        apiRoute: normalizeText(apiRoute),
        exportVariableNames,
    };
};
