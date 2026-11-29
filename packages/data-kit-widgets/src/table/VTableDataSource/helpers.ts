import {
    normalizeApiRoute,
    resolveSqlSourceTableExportConfig,
    type SqlSourceConfigData,
    type SqlSourceDraft,
} from '@go-table/data-kit';

export const resolveVTableExportFields = (config?: SqlSourceConfigData) => {
    const resolvedExportConfig = resolveSqlSourceTableExportConfig(config);
    const columnExportFields = (config?.columns || [])
        .filter((column: Record<string, any> | undefined) => column?.exportField === true)
        .map((column: Record<string, any>) => ({
            field: String(column.dataIndex || column.key || '').trim(),
            variableName: String(column.dataIndex || column.key || '').trim(),
            enabled: true,
        }))
        .filter(
            (fieldConfig: { field?: string; variableName?: string }) => fieldConfig.field && fieldConfig.variableName,
        );

    const fields = [...columnExportFields, ...(config?.exportFields || [])];
    if (resolvedExportConfig.exportCellFieldVariableName) {
        fields.push({
            field: '__vtable_field',
            variableName: resolvedExportConfig.exportCellFieldVariableName,
            enabled: true,
        });
    }
    if (resolvedExportConfig.exportCellValueVariableName) {
        fields.push({
            field: '__vtable_value',
            variableName: resolvedExportConfig.exportCellValueVariableName,
            enabled: true,
        });
    }
    if (resolvedExportConfig.exportCellRowVariableName) {
        fields.push({
            field: '__vtable_row',
            variableName: resolvedExportConfig.exportCellRowVariableName,
            enabled: true,
        });
    }
    if (resolvedExportConfig.exportCellColVariableName) {
        fields.push({
            field: '__vtable_col',
            variableName: resolvedExportConfig.exportCellColVariableName,
            enabled: true,
        });
    }
    if (resolvedExportConfig.exportCellRowDataVariableName) {
        fields.push({
            field: '__vtable_row_data',
            variableName: resolvedExportConfig.exportCellRowDataVariableName,
            enabled: true,
        });
    }

    return fields.filter(Boolean);
};

export const resolveVTableSharedExportFields = (config?: SqlSourceConfigData) => {
    const columnSharedExportFields = (config?.columns || [])
        .filter((column: Record<string, any> | undefined) => column?.sharedExportField === true)
        .map((column: Record<string, any>) => ({
            field: String(column.dataIndex || column.key || '').trim(),
            variableName: String(column.dataIndex || column.key || '').trim(),
            enabled: true,
        }))
        .filter(
            (fieldConfig: { field?: string; variableName?: string }) => fieldConfig.field && fieldConfig.variableName,
        );

    return [...columnSharedExportFields, ...(config?.sharedExportFields || [])].filter(Boolean);
};

export const resolveVTableManagedParamKeys = (config?: SqlSourceConfigData) =>
    resolveVTableExportFields(config)
        .map((fieldConfig) => String(fieldConfig?.variableName || '').trim())
        .filter(Boolean);

export const resolveDraftManagedParamKeys = (draft: SqlSourceDraft) =>
    resolveVTableManagedParamKeys(draft.meta?.config);

export const resolveManagedParamOwnerKey = (apiRoute?: string, draft?: SqlSourceDraft) =>
    normalizeApiRoute(apiRoute || draft?.apiRoute || draft?.name);
