// SqlSelect is the dropdown counterpart of SqlButtonSelect: it wires SQL-backed
// options, editor entry and board-param syncing around an antd Select shell.
import React, { useMemo, useState } from 'react';
import { SearchOutlined } from '@ant-design/icons';
import { ConfigProvider, type MenuProps, Select, type SelectProps } from 'antd';
import { useTranslation } from 'react-i18next';
import {
    useDataSourceAdapters,
    useDataSourceBoardRuntimeMode,
    useRegisterDataSourceManagedParams,
} from '../../adapters';
import { DatasourceEditorShell } from '../../editor/DatasourceEditorShell';
import { LazySqlSourceEditor } from '../../editor/SqlSourceEditor/LazySqlSourceEditor';
import { useSqlSourceRows } from '../../hooks/useSqlSourceRows';
import { applyExportFields, buildSelectControlOptions, useConfiguredSelectValue } from '../selectControlRuntime';
import {
    buildSourceMenuItems,
    resolveManagedParamKeys,
    resolveManagedParamOwnerKey,
} from '../selectorParts/common';
import { useFilteredOptions } from './useFilteredOptions';
import type { SqlSnippetBinding, SqlSourceMeta } from '../../core/sqlSource';

interface SqlSelectProps extends SelectProps {
    defaultMeta?: SqlSourceMeta;
    defaultSearchQuery?: string;
    defaultSql?: string;
    editorSourceKey?: string;
    optionFilter?: (option: Record<string, any>) => boolean;
    params?: Record<string, any>;
    sqlBinding?: SqlSnippetBinding;
    syncBoardParams?: boolean;
}

export const SqlSelect: React.FC<SqlSelectProps> = ({
    defaultMeta,
    defaultSearchQuery,
    defaultSql,
    editorSourceKey,
    optionFilter,
    params,
    sqlBinding,
    style,
    syncBoardParams = true,
    ...selectProps
}) => {
    const { t, i18n } = useTranslation();
    const adapters = useDataSourceAdapters();
    const { editingEnabled } = useDataSourceBoardRuntimeMode();
    const [editorVisible, setEditorVisible] = useState(false);
    const isZh = i18n.resolvedLanguage?.startsWith('zh') ?? true;
    const { defaultValue, onChange, value, ...restSelectProps } = selectProps;

    const {
        rows,
        loading,
        loadError,
        datasources,
        topicOptions,
        sourceDraft,
        fetchRows,
        handleSaveSource,
        reloadDatasources,
    } = useSqlSourceRows({
        binding: sqlBinding,
        defaultSql,
        kind: 'select',
        params,
        defaultMeta,
    });

    const config = sourceDraft.meta?.config || {};
    const mergedConfig = { ...defaultMeta?.config, ...config };
    const labelField = mergedConfig.titleField || 'label';
    const valueField = mergedConfig.valueField || 'value';
    const rawOptions = useMemo(
        () => buildSelectControlOptions(rows, labelField, valueField),
        [labelField, rows, valueField],
    );
    const options = useMemo(
        () => (optionFilter ? rawOptions.filter((option) => optionFilter(option)) : rawOptions),
        [optionFilter, rawOptions],
    );

    const managedParamKeys = useMemo(() => resolveManagedParamKeys(mergedConfig), [mergedConfig]);
    const managedParamOwnerKey = useMemo(
        () => resolveManagedParamOwnerKey(sqlBinding, sourceDraft),
        [sourceDraft, sqlBinding],
    );
    const resolvedEditorSourceKey = useMemo(
        () => editorSourceKey || sourceDraft.apiRoute || sqlBinding?.apiRoute,
        [editorSourceKey, sourceDraft.apiRoute, sqlBinding?.apiRoute],
    );

    const registeredParamOwnerKey = useRegisterDataSourceManagedParams(
        syncBoardParams ? managedParamOwnerKey : undefined,
        syncBoardParams ? managedParamKeys : [],
    );

    const syncExportFieldsByAdapter = React.useCallback(
        (exportFields: Parameters<typeof applyExportFields>[0], option: Parameters<typeof applyExportFields>[1]) => {
            if (!registeredParamOwnerKey) {
                return;
            }
            applyExportFields(exportFields, option, adapters, { ownerKey: registeredParamOwnerKey });
        },
        [adapters, registeredParamOwnerKey],
    );

    const { handleValueChange, selectedOption, selectedValue, syncExportFields } = useConfiguredSelectValue({
        configDefaultValue: mergedConfig.defaultValue,
        controlledValue: value,
        explicitDefaultValue: defaultValue,
        options,
        syncExportFieldsByAdapter,
    });

    const { filteredOptions, isPending, setSearchText } = useFilteredOptions({
        defaultSearchQuery,
        options,
    });

    React.useEffect(() => {
        if (!syncBoardParams) {
            return;
        }
        syncExportFields(mergedConfig.exportFields);
    }, [mergedConfig.exportFields, syncBoardParams, syncExportFields]);

    React.useEffect(() => {
        if (!syncBoardParams) {
            return;
        }
        applyExportFields(mergedConfig.sharedExportFields, selectedOption, adapters, { scope: 'shared' });
    }, [adapters, mergedConfig.sharedExportFields, selectedOption, syncBoardParams]);

    const openEditor = React.useCallback(() => {
        reloadDatasources();
        setEditorVisible(true);
    }, [reloadDatasources]);

    const handleMenuClick: MenuProps['onClick'] = React.useCallback(
        (event) => {
            if (event.key === 'refresh') {
                fetchRows(true);
                return;
            }

            if (event.key === 'debug') {
                console.log(`[SqlSelect] Debug Info for ${sqlBinding?.name}:`, {
                    filteredOptions,
                    rows,
                    selectedValue,
                });
            }
        },
        [fetchRows, filteredOptions, rows, selectedValue, sqlBinding?.name],
    );

    const menuItems: MenuProps['items'] = useMemo(
        () =>
            buildSourceMenuItems(isZh, t('indicator.refresh_data') || '刷新数据', [
                { type: 'divider' },
                { key: 'debug', label: `调试数据 (已加载 ${rows.length})` },
            ]),
        [isZh, rows.length, t],
    );

    const extraMenuItems = React.useMemo(() => menuItems?.slice(1), [menuItems]);

    const handleSelectChange = (nextValue: any, option: any) => {
        handleValueChange(nextValue);
        onChange?.(nextValue, option);
    };

    const selectTheme = React.useMemo(
        () => ({
            token: {
                borderRadius: 5,
            },
            components: {
                Select: {
                    borderRadius: 5,
                    borderRadiusSM: 5,
                    borderRadiusLG: 5,
                },
            },
        }),
        [],
    );

    const selectBodyNode = (
        <div style={{ display: 'inline-block', minWidth: 0, ...style }}>
            <Select
                showSearch
                {...restSelectProps}
                value={selectedValue as any}
                loading={loading || isPending}
                style={{ width: '100%' }}
                onChange={handleSelectChange}
                options={filteredOptions}
                status={loadError ? 'error' : undefined}
                filterOption={false}
                onSearch={setSearchText}
                notFoundContent={null}
                suffixIcon={<SearchOutlined />}
            />
        </div>
    );

    const selectNode = (
        <ConfigProvider theme={selectTheme}>
            {editingEnabled && !restSelectProps.disabled ? (
                <DatasourceEditorShell
                    enableMacEditorHotkey
                    editingEnabled={editingEnabled}
                    extraMenuItems={extraMenuItems}
                    isZh={isZh}
                    onEdit={openEditor}
                    onMenuClick={handleMenuClick}
                    sourceKey={resolvedEditorSourceKey}
                >
                    {selectBodyNode}
                </DatasourceEditorShell>
            ) : (
                selectBodyNode
            )}
        </ConfigProvider>
    );

    return (
        <>
            {selectNode}

            <LazySqlSourceEditor
                visible={editorVisible}
                onClose={() => setEditorVisible(false)}
                onSave={handleSaveSource}
                datasources={datasources}
                topicOptions={topicOptions}
                initialSourceDraft={sourceDraft}
                params={params}
                sourceKey={resolvedEditorSourceKey}
                editorConfig={{
                    kind: 'select',
                    title: '下拉框数据源配置',
                }}
            />
        </>
    );
};
