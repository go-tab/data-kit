import type { SqlSourceConfigData } from '@go-tab/data-kit';

/**
 * IndicatorDataSource 引擎的配置模板（编辑器「展示配置」页签）。
 * 与宿主 IndicatorCardV2 的旧 indicator 模板相互独立：这里登记的是新引擎消费的键。
 * 视觉键兜底浅色；深色板由 defaultMeta.config 给默认值（表格同款教训）。
 */
export const buildIndicatorCardConfigText = (config: SqlSourceConfigData = {}) => {
    const title = config.title ?? '';
    const rowFilter = config.rowFilter ?? null;
    const titleField = config.titleField ?? 'indicator_title';
    const valueField = config.valueField ?? 'indicator_value';
    const unitField = config.unitField ?? 'indicator_unit';
    const yoyField = config.yoyField ?? 'indicator_yoy';
    const yoyLabel = config.yoyLabel ?? '同比';
    const trendField = config.trendField ?? 'indicator_trend';
    const cardBgColor = config.cardBgColor ?? '#ffffff';
    const labelColor = config.labelColor ?? '#6b7280';
    const valueColor = config.valueColor ?? '#111827';
    const unitColor = config.unitColor ?? '#6b7280';
    const yoyUpColor = config.yoyUpColor ?? '#16a34a';
    const yoyDownColor = config.yoyDownColor ?? '#dc2626';
    const sparkColor = config.sparkColor ?? '#2f54eb';
    const labelFontSize = config.labelFontSize ?? 12;
    const valueFontSize = config.valueFontSize ?? 26;
    const unitFontSize = config.unitFontSize ?? 12;
    const sparkWidth = config.sparkWidth ?? 74;
    const sparkHeight = config.sparkHeight ?? 26;
    const emptyText = config.emptyText ?? '暂无数据';

    return `{
  // ===== IndicatorDataSource 标准指标卡引擎配置 =====
  // 1. 这里写的是“字段映射 + 视觉”，不是 SQL 本身；改 SQL 请去“数据”页签。
  // 2. 标题优先级：title > titleField 对应列 > 数据源名称。
  // 3. rowFilter：多行结果按 {field, value} 挑行；null 表示取第一行。未命中显示空态，不回退首行。
  // 4. yoyField 数值渲染 ▲/▼ 百分比（正=涨色，负=跌色）；占位值（如 99.99）如实展示。
  // 5. trendField 支持 JSON 数组字符串（如 "[1,2,3]"）或数组，≥2 个有限数字才渲染迷你趋势线。
  // 6. 颜色键支持 CSS 颜色 / var(--xxx)；valueColor 传 linear-gradient(...) 时渲染渐变文字。
  // 7. 字号键数字按 px 处理，也支持 "1.5rem" 这类 CSS 字符串。
  // 固定标题。留空时不覆盖 SQL 返回标题。
  "title": ${JSON.stringify(title)},
  // 挑行过滤。示例：{ "field": "metric_key", "value": "mine_total" }
  "rowFilter": ${JSON.stringify(rowFilter)},
  // 字段映射：标题 / 主数值 / 单位 / 同比 / 趋势。
  "titleField": ${JSON.stringify(titleField)},
  "valueField": ${JSON.stringify(valueField)},
  "unitField": ${JSON.stringify(unitField)},
  "yoyField": ${JSON.stringify(yoyField)},
  "yoyLabel": ${JSON.stringify(yoyLabel)},
  "trendField": ${JSON.stringify(trendField)},
  // 视觉：卡片底色 / 标签 / 主数值 / 单位 / 同比涨跌 / 趋势线。
  "cardBgColor": ${JSON.stringify(cardBgColor)},
  "labelColor": ${JSON.stringify(labelColor)},
  "valueColor": ${JSON.stringify(valueColor)},
  "unitColor": ${JSON.stringify(unitColor)},
  "yoyUpColor": ${JSON.stringify(yoyUpColor)},
  "yoyDownColor": ${JSON.stringify(yoyDownColor)},
  "sparkColor": ${JSON.stringify(sparkColor)},
  // 字号与趋势线尺寸。
  "labelFontSize": ${JSON.stringify(labelFontSize)},
  "valueFontSize": ${JSON.stringify(valueFontSize)},
  "unitFontSize": ${JSON.stringify(unitFontSize)},
  "sparkWidth": ${JSON.stringify(sparkWidth)},
  "sparkHeight": ${JSON.stringify(sparkHeight)},
  // 空态文案（SQL 空行且无兜底行 / rowFilter 未命中时展示）。
  "emptyText": ${JSON.stringify(emptyText)},
  // Datasource-level default para values, for example { "service_branch": "合计" }.
  "paramDefaults": ${JSON.stringify(config.paramDefaults ?? {})},
  // Datasource-level legacy para aliases, for example { "factory": "factory_code" }.
  "paramAliases": ${JSON.stringify(config.paramAliases ?? {})}
}`;
};