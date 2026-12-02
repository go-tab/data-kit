import type { SqlSourceConfigData } from '@go-tab/data-kit';

/**
 * 引擎内置默认值（与渲染兜底一致）。共享 binding 多卡场景下，
 * 保存时「与有效默认值（引擎默认 ∪ 卡片 defaultMeta）相同的键」不落库，
 * 只持久化用户真正改过的覆盖项，避免把本卡默认写进共享 config 污染兄弟卡。
 */
export const indicatorEngineConfigDefaults: Record<string, unknown> = {
    title: '',
    rowFilter: null,
    titleField: 'indicator_title',
    valueField: 'indicator_value',
    unitField: 'indicator_unit',
    yoyField: 'indicator_yoy',
    yoyLabel: '同比',
    trendField: 'indicator_trend',
    cardBgColor: '#ffffff',
    labelColor: '#6b7280',
    valueColor: '#111827',
    unitColor: '#6b7280',
    yoyUpColor: '#16a34a',
    yoyDownColor: '#dc2626',
    sparkColor: '#2f54eb',
    labelFontSize: 12,
    valueFontSize: 26,
    unitFontSize: 12,
    sparkWidth: 74,
    sparkHeight: 26,
    emptyText: '暂无数据',
    paramDefaults: {},
    paramAliases: {},
};

/** 键序无关的稳定序列化，供「保存值 == 默认值」深比较 */
const stableStringify = (value: unknown): string => {
    if (value === null || typeof value !== 'object') {
        return JSON.stringify(value) ?? 'undefined';
    }
    if (Array.isArray(value)) {
        return `[${value.map(stableStringify).join(',')}]`;
    }
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`;
};
const isSameConfigValue = (left: unknown, right: unknown) => stableStringify(left) === stableStringify(right);

/**
 * 保存守卫：剔除与有效默认值（引擎默认 ∪ 卡片 defaultMeta）相同的键，
 * 只保留用户真正改过的覆盖项。共享 binding 多卡场景下，
 * 避免把本卡默认（如 rowFilter）写进共享 config_text/meta 污染兄弟卡。
 */
export const stripIndicatorConfigDefaults = (
    config: Record<string, any>,
    defaults: Record<string, unknown>,
): { config: Record<string, any>; changed: boolean } => {
    const next = { ...config };
    let changed = false;
    Object.keys(next).forEach((key) => {
        if (Object.prototype.hasOwnProperty.call(defaults, key) && isSameConfigValue(next[key], defaults[key])) {
            delete next[key];
            changed = true;
        }
    });
    return { config: next, changed };
};

/**
 * IndicatorDataSource 引擎的配置模板（编辑器「展示配置」页签）。
 * 与宿主 IndicatorCardV2 的旧 indicator 模板相互独立：这里登记的是新引擎消费的键。
 * 视觉键兜底浅色；深色板由 defaultMeta.config 给默认值（表格同款教训）。
 */
export const buildIndicatorCardConfigText = (config: SqlSourceConfigData = {}) => {
    const title = config.title ?? indicatorEngineConfigDefaults.title;
    const rowFilter = config.rowFilter ?? indicatorEngineConfigDefaults.rowFilter;
    const titleField = config.titleField ?? indicatorEngineConfigDefaults.titleField;
    const valueField = config.valueField ?? indicatorEngineConfigDefaults.valueField;
    const unitField = config.unitField ?? indicatorEngineConfigDefaults.unitField;
    const yoyField = config.yoyField ?? indicatorEngineConfigDefaults.yoyField;
    const yoyLabel = config.yoyLabel ?? indicatorEngineConfigDefaults.yoyLabel;
    const trendField = config.trendField ?? indicatorEngineConfigDefaults.trendField;
    const cardBgColor = config.cardBgColor ?? indicatorEngineConfigDefaults.cardBgColor;
    const labelColor = config.labelColor ?? indicatorEngineConfigDefaults.labelColor;
    const valueColor = config.valueColor ?? indicatorEngineConfigDefaults.valueColor;
    const unitColor = config.unitColor ?? indicatorEngineConfigDefaults.unitColor;
    const yoyUpColor = config.yoyUpColor ?? indicatorEngineConfigDefaults.yoyUpColor;
    const yoyDownColor = config.yoyDownColor ?? indicatorEngineConfigDefaults.yoyDownColor;
    const sparkColor = config.sparkColor ?? indicatorEngineConfigDefaults.sparkColor;
    const labelFontSize = config.labelFontSize ?? indicatorEngineConfigDefaults.labelFontSize;
    const valueFontSize = config.valueFontSize ?? indicatorEngineConfigDefaults.valueFontSize;
    const unitFontSize = config.unitFontSize ?? indicatorEngineConfigDefaults.unitFontSize;
    const sparkWidth = config.sparkWidth ?? indicatorEngineConfigDefaults.sparkWidth;
    const sparkHeight = config.sparkHeight ?? indicatorEngineConfigDefaults.sparkHeight;
    const emptyText = config.emptyText ?? indicatorEngineConfigDefaults.emptyText;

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