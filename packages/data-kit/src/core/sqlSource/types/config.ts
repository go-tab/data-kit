/**
 * 核心配置数据结构：定义了组件（图表、表格、指标等）的外观和行为配置。
 */

import type { SqlSourceAlign, SqlSourceSortOrder } from './base';
import type {
    SqlSourceChartAggregateMethod,
    SqlSourceChartAxisConfig,
    SqlSourceChartHeaderPosition,
    SqlSourceChartHighlightConfig,
    SqlSourceChartLegendPlacement,
    SqlSourceChartOrientation,
    SqlSourceChartSelectorConfig,
    SqlSourceChartSeriesConfig,
    SqlSourceChartShellConfig,
    SqlSourceChartType,
} from './chart';
import type { SqlSourceExportFieldConfig, SqlSourceTableExportConfig } from './export';
import type {
    SqlSourceColumnConfig,
    SqlSourceColumnSelectedStyle,
    SqlSourceTableExcelConfig,
    SqlSourceTableFullscreenConfig,
    SqlSourceTableRowStyleRule,
} from './table';

export interface SqlSourceAntdTableConfig {
    emptyText?: string;
    tableLayout?: 'auto' | 'fixed';
    tableSize?: 'small' | 'middle' | 'large';
    pagination?:
        | false
        | {
              /** 受控页容量：antd mergeProps 以 props 压内部态，会锁死条数切换器；初值请用 defaultPageSize */
              pageSize?: number;
              defaultPageSize?: number;
              pageSizeOptions?: Array<number | string>;
              size?: 'small' | 'medium' | 'middle' | 'large';
              hideOnSinglePage?: boolean;
              /** antd6 允许传 SelectProps 定制切换器下拉 */
              showSizeChanger?: boolean | object;
          };
}

export interface SqlSourceVTableConfig {
    emptyText?: string;
    widthMode?: 'standard' | 'adaptive';
    heightMode?: 'standard' | 'autoHeight';
    frozenColCount?: number;
    frozenRowCount?: number;
    rightFrozenColCount?: number;
    bottomFrozenRowCount?: number;
    customMerges?: Array<Record<string, any>>;
    pagination?:
        | false
        | {
              enabled?: boolean;
              pageSize?: number;
              defaultPageSize?: number;
              pageSizeOptions?: Array<number | string>;
              showSizeChanger?: boolean;
              showQuickJumper?: boolean;
              hideOnSinglePage?: boolean;
              size?: 'default' | 'small';
              autoFitHeight?: boolean;
              minTableHeight?: number;
              maxTableHeight?: number;
              tableHeightPadding?: number;
              controlsHeight?: number;
          };
}

export interface SqlSourceConfigData {
    title?: string;
    titleParamFields?: string[];
    titleParamSeparator?: string;
    titleField?: string;
    valueField?: string;
    indicatorLayout?: 'percent' | 'numeric';
    indicatorContentAlign?: 'top' | 'bottom';
    valueFontSize?: number | string;
    unitFontSize?: number | string;
    /** 以下键归属 IndicatorDataSource 标准指标卡引擎（widgets 包 src/indicator），宿主 IndicatorCardV2 不消费 */
    /** 多行结果按配置挑行：{field, value} 匹配首行；缺省取 rows[0]（兼容历史指标语义） */
    rowFilter?: { field?: string; value?: string | number | boolean };
    unitField?: string;
    yoyField?: string;
    trendField?: string;
    yoyLabel?: string;
    labelFontSize?: number | string;
    cardBgColor?: string;
    labelColor?: string;
    valueColor?: string;
    unitColor?: string;
    yoyUpColor?: string;
    yoyDownColor?: string;
    sparkColor?: string;
    sparkWidth?: number;
    sparkHeight?: number;
    compareItemsField?: string;
    compareItemsShape?: {
        label?: string;
        value?: string;
        rate?: string;
    };
    compareItemsLayout?: {
        labelWidth?: number | string;
        valueWidth?: number | string;
        rateWidth?: number | string;
        labelAlign?: SqlSourceAlign;
        valueAlign?: SqlSourceAlign;
        rateAlign?: SqlSourceAlign;
        rowGap?: number | string;
        columnGap?: number | string;
        showRateArrow?: boolean;
    };
    defaultValue?: string | number | boolean;
    paramAliases?: Record<string, string>;
    paramDefaults?: Record<string, any>;
    autoSelectFirstRow?: boolean;
    defaultSelectedRow?: false | 'first';
    exportFields?: SqlSourceExportFieldConfig[];
    sharedExportFields?: SqlSourceExportFieldConfig[];
    instanceKey?: string;
    exportConfig?: SqlSourceTableExportConfig;
    exportCellFieldVariableName?: string;
    exportCellValueVariableName?: string;
    exportCellRowVariableName?: string;
    exportCellColVariableName?: string;
    exportCellRowDataVariableName?: string;
    baselineField?: string;
    compareField?: string;
    riskField?: string;
    directionField?: string;
    chartHeight?: number;
    chartWidth?: number | string;
    showChartTitle?: boolean;
    /** @deprecated 呈现壳键请写 shell.showExpandButton（或 fullscreen.enabled），顶层仅作历史兜底 */
    showExpandButton?: boolean;
    /** @deprecated 请写 shell.expandTitle（或 fullscreen.title） */
    expandTitle?: string;
    /** @deprecated 请写 shell.expandedChartHeight（或 fullscreen.height） */
    expandedChartHeight?: number | string;
    /** @deprecated 请写 shell.downloadImage；与 enableImageDownload 同义，读取序 shell→downloadImage→enableImageDownload */
    downloadImage?: boolean;
    /** @deprecated 请写 shell.downloadImage（或 downloadImage） */
    enableImageDownload?: boolean;
    /** @deprecated 请写 shell.imageFileName */
    imageFileName?: string;
    /** @deprecated 请写 shell.headerPosition */
    chartHeaderPosition?: SqlSourceChartHeaderPosition;
    /** @deprecated 请写 shell.headerWidth */
    chartHeaderWidth?: number | string;
    /** @deprecated 请写 shell.legendPlacement */
    legendPlacement?: SqlSourceChartLegendPlacement;
    chartType?: SqlSourceChartType;
    chartOrientation?: SqlSourceChartOrientation;
    xField?: string;
    nameField?: string;
    groupByField?: string;
    aggregateField?: string;
    aggregateMethod?: SqlSourceChartAggregateMethod;
    limit?: number;
    seriesName?: string;
    sortField?: string;
    sortOrder?: SqlSourceSortOrder;
    xAxisName?: string;
    yAxisName?: string;
    highlight?: SqlSourceChartHighlightConfig;
    selector?: SqlSourceChartSelectorConfig;
    seriesOption?: Record<string, any>;
    allowSeriesTypeOverride?: boolean;
    /** true 时系列数值 NULL/空保留为 null（ECharts 折线断点），不转 0；默认 false 维持旧行为。 */
    preserveNullValues?: boolean;
    series?: SqlSourceChartSeriesConfig[];
    grid?: Record<string, any>;
    xAxis?: SqlSourceChartAxisConfig;
    yAxis?: SqlSourceChartAxisConfig;
    legend?: Record<string, any>;
    tooltip?: Record<string, any>;
    /** 整图 textStyle（如 fontFamily）：配置驱动图表透传到 option 顶层 */
    textStyle?: Record<string, any>;
    dataZoom?: Record<string, any> | Array<Record<string, any>>;
    applyConfigAfterBuildOption?: boolean;
    rowKeyField?: string;
    scrollY?: number;
    autoWrapText?: boolean;
    /** @deprecated VTable 布局键请写 vtable.widthMode，顶层仅作历史兜底（resolveVTableLayoutConfig 统一读取序） */
    widthMode?: 'standard' | 'adaptive';
    /** @deprecated 请写 vtable.heightMode */
    heightMode?: 'standard' | 'autoHeight';
    /** @deprecated 请写 vtable.frozenColCount */
    frozenColCount?: number;
    /** @deprecated 请写 vtable.frozenRowCount */
    frozenRowCount?: number;
    /** @deprecated 请写 vtable.rightFrozenColCount */
    rightFrozenColCount?: number;
    /** @deprecated 请写 vtable.bottomFrozenRowCount */
    bottomFrozenRowCount?: number;
    minWidth?: number | string;
    maxWidth?: number | string;
    maxHeight?: number | string;
    tableHeight?: number | string;
    tableWidth?: number | string | null;
    tableAlign?: SqlSourceAlign;
    tableDefaultRowHeight?: number;
    tableDefaultHeaderRowHeight?: number;
    tableFontSize?: number;
    tableFontColor?: string;
    tableHeaderFontSize?: number;
    tableHeaderFontColor?: string;
    tableHeaderFontWeight?: string | number;
    tableHeaderBgColor?: string;
    tableBodyBgColor?: string;
    tableHoverBgColor?: string;
    cardHeaderBgColor?: string;
    selectedRowStyle?: SqlSourceColumnSelectedStyle;
    selectedRowStyleOverride?: SqlSourceColumnSelectedStyle;
    emptyText?: string;
    rowStyleRules?: SqlSourceTableRowStyleRule[];
    rowStyleRulesOverride?: SqlSourceTableRowStyleRule[];
    excel?: SqlSourceTableExcelConfig;
    fullscreen?: SqlSourceTableFullscreenConfig;
    tabsVariant?: 'line' | 'card' | 'editable-card';
    tabsCardStyle?: {
        borderRadius?: number | string;
        borderColor?: string;
        shadow?: string;
        bodyPadding?: number | string;
    };
    antdTable?: SqlSourceAntdTableConfig;
    vtable?: SqlSourceVTableConfig;
    /** 图表呈现壳命名空间（放大/下载/头部布局 UX 键），优先于顶层历史键 */
    shell?: SqlSourceChartShellConfig;
    sectionHeight?: number | string;
    sectionTitleFontSize?: number | string;
    sectionTitleColor?: string;
    sectionIconColor?: string;
    columns?: SqlSourceColumnConfig[];
}
