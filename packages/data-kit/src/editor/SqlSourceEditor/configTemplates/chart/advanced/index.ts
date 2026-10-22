import type { SqlSourceConfigTemplate } from '../../types';
import genericPieCode from './generic-pie.jsonc?raw';
import quarterHighlightBarCode from './quarter-highlight-bar.jsonc?raw';

export const chartAdvancedTemplateNotes = [
    'chartType + valueField + nameField 可以直接把 SQL 结果渲染成单系列 line / bar / pie。',
    'highlight.field + highlight.paramField 适合做当前季度、当前月份、当前分厂等高亮节点。',
];

export const chartAdvancedConfigTemplates: SqlSourceConfigTemplate[] = [
    {
        id: 'chart-quarter-highlight-bar',
        title: '当前季度高亮柱状图',
        description: '适合 QM1 这种“近 9 个季度 + 当前季度高亮”的趋势图。',
        code: quarterHighlightBarCode,
    },
    {
        id: 'chart-generic-pie',
        title: '通用饼图',
        description: '直接用 chartType + nameField + valueField 把 SQL 结果映射成 pie。',
        code: genericPieCode,
    },
];
