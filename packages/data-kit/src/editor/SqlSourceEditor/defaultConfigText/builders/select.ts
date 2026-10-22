import type { SqlSourceConfigData } from '../../../../core/sqlSource';
import { buildCommentBlock, formatJsonValue, DOC_LINKS } from '../utils';

export const buildSelectConfigText = (config: SqlSourceConfigData = {}) => {
    const exportFields =
        Array.isArray(config.exportFields) && config.exportFields.length > 0
            ? config.exportFields
            : [
                  {
                      field: config.titleField ?? 'label',
                      variableName: 'selected_label',
                      enabled: true,
                  },
                  {
                      field: config.valueField ?? 'value',
                      variableName: 'selected_value',
                      enabled: true,
                  },
              ];

    return `{
${buildCommentBlock([
    '下拉配置说明：',
    '1. 这里配置的是“结果行 -> 下拉项/屏幕变量”的映射，不是 Select 全量 API。',
    '2. titleField / valueField / defaultValue / exportFields 都是项目封装字段。',
    '3. 外层 Select 的搜索、宽度、allowClear 等属性由组件代码控制，不在这里配置。',
    `4. Ant Design Select API：${DOC_LINKS.select}`,
])}
  "titleField": ${JSON.stringify(config.titleField ?? 'label')},
  "valueField": ${JSON.stringify(config.valueField ?? 'value')},
  "defaultValue": ${JSON.stringify(config.defaultValue ?? '合计')},
  "paramDefaults": ${formatJsonValue(config.paramDefaults ?? {})},
  "paramAliases": ${formatJsonValue(config.paramAliases ?? {})},
  "exportFields": ${formatJsonValue(exportFields)}
}`;
};
