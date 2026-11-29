import { TableSqlEditor } from './SqlEditor';
import { TableContent } from './TableContent';
import { buildTableColumnMeta } from './runtime';
import type { TableDataSourceProps } from './types';
import {
    buildDefaultSqlSourceMeta,
    DatasourceEditorShell,
    runSqlSourceEvent,
    useDataSourceAdapters,
    useDataSourceBoardRuntimeMode,
    useSqlSourceRows,
} from '@go-table/data-kit';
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
}: TableDataSourceProps<Row>) {
    const { t, i18n } = useTranslation();
    const adapters = useDataSourceAdapters();
    const { editingEnabled } = useDataSourceBoardRuntimeMode();
    const [modalVisible, setModalVisible] = React.useState(false);
    const isZh = i18n.resolvedLanguage?.startsWith('zh') ?? true;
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
        rows,
        loading,
        loadError,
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
    });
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
            fetchRows(true);
        }
    };
    const extraMenuItems: MenuProps['items'] = [{ key: 'refresh', label: t('indicator.refresh_data') }];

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
                sourceDraft={sourceDraft}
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
                    onSave={handleSaveSource}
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
