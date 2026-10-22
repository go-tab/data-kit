import type { SqlSourceConfigTemplate } from '../types';
import basicTableCode from './basic.jsonc?raw';
import excelReadyTableCode from './excel-ready.jsonc?raw';
import formattedTableCode from './formatted.jsonc?raw';
import rankedTableCode from './ranked.jsonc?raw';

export const tableConfigTemplates: SqlSourceConfigTemplate[] = [
    {
        id: 'table-basic',
        title: '基础表格',
        description: '最常用的明细表模板，适合周报、月报和异常清单。',
        recommended: true,
        code: basicTableCode,
    },
    {
        id: 'table-excel-ready',
        title: 'Excel 成品表',
        description: '适合正式做表，内置多级表头、合计高亮、条件色和 Excel 导出配置。',
        recommended: true,
        code: excelReadyTableCode,
    },
    {
        id: 'table-formatted',
        title: '格式化表格',
        description: '适合百分比、千分位、涨跌方向等数值格式场景。',
        code: formattedTableCode,
    },
    {
        id: 'table-ranked',
        title: '带隐藏列的排行表',
        description: '适合排行榜或问题明细，支持隐藏内部字段和控制列顺序。',
        code: rankedTableCode,
    },
];
