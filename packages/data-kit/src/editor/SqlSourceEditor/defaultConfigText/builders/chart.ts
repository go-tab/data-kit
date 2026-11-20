import type { SqlSourceConfigData } from '../../../../core/sqlSource';
import { buildCommentBlock, formatJsonValue, DOC_LINKS } from '../utils';

export const buildRichChartConfigText = (config: SqlSourceConfigData = {}) => {
    const series =
        Array.isArray(config.series) && config.series.length > 0
            ? config.series
            : [
                  {
                      field: 'value',
                      name: 'Series 1',
                      type: 'line',
                      color: '#5b8ff9',
                  },
              ];
    const chartType = config.chartType ?? (series[0]?.type || 'line');
    const chartWidth = config.chartWidth ?? null;
    const showChartTitle = config.showChartTitle ?? true;
    const chartHeaderPosition = config.chartHeaderPosition ?? 'top';
    const chartHeaderWidth = config.chartHeaderWidth ?? 112;
    const showExpandButton = config.showExpandButton ?? false;
    const downloadImage = config.downloadImage ?? false;
    const imageFileName = config.imageFileName ?? '';
    const legendPlacement = config.legendPlacement ?? 'chart';
    const chartOrientation = config.chartOrientation ?? 'vertical';
    const titleParamFields = config.titleParamFields ?? [];
    const titleParamSeparator = config.titleParamSeparator ?? ' - ';
    const nameField = config.nameField ?? config.xField ?? 'name';
    const valueField = config.valueField ?? series[0]?.field ?? 'value';
    const groupByField = config.groupByField ?? null;
    const aggregateField = config.aggregateField ?? null;
    const aggregateMethod = config.aggregateMethod ?? 'sum';
    const limit = config.limit ?? null;
    const seriesName = config.seriesName ?? series[0]?.name ?? 'Series 1';
    const sortField = config.sortField ?? null;
    const sortOrder = config.sortOrder ?? 'asc';
    const highlight =
        config.highlight ?? {
            field: 'quarter_key',
            paramField: 'quarter_key',
            color: '#2453a6',
            defaultColor: '#b8ddd1',
        };
    const selector = config.selector ?? null;
    const seriesOption = config.seriesOption ?? {};

    return `{
${buildCommentBlock([
    '图表配置说明：',
    '1. title / chartHeight / chartType / xField / nameField / valueField / series / seriesOption 是项目封装字段。',
    '2. chartType + valueField (+ nameField) 可以直接把 SQL 结果渲染成单系列 line / bar / pie。',
    '3. 如果写了 series 数组，最终图形优先看 series[i].type；只改 chartType，不会自动改写已存在的 series[i].type。',
    '4. 想把当前图改成折线或柱状，有两种纯配置方法：',
    '4.1 最简单：删掉 series，只保留 chartType + valueField (+ seriesName)。',
    '4.2 多系列：保留 series，但把每个需要切换的 series[i].type 都改掉。',
    '5. allowSeriesTypeOverride 主要影响“先有现成 option，再套 config”的场景；对当前这种纯配置图表，是否显示柱/线优先还是看 series[i].type。',
    '6. highlight.field + highlight.paramField 可用于“当前季度”“当前月份”“当前周”等当前节点高亮。',
    '7. legendPlacement 当前只支持 chart / right / hidden；写成 bar 这类值不会得到你想要的效果。',
    '8. chartType 当前只支持 line / bar / pie；series[i].type 当前只支持 line / bar。',
    '9. legend / tooltip / grid / xAxis / yAxis 会透传到 ECharts option。',
    '10. selector 可为图表顶部增加一个轻量按钮切换条，适合少量工厂/部门等单选切换。',
    '11. 如果某个系列需要直接显示别的字段文案，可给该系列配置 labelField，例如差值标签字段。',
    '12. 如果标签颜色直接来自数据行，可给该系列配置 labelColorField。',
    '13. 如果标签颜色希望按正负值自动判断，可给该系列配置 labelValueField + labelColorRule。',
    '14. preserveNullValues 设为 true 时，SQL 结果里的 NULL/空值保留为折线断点（不绘制），不会转成 0 拉低折线。',
    '15. 呈现壳键（放大/下载/标题区布局）推荐写 shell.* 命名空间（如 shell.showExpandButton / shell.downloadImage / shell.headerPosition）；模板里的顶层历史键与 fullscreen.* 仍兼容，读取序 shell.* → fullscreen.* → 顶层。',
    `16. ECharts 配置总览：${DOC_LINKS.echartsOption}`,
    `17. 坐标轴：${DOC_LINKS.echartsAxis}`,
    `18. 图例：${DOC_LINKS.echartsLegend}`,
])}
  // 固定图表标题。留空时沿用外层组件标题。
  "title": ${JSON.stringify(config.title ?? '')},
  // 图表高度，单位 px。
  "chartHeight": ${JSON.stringify(config.chartHeight ?? 260)},
  // 图表宽度。null 表示跟随容器。
  "chartWidth": ${JSON.stringify(chartWidth)},
  // 标题区位置。支持 top / right / hidden。
  "chartHeaderPosition": ${JSON.stringify(chartHeaderPosition)},
  // 标题区宽度，仅在 chartHeaderPosition="right" 时明显生效。
  "chartHeaderWidth": ${JSON.stringify(chartHeaderWidth)},
  // 是否显示图表内部 ECharts title。设为 false 时只保留组件头/弹窗标题。
  "showChartTitle": ${JSON.stringify(showChartTitle)},
  // 是否显示放大查看按钮。
  "showExpandButton": ${JSON.stringify(showExpandButton)},
  // 放大弹窗配置。
  "fullscreen": ${formatJsonValue(config.fullscreen ?? { enabled: false, buttonText: '放大查看' })},
  // 是否显示下载 PNG 图像按钮。
  "downloadImage": ${JSON.stringify(downloadImage)},
  // 下载 PNG 文件名。留空时使用 title。
  "imageFileName": ${JSON.stringify(imageFileName)},
  // 图例放置位置。当前只支持 chart / right / hidden。
  "legendPlacement": ${JSON.stringify(legendPlacement)},
  // 基础图形类型。只有未写 series，或对应 series 未写 type 时，chartType 才直接决定图形。
  "chartType": ${JSON.stringify(chartType)},
  // 类目轴字段。
  "xField": ${JSON.stringify(config.xField ?? 'month_label')},
  // 分类名字段。pie / legend / tooltip 等场景会用到。
  "nameField": ${JSON.stringify(nameField)},
  // 单系列默认数值字段。
  "valueField": ${JSON.stringify(valueField)},
  // 单系列默认名称。
  "seriesName": ${JSON.stringify(seriesName)},
  // 排序字段。
  "sortField": ${JSON.stringify(sortField)},
  // 排序方向。支持 asc / desc。
  "sortOrder": ${JSON.stringify(sortOrder)},
  // X 轴名称。
  "xAxisName": ${JSON.stringify(config.xAxisName ?? '月份')},
  // Y 轴名称。
  "yAxisName": ${JSON.stringify(config.yAxisName ?? '指标值')},
  // 只在“基于已有 option 再叠加 config”的场景里，控制 series.type 是否覆盖现有类型。
  "allowSeriesTypeOverride": ${JSON.stringify(config.allowSeriesTypeOverride ?? false)},
  // true 时 NULL/空值保留为折线断点，不转 0（适合执行率等“无数据不伪造”的指标）。
  "preserveNullValues": ${JSON.stringify(config.preserveNullValues ?? false)},
  // 当前节点高亮配置。
  "highlight": ${formatJsonValue(highlight)},
  // 可选的顶部按钮切换配置。适合少量工厂/部门等单选场景；留空则不显示。
  "selector": ${formatJsonValue(selector)},
  // ECharts legend 配置。
  "legend": ${formatJsonValue(config.legend ?? { bottom: 0 })},
  // ECharts tooltip 配置。
  "tooltip": ${formatJsonValue(config.tooltip ?? { trigger: chartType === 'pie' ? 'item' : 'axis' })},
  "dataZoom": ${formatJsonValue(config.dataZoom ?? [])},
  // ECharts grid 配置。
  "grid": ${formatJsonValue(config.grid ?? { left: 48, right: 20, bottom: 56 })},
  // ECharts xAxis 配置。
  "xAxis": ${formatJsonValue(config.xAxis ?? {})},
  // ECharts yAxis 配置。
  "yAxis": ${formatJsonValue(config.yAxis ?? { min: 0 })},
  // 批量附加到每个 series 的公共 option。
  "seriesOption": ${formatJsonValue(seriesOption)},
  // 多系列配置。只要这里写了 type，就优先按这里渲染。
  "series": ${formatJsonValue(series)},
  // Datasource-level default para values.
  "paramDefaults": ${formatJsonValue(config.paramDefaults ?? {})},
  // Datasource-level legacy para aliases, for example { "factory": "factory_code" }.
  "paramAliases": ${formatJsonValue(config.paramAliases ?? {})}
}`;
};
