import {
    resolveDraftManagedParamKeys,
    resolveManagedParamOwnerKey,
    resolveVTableExportFields,
    resolveVTableManagedParamKeys,
    resolveVTableSharedExportFields,
} from './helpers';
import type { VTableDataSourceProps } from './types';
import {
    resolvePaginationConfigObject,
    resolveTableContainerStyle,
    resolveVTablePagination,
    serializeChangeValue,
} from './vTableDataSourceParts/config';
import { VTableDataSourceSurface } from './vTableDataSourceParts/VTableDataSourceSurface';
import { useVTableLayout } from './vTableDataSourceParts/useVTableLayout';
import { useVTableInstance } from './vTableDataSourceParts/useVTableInstance';
import { resolveVTableTooltipAnchor, type VTableTextTooltipState } from './vTableDataSourceParts/tooltip';
import { resolveTableEmptyText } from '../emptyState';
import {
    buildDefaultSqlSourceMeta,
    DatasourceEditorShell,
    LazySqlSourceEditor,
    mergeSqlSourceMeta,
    useDataSourceAdapters,
    useDataSourceBoardRuntimeMode,
    useRegisterDataSourceManagedParams,
    useSqlSourceRows,
} from '@go-table/data-kit';
import type { MenuProps } from 'antd';
import React from 'react';
import { useTranslation } from 'react-i18next';
import {
    DEFAULT_TEXT_OVERFLOW_TOOLTIP_FADE_DURATION,
    findTextOverflowTooltipColumn,
    getColumnDataField,
    normalizeTextOverflowTooltipConfig,
    stringifyCellValue,
} from '../textOverflowTooltip';

// Reuses the shared SQL-source editing flow while rendering rows with VisActor VTable.
export function VTableDataSource<Row extends Record<string, any>>({
    binding,
    buildOption,
    defaultMeta,
    defaultSql,
    editorColumns,
    loadingOverlayText,
    onRecordClick,
    onRowsChange,
    onSourceDraftChange,
    params = {},
    preserveManagedParamKeys,
    style,
}: VTableDataSourceProps<Row>) {
    const { t, i18n } = useTranslation();
    const adapters = useDataSourceAdapters();
    const { editingEnabled } = useDataSourceBoardRuntimeMode();
    const [modalVisible, setModalVisible] = React.useState(false);
    const [textTooltip, setTextTooltip] = React.useState<VTableTextTooltipState | null>(null);
    const textTooltipRef = React.useRef<VTableTextTooltipState | null>(null);
    const textTooltipKeyRef = React.useRef<string | null>(null);
    const textTooltipShowTimerRef = React.useRef<number | null>(null);
    const textTooltipHideTimerRef = React.useRef<number | null>(null);
    const textTooltipUnmountTimerRef = React.useRef<number | null>(null);
    const isZh = i18n.resolvedLanguage?.startsWith('zh') ?? true;
    const mergedDefaultMeta = React.useMemo(
        () => mergeSqlSourceMeta(buildDefaultSqlSourceMeta('table', editorColumns), defaultMeta || {}),
        [defaultMeta, editorColumns],
    );
    const { rows, loading, loadError, datasourceId, datasources, topicOptions, sourceDraft, fetchRows, handleSaveSource, reloadDatasources } =
        useSqlSourceRows<Row>({
            binding,
            defaultSql,
            defaultMeta: mergedDefaultMeta,
            kind: 'table',
            params,
            preserveManagedParamKeys,
            resolveManagedParamKeys: resolveDraftManagedParamKeys,
        });
    const rowsChangeSignature = React.useMemo(() => serializeChangeValue(rows), [rows]);
    const sourceDraftChangeSignature = React.useMemo(() => serializeChangeValue(sourceDraft), [sourceDraft]);
    const lastRowsChangeSignatureRef = React.useRef<string | undefined>(undefined);
    const lastSourceDraftChangeSignatureRef = React.useRef<string | undefined>(undefined);
    const config = sourceDraft.meta?.config;
    const resolvedEmptyText = resolveTableEmptyText({
        emptyText: (config as any)?.vtable?.emptyText || config?.emptyText,
        hasConfiguredSource: (!editingEnabled && Boolean(binding)) || datasourceId !== undefined,
        noDataText: t('indicator.no_data'),
        noDatasourceText: t('indicator.no_datasource'),
    });
    const pagination = React.useMemo(() => resolveVTablePagination(config), [config]);
    const paginationConfig = React.useMemo(() => resolvePaginationConfigObject(config), [config]);
    const paginationEnabled = pagination !== false;
    const [page, setPage] = React.useState(1);
    const [pageSize, setPageSize] = React.useState(() => (pagination ? pagination.pageSize ?? 10 : 10));

    React.useEffect(() => {
        if (!pagination) return;
        setPageSize(pagination.pageSize ?? 10);
        setPage(1);
    }, [pagination]);

    React.useEffect(() => {
        if (!paginationEnabled) return;
        const maxPage = Math.max(1, Math.ceil(rows.length / Math.max(1, pageSize)));
        if (page > maxPage) setPage(maxPage);
    }, [page, pageSize, paginationEnabled, rows.length]);

    const visibleRows = React.useMemo(() => {
        if (!paginationEnabled) return rows;
        const start = (page - 1) * pageSize;
        return rows.slice(start, start + pageSize);
    }, [page, pageSize, paginationEnabled, rows]);
    const option = React.useMemo(
        () => buildOption(visibleRows, { datasourceId, params, sourceDraft }),
        [buildOption, datasourceId, params, sourceDraft, visibleRows],
    );
    const containerStyle = React.useMemo(() => resolveTableContainerStyle(config, style), [config, style]);
    const exportFields = React.useMemo(() => resolveVTableExportFields(config), [config]);
    const sharedExportFields = React.useMemo(() => resolveVTableSharedExportFields(config), [config]);
    const managedParamKeys = React.useMemo(() => resolveVTableManagedParamKeys(config), [config]);
    const managedParamOwnerKey = React.useMemo(
        () => resolveManagedParamOwnerKey(binding?.apiRoute, sourceDraft),
        [binding?.apiRoute, sourceDraft],
    );
    const registeredParamOwnerKey = useRegisterDataSourceManagedParams(managedParamOwnerKey, managedParamKeys);
    const clearTextTooltipShowTimer = React.useCallback(() => {
        if (textTooltipShowTimerRef.current) {
            window.clearTimeout(textTooltipShowTimerRef.current);
            textTooltipShowTimerRef.current = null;
        }
    }, []);
    const clearTextTooltipHideTimer = React.useCallback(() => {
        if (textTooltipHideTimerRef.current) {
            window.clearTimeout(textTooltipHideTimerRef.current);
            textTooltipHideTimerRef.current = null;
        }
    }, []);
    const clearTextTooltipUnmountTimer = React.useCallback(() => {
        if (textTooltipUnmountTimerRef.current) {
            window.clearTimeout(textTooltipUnmountTimerRef.current);
            textTooltipUnmountTimerRef.current = null;
        }
    }, []);

    React.useEffect(() => {
        textTooltipRef.current = textTooltip;
    }, [textTooltip]);

    const hideTextTooltip = React.useCallback(() => {
        clearTextTooltipShowTimer();
        clearTextTooltipHideTimer();
        clearTextTooltipUnmountTimer();
        const currentTooltip = textTooltipRef.current;
        if (!currentTooltip) {
            textTooltipKeyRef.current = null;
            return;
        }
        textTooltipHideTimerRef.current = window.setTimeout(() => {
            setTextTooltip((current) => (current ? { ...current, visible: false } : null));
            textTooltipUnmountTimerRef.current = window.setTimeout(() => {
                setTextTooltip(null);
                textTooltipKeyRef.current = null;
                textTooltipUnmountTimerRef.current = null;
            }, currentTooltip.fadeDuration || DEFAULT_TEXT_OVERFLOW_TOOLTIP_FADE_DURATION);
            textTooltipHideTimerRef.current = null;
        }, currentTooltip.hideDelay);
    }, [clearTextTooltipHideTimer, clearTextTooltipShowTimer, clearTextTooltipUnmountTimer]);
    const handleCellHover = React.useCallback(
        (args: any) => {
            const field = args?.field == null ? '' : String(args.field);
            if (!field || args?.row == null || args.row < 1 || !args?.originData) {
                hideTextTooltip();
                return;
            }
            const columnConfig = findTextOverflowTooltipColumn(config?.columns, field);
            const tooltipConfig = normalizeTextOverflowTooltipConfig(columnConfig?.textOverflowTooltip);
            if (!columnConfig || !tooltipConfig) {
                hideTextTooltip();
                return;
            }
            const event = args.event as MouseEvent | PointerEvent | TouchEvent | undefined;
            const touch = event && 'touches' in event ? event.touches[0] || event.changedTouches[0] : undefined;
            const clientX = touch?.clientX ?? (event as MouseEvent | PointerEvent | undefined)?.clientX;
            const clientY = touch?.clientY ?? (event as MouseEvent | PointerEvent | undefined)?.clientY;
            if (clientX == null || clientY == null) return;
            const rect = containerRef.current?.getBoundingClientRect();
            if (!rect) return;

            const rawValue = args.originData?.[getColumnDataField(columnConfig)];
            const displayText = stringifyCellValue(args.value ?? args.dataValue ?? rawValue);
            if (!displayText) {
                hideTextTooltip();
                return;
            }
            const nextTooltipKey = `${field}:${String(args.row)}`;
            const fallbackX = Math.min(Math.max(clientX - rect.left, 12), Math.max(12, rect.width - 12));
            const fallbackY = Math.max(clientY - rect.top - 8, 12);
            const anchor = resolveVTableTooltipAnchor({ args, containerRect: rect, fallbackX, fallbackY });
            if (textTooltipKeyRef.current === nextTooltipKey) {
                clearTextTooltipHideTimer();
                clearTextTooltipUnmountTimer();
                return;
            }

            textTooltipKeyRef.current = nextTooltipKey;
            clearTextTooltipShowTimer();
            clearTextTooltipHideTimer();
            clearTextTooltipUnmountTimer();
            setTextTooltip(null);
            textTooltipShowTimerRef.current = window.setTimeout(() => {
                setTextTooltip({
                    copyable: tooltipConfig.copyable,
                    copyText: tooltipConfig.copyValue === 'raw' ? stringifyCellValue(rawValue) : displayText,
                    fadeDuration: tooltipConfig.fadeDuration,
                    hideDelay: tooltipConfig.hideDelay,
                    maxWidth: tooltipConfig.maxWidth,
                    placement: 'top',
                    text: displayText,
                    visible: false,
                    x: anchor.x,
                    y: anchor.y,
                });
                window.requestAnimationFrame(() => {
                    setTextTooltip((current) =>
                        current && textTooltipKeyRef.current === nextTooltipKey ? { ...current, visible: true } : current,
                    );
                });
                textTooltipShowTimerRef.current = null;
            }, tooltipConfig.showDelay);
        },
        [clearTextTooltipHideTimer, clearTextTooltipShowTimer, clearTextTooltipUnmountTimer, config?.columns, hideTextTooltip],
    );
    const containerRef = useVTableInstance<Row>({
        adapters,
        exportFields,
        sharedExportFields,
        onCellHover: handleCellHover,
        onCellLeave: hideTextTooltip,
        onRecordClick,
        option,
        ownerKey: registeredParamOwnerKey,
    });

    React.useEffect(
        () => () => {
            clearTextTooltipShowTimer();
            clearTextTooltipHideTimer();
            clearTextTooltipUnmountTimer();
        },
        [clearTextTooltipHideTimer, clearTextTooltipShowTimer, clearTextTooltipUnmountTimer],
    );
    React.useEffect(() => {
        if (!onRowsChange || lastRowsChangeSignatureRef.current === rowsChangeSignature) return;
        lastRowsChangeSignatureRef.current = rowsChangeSignature;
        onRowsChange(rows);
    }, [onRowsChange, rows, rowsChangeSignature]);
    React.useEffect(() => {
        if (!onSourceDraftChange || lastSourceDraftChangeSignatureRef.current === sourceDraftChangeSignature) return;
        lastSourceDraftChangeSignatureRef.current = sourceDraftChangeSignature;
        onSourceDraftChange(sourceDraft);
    }, [onSourceDraftChange, sourceDraft, sourceDraftChangeSignature]);

    const openEditor = React.useCallback(() => {
        reloadDatasources();
        setModalVisible(true);
    }, [reloadDatasources]);
    const handleMenuClick: MenuProps['onClick'] = React.useCallback(
        (event) => {
            if (event.key === 'refresh') fetchRows(true);
        },
        [fetchRows],
    );
    const menuItems: MenuProps['items'] = React.useMemo(
        () => [{ key: 'refresh', label: t('indicator.refresh_data') }],
        [t],
    );
    const handlePaginationChange = React.useCallback((nextPage: number, nextPageSize: number) => {
        setPage(nextPage);
        setPageSize(nextPageSize);
    }, []);
    const { hostStyle, tableHeight } = useVTableLayout({
        config,
        containerStyle,
        paginationConfig,
        paginationEnabled,
        visibleRowsCount: visibleRows.length,
    });

    return (
        <>
            <DatasourceEditorShell
                enableMacEditorHotkey={true}
                editingEnabled={editingEnabled}
                isZh={isZh}
                onEdit={openEditor}
                extraMenuItems={menuItems}
                onMenuClick={handleMenuClick}
                sourceKey={sourceDraft.apiRoute || binding?.apiRoute}
            >
                <VTableDataSourceSurface
                    clearTextTooltipHideTimer={clearTextTooltipHideTimer}
                    containerRef={containerRef}
                    handlePaginationChange={handlePaginationChange}
                    hideTextTooltip={hideTextTooltip}
                    hostStyle={hostStyle}
                    loadError={loadError}
                    loading={loading}
                    loadingOverlayText={loadingOverlayText}
                    page={page}
                    pageSize={pageSize}
                    pagination={pagination}
                    paginationEnabled={paginationEnabled}
                    resolvedEmptyText={resolvedEmptyText}
                    rowsCount={rows.length}
                    tableHeight={tableHeight}
                    textTooltip={textTooltip}
                />
            </DatasourceEditorShell>
            {editingEnabled ? (
                <LazySqlSourceEditor
                    visible={modalVisible}
                    onClose={() => setModalVisible(false)}
                    onSave={handleSaveSource}
                    datasources={datasources}
                    topicOptions={topicOptions}
                    initialSourceDraft={sourceDraft}
                    params={params}
                    editorConfig={{
                        kind: 'table',
                        defaultResultHeight: 260,
                        tableColumns: editorColumns,
                    }}
                />
            ) : null}
        </>
    );
}

export default VTableDataSource;
