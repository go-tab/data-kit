import React from 'react';
import { SQL_SOURCE_EVENT_REFERENCE_TEMPLATES } from './eventReferenceTemplates';
import { ReferenceWikiArticle } from './ReferenceWikiArticle';
import { buildEventWikiHref } from './wikiLinks';
import type { SqlSourceKind } from '../../../core/sqlSource';

interface EventReferenceWikiProps {
    kind: SqlSourceKind;
    onApplyTemplate: (code: string) => void;
    readOnly?: boolean;
}

const eventMeta: Record<SqlSourceKind, { title: string; summary: string; bullets: string[] }> = {
    indicator: {
        title: '指标卡事件 Wiki',
        summary: '这里集中说明指标卡事件脚本可读取的字段、常见 phase 和推荐动作。',
        bullets: ['最常见 phase 是 click、dataLoaded、loadError', '推荐先用提示或变量回写确认 payload 结构'],
    },
    chart: {
        title: '图表事件 Wiki',
        summary: '这里集中说明图表点位点击、加载完成和异常兜底的事件脚本写法。',
        bullets: ['图表点击优先读取 name、seriesName', '复杂联动先保存 payload，再驱动下游组件'],
    },
    table: {
        title: '表格事件 Wiki',
        summary: '这里集中说明行点击、样式参数联动、加载完成和错误提示脚本。',
        bullets: ['行点击优先读取主键和显示名', '样式联动优先通过 board.setParam 或 board.setParams 完成'],
    },
    select: {
        title: '筛选事件 Wiki',
        summary: '这里集中说明筛选类组件当前事件能力边界，以及后续接入时的推荐结构。',
        bullets: ['当前 select / button-select 还没有接入 SQL source runtime event', '这里保存脚本后暂时不会执行，主要用于预留和对齐规范'],
    },
};

export const EventReferenceWiki: React.FC<EventReferenceWikiProps> = ({ kind, onApplyTemplate, readOnly = false }) => {
    const sections = React.useMemo(
        () =>
            (SQL_SOURCE_EVENT_REFERENCE_TEMPLATES[kind] || []).map((item) => ({
                ...item,
                onApply: item.code ? () => onApplyTemplate(item.code || '') : undefined,
            })),
        [kind, onApplyTemplate],
    );

    return (
        <ReferenceWikiArticle
            title={eventMeta[kind].title}
            summary={eventMeta[kind].summary}
            bullets={eventMeta[kind].bullets}
            sections={sections}
            wikiHref={buildEventWikiHref(kind)}
            wikiLabel="打开事件 Wiki"
            readOnly={readOnly}
        />
    );
};
