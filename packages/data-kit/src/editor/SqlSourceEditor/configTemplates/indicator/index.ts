import type { SqlSourceConfigTemplate } from '../types';
import fixedTitleCode from './fixed-title.jsonc?raw';
import followSqlTitleCode from './follow-sql-title.jsonc?raw';
import qmLargeValueCode from './qm-large-value.jsonc?raw';
import riskCode from './risk.jsonc?raw';

export const indicatorConfigTemplates: SqlSourceConfigTemplate[] = [
    {
        id: 'indicator-follow-sql-title',
        title: '基础指标卡（跟随 SQL 标题）',
        description: '推荐默认方案。title 留空，运行时会读取 titleField 对应的 SQL 字段。',
        recommended: true,
        code: followSqlTitleCode,
    },
    {
        id: 'indicator-fixed-title',
        title: '基础指标卡（固定标题）',
        description: '适合需要强制显示固定标题的场景。',
        code: fixedTitleCode,
    },
    {
        id: 'indicator-risk',
        title: '风险趋势指标卡',
        description: '适合预警类指标卡，riskField 读取风险等级，directionField 控制正负方向。',
        code: riskCode,
    },
    {
        id: 'indicator-qm-large-value',
        title: 'QM 大字指标卡',
        description: '适合质量看板这类需要突出主指标的场景。',
        code: qmLargeValueCode,
    },
];
