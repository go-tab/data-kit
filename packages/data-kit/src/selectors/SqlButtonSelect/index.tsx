// SqlButtonSelect coordinates SQL-backed options, editor access and managed
// board-param syncing while delegating the visual button strip outward.
import React from 'react';
import { type MenuProps } from 'antd';
import { useTranslation } from 'react-i18next';
import {
    useDataSourceAdapters,
    useDataSourceBoardRuntimeMode,
    useRegisterDataSourceManagedParams,
} from '../../adapters';
import { DatasourceEditorShell } from '../../editor/DatasourceEditorShell';
import { LazySqlSourceEditor } from '../../editor/SqlSourceEditor/LazySqlSourceEditor';
import { useSqlSourceRows } from '../../hooks/useSqlSourceRows';
import { SqlButtonSelectButtonGroup } from './ButtonGroup';
import { resolveSqlButtonGroupLayout } from './layout';
import {
    applyExportFields,
    buildSelectControlOptions,
    useConfiguredSelectValue,
    type SelectControlOption,
} from '../selectControlRuntime';
import {
    buildSourceMenuItems,
    resolveManagedParamKeys,
    resolveManagedParamOwnerKey,
} from '../selectorParts/common';
import type { SqlButtonSelectProps } from './types';

export const SqlButtonSelect: React.FC<SqlButtonSelectProps> = ({
    autoSelectFirst = true,
    buttonMinWidth = 104,
    defaultMeta,
    defaultSql,
    defaultValue,
    disabled = false,
    editorSourceKey,
    fullWidth = false,
    layout,
    onChange,
    optionFilter,
    params,
    sqlBinding,
    style,
    syncBoardParams = true,
    tone = 'soft-minimal',
    value,
}) => {
    const resolvedLayout: NonNullable<SqlButtonSelectProps['layout']> = layout === 'pill' ? 'pill' : 'segmented';
    const { t, i18n } = useTranslation();
    const adapters = useDataSourceAdapters();
    const { editingEnabled } = useDataSourceBoardRuntimeMode();
    const [editorVisible, setEditorVisible] = React.useState(false);
    const isZh = i18n.resolvedLanguage?.startsWith('zh') ?? true;
    const { rows, loading, loadError, datasources, topicOptions, sourceDraft, fetchRows, handleSaveSource, reloadDatasources } =
        useSqlSourceRows({
            binding: sqlBinding,
            defaultSql,
            kind: 'select',
            params,
            defaultMeta,
        });

    const config = sourceDraft.meta?.config || {};
    const labelField = config.titleField || 'label';
    const valueField = config.valueField || 'value';
    const rawOptions = React.useMemo(
        () => buildSelectControlOptions(rows, labelField, valueField),
        [labelField, rows, valueField],
    );
    const options = React.useMemo(
        () => (optionFilter ? rawOptions.filter((option) => optionFilter(option)) : rawOptions),
        [optionFilter, rawOptions],
    );
    const managedParamKeys = React.useMemo(() => resolveManagedParamKeys(config), [config]);
    const managedParamOwnerKey = React.useMemo(
        () => resolveManagedParamOwnerKey(sqlBinding, sourceDraft),
        [sourceDraft, sqlBinding],
    );
    const resolvedEditorSourceKey = React.useMemo(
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
        autoSelectFirst,
        configDefaultValue: config.defaultValue,
        controlledValue: value,
        explicitDefaultValue: defaultValue,
        options,
        syncExportFieldsByAdapter,
    });
    const emittedOptionValueRef = React.useRef<string>('');

    React.useEffect(() => {
        if (!syncBoardParams) {
            return;
        }
        syncExportFields(config.exportFields);
    }, [config.exportFields, syncBoardParams, syncExportFields]);

    React.useEffect(() => {
        if (!syncBoardParams) {
            return;
        }
        applyExportFields(config.sharedExportFields, selectedOption, adapters, { scope: 'shared' });
    }, [adapters, config.sharedExportFields, selectedOption, syncBoardParams]);

    React.useEffect(() => {
        if (value !== undefined || !selectedOption || !onChange) {
            return;
        }
        const nextValue = String(selectedOption.value);
        if (emittedOptionValueRef.current === nextValue) {
            return;
        }
        emittedOptionValueRef.current = nextValue;
        onChange(nextValue, selectedOption);
    }, [onChange, selectedOption, value]);

    const handleOptionChange = React.useCallback(
        (option: SelectControlOption) => {
            if (disabled) {
                return;
            }
            emittedOptionValueRef.current = String(option.value);
            handleValueChange(option.value);
            onChange?.(String(option.value), option);
        },
        [disabled, handleValueChange, onChange],
    );
    const openEditor = React.useCallback(() => {
        reloadDatasources();
        setEditorVisible(true);
    }, [reloadDatasources]);
    const handleMenuClick: MenuProps['onClick'] = React.useCallback(
        (event) => {
            if (event.key === 'refresh') {
                fetchRows(true);
            }
        },
        [fetchRows],
    );
    const menuItems: MenuProps['items'] = React.useMemo(
        () => buildSourceMenuItems(isZh, t('indicator.refresh_data') || '刷新数据'),
        [isZh, t],
    );
    const extraMenuItems = React.useMemo(() => menuItems?.slice(1), [menuItems]);

    const { buttonGroupWidth, estimatedButtonWidth } = React.useMemo(
        () =>
            resolveSqlButtonGroupLayout({
                buttonMinWidth,
                fullWidth,
                layout: resolvedLayout,
                options,
            }),
        [buttonMinWidth, fullWidth, options, resolvedLayout],
    );
    const selectedIndex = Math.max(0, options.findIndex((option) => option.value === selectedValue));
    const buttonGroupContent = (
        <SqlButtonSelectButtonGroup
            buttonMinWidth={buttonMinWidth}
            disabled={disabled}
            estimatedButtonWidth={estimatedButtonWidth}
            isZh={isZh}
            layout={resolvedLayout}
            loadError={loadError}
            loading={loading}
            onOptionChange={handleOptionChange}
            options={options}
            selectedIndex={selectedIndex}
            selectedValue={selectedValue}
            style={style}
            tone={tone}
            usingDefaultSql={Boolean(sourceDraft.usingDefaultSql)}
            width={buttonGroupWidth}
        />
    );
    const dropdownTriggerNode = <div style={{ display: 'inline-flex', maxWidth: '100%' }}>{buttonGroupContent}</div>;

    return (
        <>
            {editingEnabled && !disabled ? (
                <DatasourceEditorShell
                    enableMacEditorHotkey
                    editingEnabled={editingEnabled}
                    extraMenuItems={extraMenuItems}
                    isZh={isZh}
                    onEdit={openEditor}
                    onMenuClick={handleMenuClick}
                    sourceKey={resolvedEditorSourceKey}
                >
                    {dropdownTriggerNode}
                </DatasourceEditorShell>
            ) : (
                buttonGroupContent
            )}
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
                    title: isZh ? '选择按钮数据源配置' : 'Button Select Data Source',
                }}
            />
        </>
    );
};
