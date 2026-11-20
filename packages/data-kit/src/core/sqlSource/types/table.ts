/**
 * 表格相关的类型定义：包含列格式、样式、单元格类型及迷你图配置。
 */

import type { SqlSourceAlign } from './base';

export type SqlSourceColumnFormatter =
    | 'percent'
    | 'count'
    | 'count2'
    | 'day'
    | 'delta'
    | 'trendArrow'
    | 'trendArrowPercent';
/**
 * 单元格渲染类型：text/sparkline 为通用表格原有能力；
 * tag/percent/progress/pair 为看板表格渲染注册表（状态标签/阈值变色百分比/
 * 进度条/主值+次值双列），由各看板 resolver 映射到自己的渲染器，
 * 未识别的类型按 text 兜底，不影响旧消费方。
 */
export type SqlSourceColumnCellType = 'text' | 'sparkline' | 'tag' | 'percent' | 'progress' | 'pair';
export type SqlSourceColumnThemeToken = 'accent' | 'accentText' | 'accentSoftStrong' | 'panelBackground' | 'textMain';
export type SqlSourceColumnFieldFormatPreset = 'toLocaleString';

export interface SqlSourceColumnFieldFormatConfig {
    type: 'toLocaleString';
    locale?: string;
    minimumFractionDigits?: number;
    maximumFractionDigits?: number;
}

export type SqlSourceColumnFieldFormat =
    | SqlSourceColumnFieldFormatPreset
    | SqlSourceColumnFieldFormatConfig;

export interface SqlSourceColumnSelectedStyle {
    bgColor?: string;
    bgColorToken?: SqlSourceColumnThemeToken;
    color?: string;
    colorToken?: SqlSourceColumnThemeToken;
    fontWeight?: string | number;
}

export interface SqlSourceColumnSparklineConfig {
    type?: 'line';
    xField?: string;
    yField?: string;
    smooth?: boolean;
    pointShowRule?: string;
    lineColor?: string;
    lineColorToken?: SqlSourceColumnThemeToken;
    lineWidth?: number;
}

export interface SqlSourceColumnCellStyleRule {
    operator: 'eq' | 'neq' | 'gt' | 'lt' | 'gte' | 'lte';
    value: string | number;
    style: {
        bgColor?: string;
        color?: string;
        fontSize?: number;
        fontWeight?: string | number;
    };
}

export interface SqlSourceColumnFilterOption {
    text: string | number;
    value: string | number | boolean;
    children?: SqlSourceColumnFilterOption[];
}

export interface SqlSourceColumnFilterConfig {
    enabled?: boolean;
    dropdown?: boolean;
    mode?: 'auto' | 'manual';
    options?: SqlSourceColumnFilterOption[];
    multiple?: boolean;
    search?: boolean;
}

export interface SqlSourceColumnSorterConfig {
    compare?: 'number' | 'string';
    multiple?: number;
}

export type SqlSourceColumnSortOrder = 'ascend' | 'descend' | null;

export interface SqlSourceColumnTextOverflowTooltipConfig {
    enabled?: boolean;
    copyable?: boolean;
    placement?: 'top' | 'topLeft' | 'topRight' | 'bottom' | 'bottomLeft' | 'bottomRight' | 'left' | 'right';
    maxWidth?: number | string;
    copyValue?: 'display' | 'raw';
    showDelay?: number;
    hideDelay?: number;
    fadeDuration?: number;
    tooltipTheme?: 'dark' | 'light' | 'gray';
    bgColor?: string;
    color?: string;
    borderColor?: string;
    copyIconColor?: string;
}

export interface SqlSourceTableRowStyleRule {
    field: string;
    operator: 'eq' | 'neq' | 'includes' | 'startsWith' | 'endsWith';
    value: string | number;
    style: {
        bgColor?: string;
        color?: string;
        fontSize?: number;
        fontWeight?: string | number;
    };
}

export interface SqlSourceTableExcelConfig {
    enabled?: boolean;
    fileName?: string;
    sheetName?: string;
    buttonText?: string;
    exportDisplayValues?: boolean;
}

export interface SqlSourceTableFullscreenConfig {
    enabled?: boolean;
    buttonText?: string;
    title?: string;
    width?: number | string;
    height?: number | string;
    fontSize?: number;
    rowHeight?: number;
}

export interface SqlSourceColumnConfig {
    key: string;
    dataIndex?: string;
    title?: string;
    width?: number;
    minWidth?: number | string;
    maxWidth?: number | string;
    align?: SqlSourceAlign;
    headerAlign?: SqlSourceAlign;
    visible?: boolean;
    ellipsis?: boolean;
    exportField?: boolean;
    sharedExportField?: boolean;
    formatter?: SqlSourceColumnFormatter;
    fieldFormat?: SqlSourceColumnFieldFormat;
    sorter?: boolean | 'number' | 'string' | SqlSourceColumnSorterConfig;
    filters?: SqlSourceColumnFilterOption[];
    filterMode?: 'menu' | 'tree';
    filterSearch?: boolean;
    filterMultiple?: boolean;
    defaultFilteredValue?: Array<string | number | boolean>;
    filteredValue?: Array<string | number | boolean> | null;
    filterResetToDefaultFilteredValue?: boolean;
    filter?: boolean | SqlSourceColumnFilterConfig;
    textOverflowTooltip?: boolean | SqlSourceColumnTextOverflowTooltipConfig;
    defaultSortOrder?: SqlSourceColumnSortOrder;
    sortDirections?: Array<Exclude<SqlSourceColumnSortOrder, null>>;
    showSorterTooltip?: boolean | Record<string, unknown>;
    emptyText?: string;
    prefix?: string;
    suffix?: string;
    headerWrap?: boolean;
    cellType?: SqlSourceColumnCellType;
    /** cellType='pair' 时的次值字段（如「实际 / 目标」的目标列）；缺省只渲染主值 */
    subField?: string;
    sparklineSpec?: SqlSourceColumnSparklineConfig;
    selectedStyle?: SqlSourceColumnSelectedStyle;
    style?: {
        bgColor?: string;
        color?: string;
        fontSize?: number;
        fontWeight?: string | number;
    };
    headerStyle?: {
        bgColor?: string;
        color?: string;
        fontSize?: number;
        fontWeight?: string | number;
        whiteSpace?: 'normal' | 'nowrap';
        wordBreak?: 'break-all' | 'break-word' | 'normal';
        lineHeight?: number | string;
    };
    cellStyleRules?: SqlSourceColumnCellStyleRule[];
    mergeCell?: boolean;
    columns?: SqlSourceColumnConfig[];
    /** @deprecated 列分组子列请写 columns（契约主键），children 仅作历史别名兜底（resolveColumnChildren 统一读取序） */
    children?: SqlSourceColumnConfig[];
    hideColumnsSubHeader?: boolean;
}
