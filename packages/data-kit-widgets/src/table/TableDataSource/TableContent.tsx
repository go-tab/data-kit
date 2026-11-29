import React from 'react';
import { Button, Card, Modal, Space, Spin, Table, Tooltip } from 'antd';
import { DownloadOutlined, ExpandOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import {
    classifyLoadError,
    LOAD_ERROR_TONE_COLORS,
    resolveVTableLayoutConfig,
    SourceDescriptionHint,
    useDataSourceAppMessage,
    useDataSourceShareRestrictions,
    useRegisterDataSourceManagedParams,
    type DataSourceAdapters,
} from '@go-table/data-kit';
import type { ColumnsType, TableProps } from 'antd/es/table';
import { applyTableColumnConfig, resolveAntdTableRowStyle, resolveMergeSelectedCellRecords, triggerTableRowEvent } from './runtime';
import { downloadTableAsXlsx } from './excelExport';
import { buildTableRowExportPayload, resolveTableRowExportFields, resolveTableRowSharedExportFields } from './rowExport';
import { resolveTableEmptyText } from '../emptyState';

interface TableContentProps<Row extends Record<string, unknown>> {
    adapters: DataSourceAdapters;
    columns: ColumnsType<Row>;
    datasourceId?: number;
    hasConfiguredSource?: boolean;
    loading: boolean;
    loadError?: string | null;
    onRowClick?: (record: Row, rowIndex?: number) => void;
    pagination?: TableProps<Row>['pagination'];
    params: Record<string, any>;
    rows: Row[];
    scroll: { x?: number | string; y?: number | string };
    selectedRowMatch?: (record: Row) => boolean;
    sourceDraft: { description?: string; meta?: { config?: any; event?: any } };
    tableKey: string;
}

const toNumber = (value: unknown) => {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === 'string') {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : undefined;
    }
    return undefined;
};

export function TableContent<Row extends Record<string, unknown>>({
    adapters,
    columns,
    datasourceId,
    hasConfiguredSource,
    loading,
    loadError,
    onRowClick,
    pagination,
    params,
    rows,
    scroll,
    selectedRowMatch,
    sourceDraft,
    tableKey,
}: TableContentProps<Row>) {
    const { t, i18n } = useTranslation();
    const message = useDataSourceAppMessage();
    const [fullscreenOpen, setFullscreenOpen] = React.useState(false);
    const [currentDataRows, setCurrentDataRows] = React.useState<Row[]>(rows);
    // 当前页实际渲染行集（排序/过滤/分页后），mergeCell 合并组与选中扩展以此为基准
    const [currentPageRows, setCurrentPageRows] = React.useState<Row[] | undefined>(undefined);
    const [currentPageSize, setCurrentPageSize] = React.useState<number | undefined>(undefined);
    const [selectedRowKey, setSelectedRowKey] = React.useState<React.Key | undefined>();
    const tableConfig = sourceDraft.meta?.config || {};
    const antdTableConfig = (tableConfig as any).antdTable || {};
    const excelConfig = (tableConfig as any).excel || {};
    const fullscreenConfig = (tableConfig as any).fullscreen || {};
    // 分享策略禁导出时隐藏 Excel 入口（宿主注入开关，非分享场景恒 null 不影响）
    const shareRestrictions = useDataSourceShareRestrictions();
    const excelEnabled = excelConfig.enabled === true && !shareRestrictions?.disableExport;
    const fullscreenEnabled = fullscreenConfig.enabled === true;
    /* 错误分类呈现：暂无权限/数据库连接失败/缺参…替代笼统爆红，title 挂补充说明。 */
    const loadErrorClassification = classifyLoadError(loadError, i18n.resolvedLanguage);
    const hasResolvedSource = hasConfiguredSource ?? datasourceId !== undefined;
    const resolvedEmptyText = resolveTableEmptyText({
        emptyText: antdTableConfig.emptyText || tableConfig.emptyText,
        hasConfiguredSource: hasResolvedSource,
        noDataText: t('indicator.no_data'),
        noDatasourceText: t('indicator.no_datasource'),
    });
    const hasDescription = Boolean(sourceDraft.description?.trim());
    const hasTitle = Boolean(tableConfig.title);
    const useFloatingDescriptionHint = hasDescription && !hasTitle;
    const descriptionHintNode = hasDescription ? <SourceDescriptionHint description={sourceDraft.description} placement="topRight" /> : undefined;
    const resolvedPagination = React.useMemo<TableProps<Row>['pagination']>(() => {
        if (pagination !== undefined) {
            return pagination;
        }
        return antdTableConfig.pagination ?? false;
    }, [antdTableConfig.pagination, pagination]);
    // 布局映射：autoWrapText → 列 ellipsis=false + 换行 CSS；widthMode:'adaptive' → tableLayout:'auto'
    const autoWrapText = tableConfig.autoWrapText === true;
    const layoutConfig = resolveVTableLayoutConfig(tableConfig);
    const resolvedTableLayout =
        antdTableConfig.tableLayout ?? tableConfig.tableLayout ?? (layoutConfig.widthMode === 'adaptive' ? 'auto' : 'fixed');
    // 初始页容量切片对齐 antd 初始页：受控 pageSize / 非受控 defaultPageSize；
    // 条数切换后跟 onChange 回传的实际页容量（antd 内部 pageSize 跨 rows 更新保持）
    const resolvedPageSize =
        resolvedPagination && typeof resolvedPagination === 'object'
            ? currentPageSize ?? resolvedPagination.pageSize ?? resolvedPagination.defaultPageSize ?? 10
            : undefined;
    const displayRows = React.useMemo(() => {
        if (currentPageRows) {
            return currentPageRows;
        }
        return resolvedPageSize ? rows.slice(0, resolvedPageSize) : rows;
    }, [currentPageRows, resolvedPageSize, rows]);
    const buildFallbackRowKey = React.useCallback(
        (record: Record<string, unknown>) =>
            JSON.stringify(record, (_key, value) => (typeof value === 'object' && value !== null ? value : value)),
        [],
    );
    const computeBaseRowKey = React.useCallback(
        (record: Record<string, unknown>) => {
            const rowKeyField = tableConfig.rowKeyField;
            return (
                (rowKeyField && (record as Record<string, any>)?.[rowKeyField]) ||
                (record as Record<string, any>)?.key ||
                (record as Record<string, any>)?.id ||
                `${tableKey}-${buildFallbackRowKey(record || {})}`
            );
        },
        [buildFallbackRowKey, tableConfig.rowKeyField, tableKey],
    );
    // rowKeyField 允许重复值（VTable 按行索引容忍，如 supplier 维 label_sort 落在物料级行上）；
    // antd/React 要求 key 唯一，否则行事件/className 更新丢失。按 rows 快照对重复 key 追加出现序号。
    const rowKeyMap = React.useMemo(() => {
        const map = new WeakMap<object, string>();
        const seen = new Map<string, number>();
        for (const row of rows) {
            if (!row || typeof row !== 'object') {
                continue;
            }
            const base = String(computeBaseRowKey(row as Record<string, unknown>));
            const occurrence = seen.get(base) ?? 0;
            seen.set(base, occurrence + 1);
            map.set(row, occurrence === 0 ? base : `${base}~dup${occurrence}`);
        }
        return map;
    }, [computeBaseRowKey, rows]);
    const resolveTableRowKey = React.useCallback(
        (record: Record<string, unknown>) =>
            (record && rowKeyMap.get(record)) || computeBaseRowKey(record || {}),
        [computeBaseRowKey, rowKeyMap],
    );
    const isRowSelected = React.useCallback(
        (record: Record<string, unknown>) =>
            (selectedRowMatch ? selectedRowMatch((record || {}) as Row) : false) ||
            (selectedRowKey !== undefined && resolveTableRowKey(record || {}) === selectedRowKey),
        [resolveTableRowKey, selectedRowKey, selectedRowMatch],
    );
    // mergeCell 选中着色 cell 粒度：含选中行的合并 run 仅首行 td（合并单元格本体）挂类
    const mergeSelectedCells = React.useMemo(
        () => resolveMergeSelectedCellRecords(displayRows, tableConfig.columns, isRowSelected),
        [displayRows, isRowSelected, tableConfig.columns],
    );
    const renderedColumns = React.useMemo(
        () =>
            applyTableColumnConfig(columns, tableConfig.columns, rows, {
                mergeRows: displayRows,
                autoWrapText,
                mergeSelectedCells,
            }),
        [autoWrapText, columns, displayRows, mergeSelectedCells, rows, tableConfig.columns],
    );
    const rowExportFields = React.useMemo(() => resolveTableRowExportFields(tableConfig), [tableConfig]);
    const rowSharedExportFields = React.useMemo(() => resolveTableRowSharedExportFields(tableConfig), [tableConfig]);
    const managedParamKeys = React.useMemo(
        () =>
            rowExportFields
                .map((fieldConfig) => String(fieldConfig?.variableName || '').trim())
                .filter(Boolean),
        [rowExportFields],
    );
    const registeredParamOwnerKey = useRegisterDataSourceManagedParams(tableKey, managedParamKeys);
    const autoSelectFirstRow = tableConfig.autoSelectFirstRow === true || tableConfig.defaultSelectedRow === 'first';
    React.useEffect(() => {
        setCurrentDataRows(rows);
        setCurrentPageRows(undefined);
    }, [rows]);
    const resolvedScrollX = React.useMemo(() => {
        if (tableConfig.scrollX !== undefined) {
            return tableConfig.scrollX;
        }
        const widthSum = renderedColumns.reduce((sum, column) => {
            const width = typeof column.width === 'number' ? column.width : 0;
            return sum + width;
        }, 0);

        return widthSum > 0 ? widthSum : scroll.x;
    }, [renderedColumns, scroll.x, tableConfig.scrollX]);
    const resolveRowClassName = React.useCallback(
        (record: Record<string, unknown>) => {
            const classNames: string[] = [];
            if (selectedRowKey !== undefined && resolveTableRowKey(record || {}) === selectedRowKey) {
                classNames.push('report-ant-table-row--selected');
            }
            // 板级外部选中态只染命中行；合并单元格选中着色走 cell 粒度
            // qm-merge-cell-selected（composeOnCellWithRowSpan），组内兄弟行不随染
            if (selectedRowMatch && selectedRowMatch((record || {}) as Row)) {
                classNames.push('qm-row-selected');
            }
            return classNames.join(' ');
        },
        [resolveTableRowKey, selectedRowKey, selectedRowMatch],
    );
    const headerHeight = hasTitle ? 57 : 0;
    const rowHeight = toNumber(tableConfig.tableRowHeight) ?? 39;
    const minContentHeight = toNumber(tableConfig.minContentHeight ?? tableConfig.minHeight);
    const maxContentHeight = toNumber(tableConfig.maxContentHeight ?? tableConfig.maxHeight);
    const autoContentHeight = tableConfig.autoContentHeight !== false;
    const estimatedContentHeight = rows.length > 0 ? rows.length * rowHeight + 8 : rowHeight + 8;
    const boundedContentHeight = autoContentHeight
        ? Math.max(
              minContentHeight ?? 0,
              Math.min(maxContentHeight ?? estimatedContentHeight, estimatedContentHeight),
          )
        : undefined;
    const resolvedContentHeight = toNumber(tableConfig.contentHeight)
        ?? boundedContentHeight
        ?? toNumber(tableConfig.scrollY)
        ?? toNumber(scroll.y);
    const resolvedScroll = React.useMemo(
        () =>
            rows.length === 0
                ? undefined
                : { ...scroll, x: resolvedScrollX, y: resolvedContentHeight },
        [resolvedContentHeight, resolvedScrollX, rows.length, scroll],
    );
    const syncRowSelection = React.useCallback(
        (record: Record<string, unknown>, rowIndex?: number) => {
            const exportPayload = buildTableRowExportPayload(record, rowIndex);
            setSelectedRowKey(resolveTableRowKey(record || {}));
            if (rowExportFields.length > 0 && registeredParamOwnerKey) {
                adapters.boardRuntime.syncParamsByExportFields(rowExportFields, exportPayload, { ownerKey: registeredParamOwnerKey });
            }
            if (rowSharedExportFields.length > 0) {
                adapters.boardRuntime.syncParamsByExportFields(rowSharedExportFields, exportPayload, { scope: 'shared' });
            }
        },
        [adapters, registeredParamOwnerKey, resolveTableRowKey, rowExportFields, rowSharedExportFields],
    );
    React.useEffect(() => {
        if (loading || rows.length > 0) {
            return;
        }

        setSelectedRowKey(undefined);
        if (rowExportFields.length > 0 && registeredParamOwnerKey) {
            adapters.boardRuntime.syncParamsByExportFields(rowExportFields, undefined, {
                ownerKey: registeredParamOwnerKey,
                clearOnMissing: true,
            });
        }
        if (rowSharedExportFields.length > 0) {
            adapters.boardRuntime.syncParamsByExportFields(rowSharedExportFields, undefined, {
                scope: 'shared',
                clearOnMissing: true,
            });
        }
    }, [adapters, loading, registeredParamOwnerKey, rowExportFields, rowSharedExportFields, rows.length]);
    const handleRowClick = React.useCallback(
        (record: Record<string, unknown>, rowIndex?: number) => {
            syncRowSelection(record, rowIndex);
            onRowClick?.((record || {}) as Row, rowIndex);
            void triggerTableRowEvent(sourceDraft.meta?.event, record, params, adapters).catch((error) => {
                console.error('Failed to execute table row event:', error);
                message.error(String(error?.message || error));
            });
        },
        [adapters, message, onRowClick, params, sourceDraft.meta?.event, syncRowSelection],
    );
    React.useEffect(() => {
        if (!autoSelectFirstRow || loading || rows.length === 0) {
            return;
        }

        const hasSelectedRow =
            selectedRowKey !== undefined &&
            rows.some((row) => resolveTableRowKey((row || {}) as Record<string, unknown>) === selectedRowKey);
        if (hasSelectedRow) {
            return;
        }

        syncRowSelection((rows[0] || {}) as Record<string, unknown>, 0);
    }, [autoSelectFirstRow, loading, resolveTableRowKey, rows, selectedRowKey, syncRowSelection]);
    const cardStyle = React.useMemo(
        () => ({
            position: useFloatingDescriptionHint ? 'relative' as const : undefined,
            background: tableConfig.cardHeaderBgColor ?? undefined,
            width: tableConfig.tableWidth ?? '100%',
            maxWidth: tableConfig.maxWidth,
            minWidth: tableConfig.minWidth,
            borderRadius: tableConfig.borderRadius ?? tableConfig.cardBorderRadius ?? 5,
            height: tableConfig.tableHeight,
            minHeight: tableConfig.minTableHeight,
            maxHeight: tableConfig.maxTableHeight,
            marginLeft: tableConfig.tableAlign === 'right' ? 'auto' : tableConfig.tableAlign === 'center' ? 'auto' : 0,
            marginRight: tableConfig.tableAlign === 'left' ? 'auto' : tableConfig.tableAlign === 'center' ? 'auto' : 0,
        }),
        [
            tableConfig.maxTableHeight,
            tableConfig.maxWidth,
            tableConfig.minTableHeight,
            tableConfig.minWidth,
            tableConfig.borderRadius,
            tableConfig.cardBorderRadius,
            tableConfig.cardHeaderBgColor,
            tableConfig.tableAlign,
            tableConfig.tableHeight,
            tableConfig.tableWidth,
            useFloatingDescriptionHint,
        ],
    );
    const cardStyles = React.useMemo(
        () => ({
            body: { padding: tableConfig.cardBodyPadding ?? 0 },
            header: useFloatingDescriptionHint
                ? {
                      position: 'absolute' as const,
                      top: 8,
                      right: 8,
                      zIndex: 2,
                      minHeight: 0,
                      padding: 0,
                      borderBottom: 0,
                      background: 'transparent',
                  }
                : {
                      textAlign: tableConfig.cardTitleAlign ?? 'left',
                      background: tableConfig.cardHeaderBgColor ?? undefined,
                  },
        }),
        [tableConfig.cardBodyPadding, tableConfig.cardHeaderBgColor, tableConfig.cardTitleAlign, useFloatingDescriptionHint],
    );
    const selectedRowStyle = React.useMemo(
        () => ({
            ...(tableConfig.selectedRowStyle || {}),
            ...(tableConfig.selectedRowStyleOverride || {}),
        }),
        [tableConfig.selectedRowStyle, tableConfig.selectedRowStyleOverride],
    );
    const tableHostStyle = React.useMemo<React.CSSProperties>(
        () => ({
            ['--report-table-header-bg' as string]: tableConfig.tableHeaderBgColor ?? '#f5f7fb',
            ['--report-table-body-bg' as string]: tableConfig.tableBodyBgColor ?? '#ffffff',
            ['--report-table-hover-bg' as string]: tableConfig.tableHoverBgColor ?? '#f0f7ff',
            ['--report-table-header-color' as string]: tableConfig.tableHeaderFontColor ?? '#111827',
            ['--report-table-body-color' as string]: tableConfig.tableFontColor ?? '#1f2937',
            ['--report-table-header-font-size' as string]: `${tableConfig.tableHeaderFontSize ?? 14}px`,
            ['--report-table-header-font-weight' as string]: String(tableConfig.tableHeaderFontWeight ?? 600),
            ['--report-table-body-font-size' as string]: `${tableConfig.tableFontSize ?? 14}px`,
            ['--report-table-radius' as string]: `${tableConfig.tableBorderRadius ?? tableConfig.borderRadius ?? 5}px`,
            ['--report-table-selected-bg' as string]: selectedRowStyle.bgColor ?? '#bfdbfe',
            ['--report-table-selected-color' as string]: selectedRowStyle.color ?? '#0f172a',
            ['--report-table-selected-font-weight' as string]: String(selectedRowStyle.fontWeight ?? 700),
        }),
        [
            tableConfig.borderRadius,
            selectedRowStyle.bgColor,
            selectedRowStyle.color,
            selectedRowStyle.fontWeight,
            tableConfig.tableBodyBgColor,
            tableConfig.tableBorderRadius,
            tableConfig.tableFontColor,
            tableConfig.tableFontSize,
            tableConfig.tableHeaderBgColor,
            tableConfig.tableHeaderFontColor,
            tableConfig.tableHeaderFontSize,
            tableConfig.tableHeaderFontWeight,
            tableConfig.tableHoverBgColor,
        ],
    );
    const tableClassName = React.useMemo(
        () =>
            `report-ant-table ${tableConfig.tableHoverBgColor ? 'report-ant-table--custom-hover' : ''} ${autoWrapText ? 'report-ant-table--wrap' : ''}`,
        [autoWrapText, tableConfig.tableHoverBgColor],
    );
    const fullscreenTableClassName = React.useMemo(
        () => `${tableClassName} report-ant-table--fullscreen`,
        [tableClassName],
    );
    const handleTableChange: TableProps<Row>['onChange'] = React.useCallback(
        (paginationArg, _filters, _sorter, extra) => {
            setCurrentPageSize(paginationArg?.pageSize);
            setCurrentDataRows((extra.currentDataSource as Row[]) || rows);
            setCurrentPageRows((extra.currentDataSource as Row[]) || undefined);
        },
        [rows],
    );
    const handleExportExcel = React.useCallback(() => {
        const exportRows = currentDataRows;
        if (exportRows.length === 0) {
            message.warning(t('indicator.no_data'));
            return;
        }
        try {
            downloadTableAsXlsx({
                columns,
                configColumns: tableConfig.columns,
                exportDisplayValues: excelConfig.exportDisplayValues !== false,
                fileName: excelConfig.fileName || tableConfig.title || 'report',
                rows: exportRows,
                sheetName: excelConfig.sheetName || tableConfig.title || 'Sheet1',
            });
        } catch (error: any) {
            console.error('Failed to export table excel:', error);
            message.error(error?.message || 'Export failed');
        }
    }, [columns, currentDataRows, excelConfig.exportDisplayValues, excelConfig.fileName, excelConfig.sheetName, message, t, tableConfig.columns, tableConfig.title]);
    const toolButtons = React.useMemo(() => {
        if (!excelEnabled && !fullscreenEnabled) {
            return null;
        }
        return (
            <Space size={4} className="report-table-tools">
                {excelEnabled ? (
                    <Tooltip title={excelConfig.buttonText || '导出 Excel'}>
                        <Button
                            aria-label={excelConfig.buttonText || '导出 Excel'}
                            className="report-table-tool-button"
                            icon={<DownloadOutlined />}
                            onClick={handleExportExcel}
                            size="small"
                            type="text"
                        />
                    </Tooltip>
                ) : null}
                {fullscreenEnabled ? (
                    <Tooltip title={fullscreenConfig.buttonText || '放大查看'}>
                        <Button
                            aria-label={fullscreenConfig.buttonText || '放大查看'}
                            className="report-table-tool-button"
                            icon={<ExpandOutlined />}
                            onClick={() => setFullscreenOpen(true)}
                            size="small"
                            type="text"
                        />
                    </Tooltip>
                ) : null}
            </Space>
        );
    }, [excelConfig.buttonText, excelEnabled, fullscreenConfig.buttonText, fullscreenEnabled, handleExportExcel]);
    const cardExtra = React.useMemo(() => {
        if (!descriptionHintNode && !toolButtons) {
            return undefined;
        }
        return (
            <Space size={6} className="report-table-card-extra">
                {toolButtons}
                {descriptionHintNode}
            </Space>
        );
    }, [descriptionHintNode, toolButtons]);
    const fullscreenScroll = React.useMemo(
        () => ({
            ...scroll,
            x: resolvedScrollX,
            y: fullscreenConfig.height ?? 'calc(100vh - 260px)',
        }),
        [fullscreenConfig.height, resolvedScrollX, scroll],
    );
    const fullscreenHostStyle = React.useMemo<React.CSSProperties>(
        () => ({
            ...tableHostStyle,
            ['--report-table-body-font-size' as string]: `${fullscreenConfig.fontSize ?? 18}px`,
            ['--report-table-header-font-size' as string]: `${fullscreenConfig.fontSize ?? 18}px`,
        }),
        [fullscreenConfig.fontSize, tableHostStyle],
    );
    const fullscreenRowHeight = toNumber(fullscreenConfig.rowHeight);

    if (loadError) {
        return (
            <div
                style={{
                    padding: 12,
                    minHeight: 220,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: loadErrorClassification ? LOAD_ERROR_TONE_COLORS[loadErrorClassification.tone] : '#cf1322',
                    fontSize: 13,
                    fontWeight: 500,
                }}
                title={loadErrorClassification?.detail}
            >
                {loadErrorClassification?.label ?? loadError}
            </div>
        );
    }

    if (loading && rows.length === 0) {
        return <div style={{ minHeight: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Spin size="small" /></div>;
    }

    return (
        <Card
            size={tableConfig.cardSize ?? 'small'}
            style={cardStyle}
            title={hasTitle ? tableConfig.title : undefined}
            extra={cardExtra}
            styles={cardStyles}
        >
            <div style={tableHostStyle}>
                <Table
                    className={tableClassName}
                    columns={renderedColumns}
                    dataSource={rows}
                    pagination={resolvedPagination}
                    size={antdTableConfig.tableSize ?? tableConfig.tableSize ?? 'small'}
                    loading={loading}
                    tableLayout={resolvedTableLayout}
                    scroll={resolvedScroll}
                    onChange={handleTableChange}
                    rowKey={resolveTableRowKey}
                    rowClassName={resolveRowClassName}
                    onRow={(record: any, rowIndex) => ({
                        onClick: () => {
                            handleRowClick(record || {}, rowIndex);
                        },
                        style: resolveAntdTableRowStyle(record || {}, tableConfig),
                    })}
                    locale={{ emptyText: resolvedEmptyText }}
                />
            </div>
            <Modal
                centered
                className="report-table-fullscreen-modal"
                destroyOnHidden
                footer={null}
                onCancel={() => setFullscreenOpen(false)}
                open={fullscreenOpen}
                title={fullscreenConfig.title || tableConfig.title}
                width={fullscreenConfig.width || '92vw'}
            >
                <div style={fullscreenHostStyle}>
                    <Table
                        className={fullscreenTableClassName}
                        columns={renderedColumns}
                        dataSource={rows}
                        pagination={resolvedPagination}
                        size={antdTableConfig.tableSize ?? tableConfig.tableSize ?? 'small'}
                        loading={loading}
                        tableLayout={resolvedTableLayout}
                        scroll={fullscreenScroll}
                        onChange={handleTableChange}
                        rowKey={resolveTableRowKey}
                        rowClassName={resolveRowClassName}
                        onRow={(record: any, rowIndex) => ({
                            onClick: () => {
                                handleRowClick(record || {}, rowIndex);
                            },
                            style: {
                                ...resolveAntdTableRowStyle(record || {}, tableConfig),
                                ...(fullscreenRowHeight ? { height: fullscreenRowHeight } : {}),
                            },
                        })}
                        locale={{ emptyText: resolvedEmptyText }}
                    />
                </div>
            </Modal>
        </Card>
    );
}
