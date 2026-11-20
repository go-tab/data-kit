/**
 * 图表相关的类型定义：包含图表类型、坐标轴、高亮配置等。
 */

export type SqlSourceChartSeriesType = 'line' | 'bar';
export type SqlSourceChartType = 'line' | 'bar' | 'pie';
export type SqlSourceChartAxisConfig = Record<string, any> | Array<Record<string, any>>;
export type SqlSourceChartHeaderPosition = 'top' | 'right' | 'hidden';
export type SqlSourceChartLegendPlacement = 'chart' | 'right' | 'hidden';
export type SqlSourceChartOrientation = 'vertical' | 'horizontal';
export type SqlSourceChartAggregateMethod = 'sum';
export type SqlSourceChartSelectorLayout = 'pill';

export interface SqlSourceChartHighlightConfig {
    field?: string;
    paramField?: string;
    value?: string | number | boolean;
    seriesField?: string;
    color?: string;
    defaultColor?: string;
    borderColor?: string;
    borderWidth?: number;
    symbolSize?: number;
    opacity?: number;
}

export interface SqlSourceChartSeriesConfig {
    field: string;
    name?: string;
    type?: SqlSourceChartSeriesType;
    labelField?: string;
    labelValueField?: string;
    labelColorField?: string;
    labelColorRule?: {
        positive?: string;
        negative?: string;
        zero?: string;
    };
    color?: string;
    /** per-item 着色阈值规则：按数组顺序首命中生效；不带 gte 的规则为兜底色。
        优先于 color 简写；highlight 仍最高优先。 */
    colorRule?: Array<{ gte?: number; color: string }>;
    /** 值缺失（null 断点）时的着色；未配时缺失项不着色 */
    nullColor?: string;
    stack?: string;
    yAxisIndex?: number;
    smooth?: boolean;
    area?: boolean;
    areaOpacity?: number;
    barWidth?: number | string;
    showSymbol?: boolean;
    symbol?: string;
    option?: Record<string, any>;
}

export interface SqlSourceChartSelectorConfig {
    field: string;
    valueField?: string;
    labelField?: string;
    defaultValue?: string;
    layout?: SqlSourceChartSelectorLayout;
}

/** 图表呈现壳命名空间：放大/下载按钮与头部布局等 UX 壳键，与图表语义键分离。
    读取序 shell.* → fullscreen.*（放大壳历史命名空间）→ 顶层历史键（deprecated），
    统一由 resolveChartShellConfig 解析。 */
export interface SqlSourceChartShellConfig {
    showExpandButton?: boolean;
    expandButtonText?: string;
    expandTitle?: string;
    expandedChartHeight?: number | string;
    expandedWidth?: number | string;
    downloadImage?: boolean;
    imageFileName?: string;
    headerPosition?: SqlSourceChartHeaderPosition;
    headerWidth?: number | string;
    legendPlacement?: SqlSourceChartLegendPlacement;
}
