import {
    SqlSourceColumnConfig,
    runSqlSourceEvent,
    type DataSourceAdapters,
    type SqlSourceColumnCellStyleRule,
    type SqlSourceConfigData,
    type SqlSourceEventConfig,
    type SqlSourceTableRowStyleRule,
} from '@gobi/data-kit';
import { CopyOutlined } from '@ant-design/icons';
import { Button, Popover } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import React from 'react';
import { buildColumnFilterDropdown } from './ColumnFilterDropdown';
import {
    TEXT_OVERFLOW_TOOLTIP_ACTION_BACKGROUND,
    TEXT_OVERFLOW_TOOLTIP_ACTION_BORDER,
    TEXT_OVERFLOW_TOOLTIP_ACTION_COLOR,
    TEXT_OVERFLOW_TOOLTIP_BACKGROUND,
    TEXT_OVERFLOW_TOOLTIP_BORDER,
    TEXT_OVERFLOW_TOOLTIP_TEXT,
    normalizeTextOverflowTooltipConfig,
    setTextOverflowTooltipActionHoverStyle,
    stringifyCellValue,
    writeTextToClipboard,
} from '../textOverflowTooltip';

const DEFAULT_TABLE_COLUMN_WIDTH = 160;
type ExtendedSqlSourceColumnConfig = SqlSourceColumnConfig & {
    emptyText?: string;
    prefix?: string;
    suffix?: string;
    headerWrap?: boolean;
};

const formatterMap = {
    percent: (value: number) => `${value.toFixed(1)}%`,
    count: (value: number) => value.toLocaleString('zh-CN'),
    count2: (value: number) => value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    day: (value: number) => value.toFixed(1),
    delta: (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`,
    trendArrow: (value: number) => (value > 0 ? `↑${value}` : value < 0 ? `↓${Math.abs(value)}` : `${value}`),
    trendArrowPercent: (value: number) =>
        value > 0 ? `↑${value.toFixed(1)}%` : value < 0 ? `↓${Math.abs(value).toFixed(1)}%` : `${value.toFixed(1)}%`,
} satisfies Record<NonNullable<SqlSourceColumnConfig['formatter']>, (value: number) => string>;

const buildFieldFormatPreset = (fieldFormat: SqlSourceColumnConfig['fieldFormat']) => {
    if (!fieldFormat) {
        return undefined;
    }
    if (fieldFormat === 'toLocaleString') {
        return (value: number) => value.toLocaleString('zh-CN');
    }
    if (fieldFormat.type === 'toLocaleString') {
        const locale = fieldFormat.locale || 'zh-CN';
        const options: Intl.NumberFormatOptions = {};
        if (fieldFormat.minimumFractionDigits !== undefined)
            options.minimumFractionDigits = fieldFormat.minimumFractionDigits;
        if (fieldFormat.maximumFractionDigits !== undefined)
            options.maximumFractionDigits = fieldFormat.maximumFractionDigits;
        return (value: number) => value.toLocaleString(locale, options);
    }
    return undefined;
};

const resolveNumericValue = (value: unknown) => {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : undefined;
    }
    if (typeof value !== 'string') {
        return undefined;
    }
    const normalized = value.trim().replace(/,/g, '');
    if (!normalized) {
        return undefined;
    }
    const numericText = normalized.endsWith('%') ? normalized.slice(0, -1) : normalized;
    const numericValue = Number.parseFloat(numericText);
    return Number.isFinite(numericValue) ? numericValue : undefined;
};

export const buildColumnDisplayValue = (config: ExtendedSqlSourceColumnConfig, rawValue: unknown) => {
    if (rawValue === null || rawValue === undefined || (typeof rawValue === 'string' && rawValue.trim() === '')) {
        return config.emptyText ?? '';
    }
    const numericValue = resolveNumericValue(rawValue);
    const fieldFormat = buildFieldFormatPreset(config.fieldFormat);
    let displayValue: unknown = rawValue;
    if (fieldFormat && numericValue !== undefined) {
        displayValue = fieldFormat(numericValue);
    } else if (config.formatter) {
        const formatter = formatterMap[config.formatter];
        if (formatter && numericValue !== undefined) {
            displayValue = formatter(numericValue);
        }
    }
    return `${config.prefix ?? ''}${String(displayValue ?? '')}${config.suffix ?? ''}`;
};

const buildTextOverflowTooltipCell = (config: ExtendedSqlSourceColumnConfig, rawValue: unknown) => {
    const displayValue = buildColumnDisplayValue(config, rawValue);
    const tooltipConfig = normalizeTextOverflowTooltipConfig(config.textOverflowTooltip);
    if (!tooltipConfig || !displayValue) {
        return displayValue;
    }

    const copyText = tooltipConfig.copyValue === 'raw' ? stringifyCellValue(rawValue) : displayValue;
    const maxWidth = tooltipConfig.maxWidth;
    const content = React.createElement(
        'div',
        {
            style: {
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                maxWidth,
            },
        },
        React.createElement(
            'div',
            {
                style: {
                    flex: 1,
                    minWidth: 0,
                    color: TEXT_OVERFLOW_TOOLTIP_TEXT,
                    fontSize: 14,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    lineHeight: 1.6,
                },
            },
            displayValue,
        ),
        tooltipConfig.copyable
            ? React.createElement(Button, {
                  type: 'text',
                  size: 'small',
                  icon: React.createElement(CopyOutlined),
                  title: '复制',
                  style: {
                      color: TEXT_OVERFLOW_TOOLTIP_ACTION_COLOR,
                      background: TEXT_OVERFLOW_TOOLTIP_ACTION_BACKGROUND,
                      border: TEXT_OVERFLOW_TOOLTIP_ACTION_BORDER,
                      borderRadius: 5,
                      transition: 'background 140ms ease-out, border-color 140ms ease-out',
                  },
                  onMouseEnter: (event: React.MouseEvent<HTMLElement>) => {
                      setTextOverflowTooltipActionHoverStyle(event.currentTarget as HTMLElement, true);
                  },
                  onMouseLeave: (event: React.MouseEvent<HTMLElement>) => {
                      setTextOverflowTooltipActionHoverStyle(event.currentTarget as HTMLElement, false);
                  },
                  onClick: (event: React.MouseEvent<HTMLElement>) => {
                      event.stopPropagation();
                      void writeTextToClipboard(copyText);
                  },
              })
            : null,
    );

    return React.createElement(
        Popover,
        {
            color: TEXT_OVERFLOW_TOOLTIP_BACKGROUND,
            content,
            mouseEnterDelay: tooltipConfig.showDelay / 1000,
            mouseLeaveDelay: tooltipConfig.hideDelay / 1000,
            overlayInnerStyle: {
                background: TEXT_OVERFLOW_TOOLTIP_BACKGROUND,
                border: TEXT_OVERFLOW_TOOLTIP_BORDER,
                borderRadius: 5,
                boxShadow: '0 12px 32px rgba(15, 23, 42, 0.28)',
            },
            placement: tooltipConfig.placement,
            trigger: 'hover',
        },
        React.createElement(
            'span',
            {
                style: {
                    display: 'inline-block',
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    verticalAlign: 'bottom',
                    whiteSpace: config.ellipsis === false ? undefined : 'nowrap',
                    cursor: 'default',
                },
            },
            displayValue,
        ),
    );
};

const getColumnKey = (column: ColumnsType<any>[number]) => {
    if ('dataIndex' in column && column.dataIndex) return String(column.dataIndex);
    if ('key' in column && column.key) return String(column.key);
    return '';
};

const getConfigDataIndex = (config: SqlSourceColumnConfig) => config.dataIndex || config.key;

const normalizeComparableValue = (value: unknown) => {
    if (value === null || value === undefined) {
        return '';
    }
    return String(value).trim();
};

const compareNumberLike = (left: unknown, right: unknown) => {
    const leftNumber = resolveNumericValue(left);
    const rightNumber = resolveNumericValue(right);
    if (leftNumber !== undefined && rightNumber !== undefined) {
        return leftNumber - rightNumber;
    }
    return normalizeComparableValue(left).localeCompare(normalizeComparableValue(right), 'zh-CN', { numeric: true });
};

const compareStringLike = (left: unknown, right: unknown) =>
    normalizeComparableValue(left).localeCompare(normalizeComparableValue(right), 'zh-CN', { numeric: true });

const resolveColumnSorter = (config: SqlSourceColumnConfig) => {
    if (!config.sorter) {
        return undefined;
    }
    if (config.sorter === true) {
        return true;
    }
    const dataIndex = getConfigDataIndex(config);
    const compareMode = typeof config.sorter === 'object' ? config.sorter.compare : config.sorter;
    if (!compareMode) {
        return typeof config.sorter === 'object' && typeof config.sorter.multiple === 'number'
            ? { multiple: config.sorter.multiple }
            : undefined;
    }
    const compare = compareMode === 'string' ? compareStringLike : compareNumberLike;
    const sorter = (left: Record<string, unknown>, right: Record<string, unknown>) =>
        compare(left?.[dataIndex], right?.[dataIndex]);
    if (typeof config.sorter === 'object' && typeof config.sorter.multiple === 'number') {
        return {
            compare: sorter,
            multiple: config.sorter.multiple,
        };
    }
    return sorter;
};

const buildFilterText = (config: ExtendedSqlSourceColumnConfig, value: unknown) => {
    const displayValue = buildColumnDisplayValue(config, value);
    return String(displayValue || config.emptyText || '');
};

const resolveColumnFilters = (config: ExtendedSqlSourceColumnConfig, rows: Array<Record<string, unknown>>) => {
    if (Array.isArray(config.filters)) {
        return config.filters.map((option) => ({
            ...option,
            text: String(option.text),
            value: String(option.value),
            children: Array.isArray(option.children)
                ? option.children.map((child) => ({ ...child, text: String(child.text), value: String(child.value) }))
                : undefined,
        }));
    }

    const filterConfig = config.filter;
    if (!filterConfig) {
        return undefined;
    }
    if (typeof filterConfig === 'object' && filterConfig.enabled === false) {
        return undefined;
    }
    if (typeof filterConfig === 'object' && filterConfig.mode === 'manual' && Array.isArray(filterConfig.options)) {
        return filterConfig.options.map((option) => ({ text: String(option.text), value: String(option.value) }));
    }

    const dataIndex = getConfigDataIndex(config);
    const values = new Map<string, string>();
    for (const row of rows) {
        const rawValue = row?.[dataIndex];
        const value = normalizeComparableValue(rawValue);
        if (!value || values.has(value)) {
            continue;
        }
        values.set(value, buildFilterText(config, rawValue));
    }

    return Array.from(values.entries())
        .sort((left, right) => left[1].localeCompare(right[1], 'zh-CN', { numeric: true }))
        .map(([value, text]) => ({ text, value }));
};

const resolveFilterSearch = (config: ExtendedSqlSourceColumnConfig) =>
    typeof config.filterSearch === 'boolean'
        ? config.filterSearch
        : typeof config.filter === 'object'
          ? config.filter.search !== false
          : undefined;

const resolveFilterMultiple = (config: ExtendedSqlSourceColumnConfig) =>
    typeof config.filterMultiple === 'boolean'
        ? config.filterMultiple
        : typeof config.filter === 'object'
          ? config.filter.multiple !== false
          : undefined;

const buildFilterPredicate = (config: ExtendedSqlSourceColumnConfig) => {
    if (!config.filter && !Array.isArray(config.filters)) {
        return undefined;
    }
    const dataIndex = getConfigDataIndex(config);
    return (value: boolean | React.Key, record: Record<string, unknown>) =>
        normalizeComparableValue(record?.[dataIndex]) === normalizeComparableValue(value);
};

const buildTableFilterDropdown = (
    config: ExtendedSqlSourceColumnConfig,
    filters?: ReturnType<typeof resolveColumnFilters>,
) => {
    if (!filters?.length) {
        return undefined;
    }
    const filterConfig = typeof config.filter === 'object' ? (config.filter as Record<string, unknown>) : undefined;
    if ((config as unknown as Record<string, unknown>).filterDropdown === false || filterConfig?.dropdown === false) {
        return undefined;
    }
    return buildColumnFilterDropdown(filters, resolveFilterMultiple(config) !== false);
};

const buildCssStyle = (
    style?: SqlSourceColumnConfig['style'] | SqlSourceColumnCellStyleRule['style'],
): React.CSSProperties | undefined => {
    if (!style) {
        return undefined;
    }
    const resolvedStyle: React.CSSProperties = {
        ...(style.bgColor ? { background: style.bgColor } : {}),
        ...(style.color ? { color: style.color } : {}),
        ...(style.fontSize ? { fontSize: style.fontSize } : {}),
        ...(style.fontWeight ? { fontWeight: style.fontWeight } : {}),
    };
    return Object.keys(resolvedStyle).length ? resolvedStyle : undefined;
};

const compareCellRuleValue = (left: unknown, right: unknown) => {
    const leftNumber = resolveNumericValue(left);
    const rightNumber = resolveNumericValue(right);
    if (leftNumber !== undefined && rightNumber !== undefined) {
        return leftNumber - rightNumber;
    }
    return normalizeComparableValue(left).localeCompare(normalizeComparableValue(right), 'zh-CN', { numeric: true });
};

const isEqualCellRuleValue = (left: unknown, right: unknown) => {
    const leftNumber = resolveNumericValue(left);
    const rightNumber = resolveNumericValue(right);
    if (leftNumber !== undefined && rightNumber !== undefined) {
        return leftNumber === rightNumber;
    }
    return normalizeComparableValue(left) === normalizeComparableValue(right);
};

const matchCellStyleRule = (rule: SqlSourceColumnCellStyleRule, value: unknown) => {
    switch (rule.operator) {
        case 'eq':
            return isEqualCellRuleValue(value, rule.value);
        case 'neq':
            return !isEqualCellRuleValue(value, rule.value);
        case 'gt':
            return compareCellRuleValue(value, rule.value) > 0;
        case 'lt':
            return compareCellRuleValue(value, rule.value) < 0;
        case 'gte':
            return compareCellRuleValue(value, rule.value) >= 0;
        case 'lte':
            return compareCellRuleValue(value, rule.value) <= 0;
        default:
            return false;
    }
};

const resolveColumnCellStyle = (
    config: ExtendedSqlSourceColumnConfig,
    value: unknown,
): React.CSSProperties | undefined => {
    const baseStyle = buildCssStyle(config.style);
    const matchedRule = Array.isArray(config.cellStyleRules)
        ? config.cellStyleRules.find((rule) => rule?.operator && matchCellStyleRule(rule, value))
        : undefined;
    const ruleStyle = buildCssStyle(matchedRule?.style);

    if (!baseStyle && !ruleStyle) {
        return undefined;
    }
    return {
        ...baseStyle,
        ...ruleStyle,
    };
};

const buildColumnOnCell = (config: ExtendedSqlSourceColumnConfig, baseColumn?: ColumnsType<any>[number]) => {
    const baseOnCell = baseColumn && 'onCell' in baseColumn ? (baseColumn as any).onCell : undefined;
    const hasCellStyle =
        Boolean(config.style) || (Array.isArray(config.cellStyleRules) && config.cellStyleRules.length > 0);

    if (!baseOnCell && !hasCellStyle) {
        return undefined;
    }

    const dataIndex = getConfigDataIndex(config);
    return (record: Record<string, unknown>, rowIndex?: number) => {
        const baseProps = baseOnCell ? baseOnCell(record, rowIndex) || {} : {};
        const style = resolveColumnCellStyle(config, record?.[dataIndex]);
        if (!style) {
            return baseProps;
        }
        return {
            ...baseProps,
            style: {
                ...baseProps.style,
                ...style,
            },
        };
    };
};

const resolveColumnWidth = (column: ColumnsType<any>[number], config?: SqlSourceColumnConfig) => {
    if (typeof config?.width === 'number' && Number.isFinite(config.width)) {
        return config.width;
    }
    if (typeof column.width === 'number' && Number.isFinite(column.width)) {
        return column.width;
    }
    return DEFAULT_TABLE_COLUMN_WIDTH;
};

const resolveTitleNode = (column: ColumnsType<any>[number], config: ExtendedSqlSourceColumnConfig) => {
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

export const applyTableColumnConfig = (
    columns: ColumnsType<any>,
    configColumns?: SqlSourceColumnConfig[],
    rows: Array<Record<string, unknown>> = [],
) => {
    if (!configColumns?.length) return columns;

    const baseColumnMap = new Map(columns.map((column) => [getColumnKey(column), column]));

    return (configColumns as ExtendedSqlSourceColumnConfig[])
        .filter((config) => config.visible !== false)
        .map((config) => {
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
                    onCell: buildColumnOnCell(config),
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
                onCell: buildColumnOnCell(config, baseColumn) ?? (baseColumn as any).onCell,
                render: baseRender ? baseRender : (value: unknown) => buildTextOverflowTooltipCell(config, value),
            };
        })
        .filter(Boolean) as ColumnsType<any>;
};

const normalizeRuleValue = (value: unknown) => String(value ?? '').trim();

const matchRowStyleRule = (rule: SqlSourceTableRowStyleRule, record: Record<string, unknown>) => {
    const currentValue = normalizeRuleValue(record?.[rule.field]);
    const targetValue = normalizeRuleValue(rule.value);

    switch (rule.operator) {
        case 'eq':
            return currentValue === targetValue;
        case 'neq':
            return currentValue !== targetValue;
        case 'includes':
            return currentValue.includes(targetValue);
        case 'startsWith':
            return currentValue.startsWith(targetValue);
        case 'endsWith':
            return currentValue.endsWith(targetValue);
        default:
            return false;
    }
};

export const resolveAntdTableRowStyle = (
    record: Record<string, unknown>,
    tableConfig?: SqlSourceConfigData,
): React.CSSProperties | undefined => {
    const rowStyleRules = Array.isArray(tableConfig?.rowStyleRulesOverride)
        ? tableConfig.rowStyleRulesOverride
        : tableConfig?.rowStyleRules;
    if (!Array.isArray(rowStyleRules) || rowStyleRules.length === 0) {
        return undefined;
    }

    for (const rule of rowStyleRules) {
        if (!rule?.field || !rule?.operator || !matchRowStyleRule(rule, record)) {
            continue;
        }

        const style = rule.style || {};
        return {
            ...(style.bgColor ? { background: style.bgColor } : {}),
            ...(style.color ? { color: style.color } : {}),
            ...(style.fontSize ? { fontSize: style.fontSize } : {}),
            ...(style.fontWeight ? { fontWeight: style.fontWeight } : {}),
        };
    }

    return undefined;
};

export const triggerTableRowEvent = (
    event: SqlSourceEventConfig | undefined,
    record: Record<string, unknown>,
    params: Record<string, any>,
    adapters: DataSourceAdapters,
) => runSqlSourceEvent(event, { kind: 'table', phase: 'click', payload: record, params }, adapters);
