import React from 'react';
import type { SqlSourceKind } from '../../../core/sqlSource';
import { CHART_TEMPLATE_NOTES, SQL_SOURCE_TEMPLATES } from '../configTemplates';
import { ReferenceWikiArticle } from './ReferenceWikiArticle';
import { buildConfigWikiHref } from './wikiLinks';

interface ConfigReferenceWikiProps {
    kind: SqlSourceKind;
    onApplyTemplate: (code: string) => void;
    readOnly?: boolean;
}

const categoryMeta: Record<SqlSourceKind, { title: string; summary: string; bullets: string[] }> = {
    indicator: {
        title: '指标卡配置 Wiki',
        summary: '这里集中说明指标卡配置 JSON 怎么写、哪些字段建议稳定保留、什么时候直接复用现成模板。',
        bullets: [
            '优先保持 title、value、compare 语义稳定',
            '对比项建议继续走结构化字段，不要把格式写死在 SQL',
            '每个章节都可以直接把模板填入左侧',
        ],
    },
    chart: {
        title: '图表配置 Wiki',
        summary: '这里集中说明图表配置 JSON 的字段映射、图形类型切换和通用样式参数。',
        bullets: [...CHART_TEMPLATE_NOTES, '每个章节都可以直接把模板填入左侧'],
    },
    table: {
        title: '表格配置 Wiki',
        summary: '这里集中说明明细表列结构、格式化字段、隐藏列，以及基于 instanceKey / exportConfig 的点击导出配置。',
        bullets: [
            '先稳定列名，再做格式化',
            '点击导出优先在配置里写 instanceKey 和 exportConfig，不要把命名写死在页面代码里',
            '默认导出变量命名为 ${instanceKey}.selected.column_name / cell_value / row_data',
            '每个章节都可以直接把模板填入左侧',
        ],
    },
    select: {
        title: '筛选配置 Wiki',
        summary: '这里集中说明下拉和按钮筛选组件的输出字段、默认值和变量回写方式。',
        bullets: ['优先同时输出 label 和 value', '全局筛选建议和页面变量一一对应', '每个章节都可以直接把模板填入左侧'],
    },
};

export const ConfigReferenceWiki: React.FC<ConfigReferenceWikiProps> = ({
    kind,
    onApplyTemplate,
    readOnly = false,
}) => {
    const templates = SQL_SOURCE_TEMPLATES[kind] || [];
    const meta = categoryMeta[kind];
    const sections = React.useMemo(
        () =>
            templates.map((template) => ({
                ...template,
                onApply: () => onApplyTemplate(template.code),
            })),
        [onApplyTemplate, templates],
    );

    return (
        <ReferenceWikiArticle
            title={meta.title}
            summary={meta.summary}
            bullets={meta.bullets}
            sections={sections}
            wikiHref={buildConfigWikiHref(kind)}
            readOnly={readOnly}
        />
    );
};
