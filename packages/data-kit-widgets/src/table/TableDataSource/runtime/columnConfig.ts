import { SqlSourceColumnConfig } from '@go-tab/data-kit';
import type { ColumnsType } from 'antd/es/table';
import React from 'react';
import { DEFAULT_TABLE_COLUMN_WIDTH, ExtendedSqlSourceColumnConfig, getColumnKey, getConfigDataIndex } from './types';
import { buildTextOverflowTooltipCell } from './displayValue';
import { resolveColumnSorter } from './sorter';
import { resolveColumnFilters, resolveFilterSearch, resolveFilterMultiple, buildFilterPredicate, buildTableFilterDropdown } from './filter';
import { buildColumnOnCell } from './cellStyle';
import { buildMergeCellRowSpanMaps, composeOnCellWithRowSpan } from './mergeCell';

export const resolveColumnWidth = (column: ColumnsType<any>[number], config?: SqlSourceColumnConfig) => {
    if (typeof config?.width === 'number' && Number.isFinite(config.width)) {
        return config.width;
    }
    if (typeof column.width === 'number' && Number.isFinite(column.width)) {
        return column.width;
    }
    return DEFAULT_TABLE_COLUMN_WIDTH;
};

export const resolveTitleNode = (column: ColumnsType<any>[number], config: ExtendedSqlSourceColumnConfig) => {
    const title = config.title || column.title;
    if (!config.headerAlign && !config.headerWrap) {
        return title;
    }
    return React.createElement(
        'div',
        {
            style: {
                textAlign: config.headerAlign,
                width: '100%',
                whiteSpace: config.headerWrap ? 'normal' : undefined,
                wordBreak: config.headerWrap ? 'break-word' : undefined,
                lineHeight: config.headerWrap ? 1.35 : undefined,
            },
        },
        title as React.ReactNode,
    );
};

export const buildTableColumnMeta = (columns: ColumnsType<any>): SqlSourceColumnConfig[] =>
    columns
        .map((column) => {
            const key = getColumnKey(column);
            if (!key) return null;
            return {
                key,
                dataIndex: key,
                title: typeof column.title === 'string' ? column.title : key,
                width: resolveColumnWidth(column),
                align: column.align as SqlSourceColumnConfig['align'],
                visible: true,
            };
        })
        .filter((column) => column !== null) as SqlSourceColumnConfig[];

/**
 * 坏配置守卫（外部行集模式专用，判据与主仓 RdDataTable.resolveColumns 对齐）：
 * 配置里的可见列既不是预设列、也不在真实数据行键里 → 这份配置不属于这张表
 * （典型来源：编辑器通用模板残留的 id/name 默认列），按「没配」处理回退预设列，
 * 避免整张表被接管成无关空表。内部取数模式不启用，历史行为零影响。
 */
export const isForeignColumnConfig = (
    columns: ColumnsType<any>,
    configColumns: SqlSourceColumnConfig[] | undefined,
    sampleRow: Record<string, unknown> | undefined,
): boolean => {
    if (!configColumns?.length) return false;
    const presetKeys = new Set(columns.map((column) => getColumnKey(column)).filter(Boolean));
    return !configColumns.some((config) => {
        if (config.visible === false) return false;
        const key = String(config.key ?? config.dataIndex ?? '').trim();
        if (!key) return false;
        return presetKeys.has(key) || (sampleRow != null && key in sampleRow);
    });
};

export const applyTableColumnConfig = (
    columns: ColumnsType<any>,
    configColumns?: SqlSourceColumnConfig[],
    rows: Array<Record<string, unknown>> = [],
    options?: {
        mergeRows?: Array<Record<string, unknown>>;
        autoWrapText?: boolean;
        mergeSelectedCells?: Map<string, Set<Record<string, unknown>>>;
    },
) => {
    if (!configColumns?.length) {
        // autoWrapText 布局映射：无在线列配置时也要关掉业务预设列的 ellipsis
        return options?.autoWrapText
            ? (columns.map((column) => ({ ...column, ellipsis: false })) as ColumnsType<any>)
            : columns;
    }

    const baseColumnMap = new Map(columns.map((column) => [getColumnKey(column), column]));
    // mergeCell 合并组按当前实际渲染行集计算（分页时为本页行，页边界自然截断）
    const mergeSpanMaps = buildMergeCellRowSpanMaps(options?.mergeRows ?? rows, configColumns);

    return (configColumns as ExtendedSqlSourceColumnConfig[])
        .filter((config) => config.visible !== false)
        .map((rawConfig) => {
            const config = options?.autoWrapText ? { ...rawConfig, ellipsis: false } : rawConfig;
            const baseColumn = baseColumnMap.get(config.key);
            const resolvedFilters = resolveColumnFilters(config, rows);
            const resolvedFilterDropdown = buildTableFilterDropdown(config, resolvedFilters);
            if (!baseColumn) {
                const dataIndex = getConfigDataIndex(config);
                return {
                    key: config.key,
                    dataIndex,
                    title: resolveTitleNode({ title: config.title || dataIndex } as ColumnsType<any>[number], config),
                    width: resolveColumnWidth({ key: config.key } as ColumnsType<any>[number], config),
                    align: config.align,
                    ellipsis: config.ellipsis ?? !config.headerWrap,
                    sorter: resolveColumnSorter(config),
                    filters: resolvedFilters,
                    filterDropdown: resolvedFilterDropdown,
                    filterMode: config.filterMode,
                    filterSearch: resolveFilterSearch(config),
                    filterMultiple: resolveFilterMultiple(config),
                    defaultFilteredValue: config.defaultFilteredValue,
                    filteredValue: config.filteredValue,
                    filterResetToDefaultFilteredValue: config.filterResetToDefaultFilteredValue,
                    onFilter: buildFilterPredicate(config),
                    defaultSortOrder: config.defaultSortOrder,
                    sortDirections: config.sortDirections,
                    showSorterTooltip: config.showSorterTooltip,
                    onCell: composeOnCellWithRowSpan(
                        buildColumnOnCell(config),
                        mergeSpanMaps.get(config.key),
                        options?.mergeSelectedCells?.get(config.key),
                    ),
                    render: (value: unknown) => buildTextOverflowTooltipCell(config, value),
                };
            }

            const baseRender = 'render' in baseColumn ? baseColumn.render : undefined;

            return {
                ...baseColumn,
                key: config.key,
                dataIndex: getConfigDataIndex(config),
                title: resolveTitleNode(baseColumn, config),
                width: resolveColumnWidth(baseColumn, config),
                align: config.align ?? baseColumn.align,
                ellipsis: config.ellipsis ?? (baseColumn as any).ellipsis ?? !config.headerWrap,
                sorter: resolveColumnSorter(config) ?? (baseColumn as any).sorter,
                filters: resolvedFilters ?? (baseColumn as any).filters,
                filterDropdown: resolvedFilterDropdown ?? (baseColumn as any).filterDropdown,
                filterMode: config.filterMode ?? (baseColumn as any).filterMode,
                filterSearch: resolveFilterSearch(config) ?? (baseColumn as any).filterSearch,
                filterMultiple: resolveFilterMultiple(config) ?? (baseColumn as any).filterMultiple,
                defaultFilteredValue: config.defaultFilteredValue ?? (baseColumn as any).defaultFilteredValue,
                filteredValue: config.filteredValue ?? (baseColumn as any).filteredValue,
                filterResetToDefaultFilteredValue:
                    config.filterResetToDefaultFilteredValue ?? (baseColumn as any).filterResetToDefaultFilteredValue,
                onFilter: buildFilterPredicate(config) ?? (baseColumn as any).onFilter,
                defaultSortOrder: config.defaultSortOrder ?? (baseColumn as any).defaultSortOrder,
                sortDirections: config.sortDirections ?? (baseColumn as any).sortDirections,
                showSorterTooltip: config.showSorterTooltip ?? (baseColumn as any).showSorterTooltip,
                onCell: composeOnCellWithRowSpan(
                    buildColumnOnCell(config, baseColumn) ?? (baseColumn as any).onCell,
                    mergeSpanMaps.get(config.key),
                    options?.mergeSelectedCells?.get(config.key),
                ),
                render: baseRender ? baseRender : (value: unknown) => buildTextOverflowTooltipCell(config, value),
            };
        })
        .filter(Boolean) as ColumnsType<any>;
};
