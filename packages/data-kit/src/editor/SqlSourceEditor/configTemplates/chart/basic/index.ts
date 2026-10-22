import type { SqlSourceConfigTemplate } from '../../types';
import areaCode from './area.jsonc?raw';
import barCode from './bar.jsonc?raw';
import dualAxisCode from './dual-axis.jsonc?raw';
import keepBaseTypeCode from './keep-base-type.jsonc?raw';
import lineCode from './line.jsonc?raw';
import stackedBarCode from './stacked-bar.jsonc?raw';
import styleOnlyCode from './style-only.jsonc?raw';

export const chartTemplateNotes = [
    '不写 series.type 时，会保留当前组件原本的图形类型。',
    '只有设置 allowSeriesTypeOverride: true 时，series.type 才会覆盖当前组件的默认图形。',
    '基础模板适合折线、柱状、面积、堆叠柱、双轴组合这些常见图表。',
];

export const chartConfigTemplates: SqlSourceConfigTemplate[] = [
    {
        id: 'chart-style-only',
        title: '仅调样式，不改图形',
        description: '优先推荐。适合只改边距、标题、Y 轴范围，不改当前图表类型。',
        recommended: true,
        code: styleOnlyCode,
    },
    {
        id: 'chart-keep-base-type',
        title: '保留原图类型，重映射字段',
        description: '适合现有图表只换 SQL 字段名或系列名，不显式指定 type。',
        code: keepBaseTypeCode,
    },
    {
        id: 'chart-line',
        title: '显式切换为折线图',
        description: '适合从默认柱图切成趋势图，或者做标准线形走势。',
        code: lineCode,
    },
    {
        id: 'chart-bar',
        title: '分组柱状图',
        description: '适合按月份、分厂、供应商做横向对比。',
        code: barCode,
    },
    {
        id: 'chart-area',
        title: '面积趋势图',
        description: '折线图加面积填充，更强调连续趋势变化。',
        code: areaCode,
    },
    {
        id: 'chart-stacked-bar',
        title: '堆叠柱状图',
        description: '适合看采购、自产、返工等构成结构。',
        code: stackedBarCode,
    },
    {
        id: 'chart-dual-axis',
        title: '双轴柱线组合图',
        description: '适合一条轴看数量，另一条轴看比例。',
        code: dualAxisCode,
    },
];
