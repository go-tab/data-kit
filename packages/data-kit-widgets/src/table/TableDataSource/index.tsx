import { TableSqlEditor } from './SqlEditor';
import { TableContent } from './TableContent';
import { buildTableColumnMeta, isForeignColumnConfig } from './runtime';
import type { TableDataSourceProps } from './types';
import {
    buildDefaultSqlSourceMeta,
    DatasourceEditorShell,
    runSqlSourceEvent,
    useDataSourceAdapters,
    useDataSourceBoardRuntimeMode,
    useSqlSourceRows,
    type SqlSourceDraft,
} from '@go-tab/data-kit';
import { type MenuProps } from 'antd';
import React from 'react';
import { useTranslation } from 'react-i18next';

export function TableDataSource<Row extends Record<string, unknown>>({
    binding,
    columns,
    defaultMeta,
    defaultSql,
    onRowClick,
    onRowsChange,
    pagination,
    params,
    scroll,
    selectedRowMatch,
    rows: externalRows,
    loading: externalLoading,
    onRefresh,
}: TableDataSourceProps<Row>) {
    const { t, i18n } = useTranslation();
    const adapters = useDataSourceAdapters();
    const { editingEnabled } = useDataSourceBoardRuntimeMode();
    const [modalVisible, setModalVisible] = React.useState(false);
    const isZh = i18n.resolvedLanguage?.startsWith('zh') ?? true;
    // 外部行集模式：板内取数/加工行集，组件只消费配置与编辑壳，不执行查询
    const externalMode = externalRows !== undefined;
    const builtInMeta = React.useMemo(() => buildDefaultSqlSourceMeta('table', buildTableColumnMeta(columns)), [columns]);
    const resolvedDefaultMeta = React.useMemo(
        () => ({
            ...builtInMeta,
            ...(defaultMeta || {}),
            config: {
                ...(builtInMeta.config || {}),
                ...((defaultMeta as any)?.config || {}),
            },
        }),
        [builtInMeta, defaultMeta],
    );
    const {
        rows: hookRows,
        loading: hookLoading,
        loadError: hookLoadError,
        datasourceId,
        datasources,
        topicOptions,
        sourceDraft,
        fetchRows,
        handleSaveSource,
        reloadDatasources,
    } = useSqlSourceRows<Row>({
        binding,
        defaultSql,
        defaultMeta: resolvedDefaultMeta,
        kind: 'table',
        params,
        fetchEnabled: !externalMode,
    });
    const rows = externalMode ? externalRows : hookRows;
    const loading = externalMode ? (externalLoading ?? false) : hookLoading;
    // 外部行集模式的错误呈现归板级（与改造前行为一致），组件不叠加 hook 侧错误
    const loadError = externalMode ? null : hookLoadError;
    // 坏配置守卫仅外部行集模式启用：配置列不属于本表时回退预设列；
    // 编辑器仍展示真实持久化配置，便于管理员修正
    const contentSourceDraft = React.useMemo(() => {
        if (!externalMode || !isForeignColumnConfig(columns, sourceDraft.meta?.config?.columns, rows[0])) {
            return sourceDraft;
        }
        return {
            ...sourceDraft,
            meta: {
                ...sourceDraft.meta,
                config: { ...sourceDraft.meta?.config, columns: undefined },
            },
        };
    }, [columns, externalMode, rows, sourceDraft]);
    const tableConfig = sourceDraft.meta?.config || {};
    const tableWrapperStyle = React.useMemo<React.CSSProperties>(
        () => ({
            width: tableConfig.tableWidth ?? '100%',
            maxWidth: tableConfig.maxWidth,
            minWidth: tableConfig.minWidth,
            marginLeft: tableConfig.tableAlign === 'right' ? 'auto' : tableConfig.tableAlign === 'center' ? 'auto' : 0,
            marginRight: tableConfig.tableAlign === 'left' ? 'auto' : tableConfig.tableAlign === 'center' ? 'auto' : 0,
        }),
        [tableConfig.maxWidth, tableConfig.minWidth, tableConfig.tableAlign, tableConfig.tableWidth],
    );

    React.useEffect(() => {
        onRowsChange?.(rows);
    }, [onRowsChange, rows]);

    React.useEffect(() => {
        if (rows.length > 0) {
            void runSqlSourceEvent(
                sourceDraft.meta?.event,
                {
                    kind: 'table',
                    phase: 'dataLoaded',
                    payload: { rows },
                    params,
                },
                adapters,
            );
        }
    }, [adapters, params, rows, sourceDraft.meta?.event]);

    React.useEffect(() => {
        if (loadError) {
            void runSqlSourceEvent(
                sourceDraft.meta?.event,
                {
                    kind: 'table',
                    phase: 'loadError',
                    error: loadError,
                    params,
                },
                adapters,
            );
        }
    }, [adapters, loadError, params, sourceDraft.meta?.event]);

    const openEditor = React.useCallback(() => {
        reloadDatasources();
        setModalVisible(true);
    }, [reloadDatasources]);

    const handleMenuClick: MenuProps['onClick'] = (event) => {
        if (event.key === 'refresh') {
            if (externalMode) {
                onRefresh?.();
            } else {
                fetchRows(true);
            }
        }
    };
    const extraMenuItems: MenuProps['items'] = [{ key: 'refresh', label: t('indicator.refresh_data') }];

    // 外部行集模式：保存成功后由板级重取数（组件内查询已禁用，invalidate 不会出数）
    const handleSave = React.useCallback(
        async (newDraft: SqlSourceDraft) => {
            const success = await handleSaveSource(newDraft);
            if (success && externalMode) {
                onRefresh?.();
            }
            return success;
        },
        [externalMode, handleSaveSource, onRefresh],
    );

    const tableNode = (
        <div style={tableWrapperStyle}>
            <TableContent
                columns={columns}
                datasourceId={datasourceId}
                hasConfiguredSource={(!editingEnabled && Boolean(binding)) || datasourceId !== undefined}
                loading={loading}
                loadError={loadError}
                onRowClick={onRowClick}
                pagination={pagination}
                params={params}
                rows={rows}
                scroll={scroll}
                selectedRowMatch={selectedRowMatch}
                sourceDraft={contentSourceDraft}
                tableKey={binding.apiRoute}
                adapters={adapters}
            />
        </div>
    );

    return (
        <>
            <DatasourceEditorShell
                enableMacEditorHotkey={true}
                editingEnabled={editingEnabled}
                isZh={isZh}
                onEdit={openEditor}
                extraMenuItems={extraMenuItems}
                onMenuClick={handleMenuClick}
                sourceKey={sourceDraft.apiRoute || binding.apiRoute}
            >
                {tableNode}
            </DatasourceEditorShell>

            {editingEnabled ? (
                <TableSqlEditor
                    visible={modalVisible}
                    onClose={() => setModalVisible(false)}
                    onSave={handleSave}
                    datasources={datasources}
                    topicOptions={topicOptions}
                    initialSourceDraft={sourceDraft}
                    params={params}
                    columns={columns}
                />
            ) : null}
        </>
    );
}
