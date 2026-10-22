import type { SqlSourceKind } from '../../../core/sqlSource';

const wikiBase = '/go-table1/v2/wiki/组件配置';

const configDocMap: Record<SqlSourceKind, string> = {
    indicator: '指标卡配置',
    chart: '图表配置',
    table: '表格配置',
    select: '筛选与布局配置',
};

const eventAnchorMap: Record<SqlSourceKind, string> = {
    indicator: 'indicator-events',
    chart: 'chart-events',
    table: 'table-events',
    select: 'filter-events',
};

export const buildConfigWikiHref = (kind: SqlSourceKind) => `${wikiBase}/${configDocMap[kind]}.html`;

export const buildEventWikiHref = (kind: SqlSourceKind) => `${wikiBase}/事件配置.html#${eventAnchorMap[kind]}`;
