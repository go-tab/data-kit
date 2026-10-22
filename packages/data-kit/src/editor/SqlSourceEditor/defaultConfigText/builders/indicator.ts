import type { SqlSourceConfigData } from '../../../../core/sqlSource';
import { buildCommentBlock, formatJsonValue } from '../utils';

export const buildIndicatorConfigText = (config: SqlSourceConfigData = {}) => {
    const title = config.title ?? '';
    const titleField = config.titleField ?? 'indicator_title';
    const valueField = config.valueField ?? 'indicator_value';
    const valueFontSize = config.valueFontSize ?? null;
    const unitFontSize = config.unitFontSize ?? null;
    const baselineField = config.baselineField ?? 'indicator_baseline';
    const compareField = config.compareField ?? 'indicator_compare_value';
    const compareItemsField = config.compareItemsField ?? 'indicator_compare_items_json';
    const compareItemsShape = config.compareItemsShape ?? {
        label: 'label',
        value: 'value',
        rate: 'rate',
    };
    const compareItemsLayout = config.compareItemsLayout ?? {
        labelWidth: '42%',
        valueWidth: '28%',
        rateWidth: '30%',
        labelAlign: 'right',
        valueAlign: 'right',
        rateAlign: 'right',
        rowGap: 4,
        columnGap: 6,
        showRateArrow: true,
    };
    const riskField = config.riskField ?? 'indicator_risk_level';
    const directionField = config.directionField ?? 'indicator_direction';
    const maxWidth = config.maxWidth ?? null;
    const maxHeight = config.maxHeight ?? null;

    return `{
${buildCommentBlock([
    '指标卡配置说明：',
    '1. 这里写的是“字段映射”，不是 SQL 本身。',
    '2. 标题优先级：title > titleField > indicator_title > 数据源名称。',
    '3. valueFontSize / unitFontSize 支持数字(px)或 CSS 字符串，可单独控制主值和单位字号。',
    '4. card-a2 建议统一返回 indicator_compare_items_json，并通过 compareItemsField / compareItemsShape 映射。',
    '5. compareItemsLayout 支持右侧三列的宽度百分比/像素、每列对齐、行间距、列间距，以及是否显示箭头。',
    '6. card-a2 右侧 compare 列表的 value / rate 按原样显示，不会自动继承 indicator_unit 或补百分号。',
    '7. maxWidth / maxHeight 是项目封装字段，用于 QM 系列指标卡布局控制。',
    '8. 如果想直接显示 SQL 返回的 indicator_title，请把 title 保持为空字符串。',
    '9. 当前版本的单位仍直接读取 SQL 列 indicator_unit，暂不支持 unitField。',
    '10. 这是项目内约定字段，不对应 Ant Design 官方 Card API。',
])}
  // 固定标题。留空时不覆盖 SQL 返回标题。
  "title": ${JSON.stringify(title)},
  // 动态标题字段。仅在 title 为空时生效。
  "titleField": ${JSON.stringify(titleField)},
  // 主数值字段。
  "valueField": ${JSON.stringify(valueField)},
  // 主数值字号。数字按 px 处理，也支持传 "2.5rem" 这类 CSS 字符串。
  "valueFontSize": ${JSON.stringify(valueFontSize)},
  // 单位字号。留空时使用组件默认值。
  "unitFontSize": ${JSON.stringify(unitFontSize)},
  // 基线/目标值字段。
  "baselineField": ${JSON.stringify(baselineField)},
  // 对比值字段。未提供 riskField 时，组件会结合 directionField 和正负号推导状态。
  "compareField": ${JSON.stringify(compareField)},
  // card-a2 多对比项字段，推荐统一使用 indicator_compare_items_json。
  "compareItemsField": ${JSON.stringify(compareItemsField)},
  // card-a2 列表项结构映射。标准结构：label / value / rate。
  "compareItemsShape": ${formatJsonValue(compareItemsShape)},
  // card-a2 右侧三列布局。宽度支持百分比/像素，对齐支持 left / center / right。
  "compareItemsLayout": ${formatJsonValue(compareItemsLayout)},
  // 风险等级字段。当前运行时约定：lv1=danger, lv2=warning, lv3=normal。
  "riskField": ${JSON.stringify(riskField)},
  // 指标方向字段。1 表示“值越大越好”，-1 表示“值越大风险越高”。
  "directionField": ${JSON.stringify(directionField)},
  // 指标卡最大宽度。null 表示不限制。
  "maxWidth": ${JSON.stringify(maxWidth)},
  // 指标卡最大高度。null 表示不限制。
  "maxHeight": ${JSON.stringify(maxHeight)},
  // Datasource-level default para values, for example { "service_branch": "合计" }.
  "paramDefaults": ${formatJsonValue(config.paramDefaults ?? {})},
  // Datasource-level legacy para aliases, for example { "factory": "factory_code" }.
  "paramAliases": ${formatJsonValue(config.paramAliases ?? {})}
}`;
};
