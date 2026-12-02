import type { DataSourceAdapterOverrides, SqlSnippetRecord } from '@go-tab/data-kit';

/**
 * 演示用内存后端：完整实现 DataSourceServicesAdapter 契约。
 * 真实宿主里这些函数是 HTTP 调用（见 packages/data-kit/docs/data-kit-adapter.openapi.yaml），
 * 这里用一份内存 SQL 片段库 + 确定性造数代替，组件行为与接真后端完全一致。
 */

type Row = Record<string, unknown>;

const REGIONS = [
    { label: '华东', value: 'east' },
    { label: '华南', value: 'south' },
    { label: '华北', value: 'north' },
];

const CHANNELS = [
    { label: '线上商城', value: 'online' },
    { label: '直营门店', value: 'store' },
    { label: '经销渠道', value: 'dealer' },
];

const STORES: Record<string, string[]> = {
    east: ['上海旗舰店', '杭州西湖店'],
    south: ['广州天河店', '深圳南山店'],
    north: ['北京朝阳店', '天津和平店'],
};

const REGION_LABEL = Object.fromEntries(REGIONS.map((item) => [item.value, item.label]));
const CHANNEL_LABEL = Object.fromEntries(CHANNELS.map((item) => [item.value, item.label]));

// 确定性伪随机：同一 (region, channel, store, day) 永远得到同一份数据
const seeded = (seed: string) => {
    let hash = 0;
    for (let index = 0; index < seed.length; index += 1) {
        hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
    }
    return (hash % 1000) / 1000;
};

const DETAIL_ROWS: Row[] = (() => {
    const rows: Row[] = [];
    for (const region of REGIONS) {
        for (const channel of CHANNELS) {
            for (const store of STORES[region.value]) {
                for (let day = 1; day <= 7; day += 1) {
                    const ratio = seeded(`${region.value}-${channel.value}-${store}-${day}`);
                    const orders = 40 + Math.round(ratio * 160);
                    const amount = Math.round(orders * (180 + ratio * 120));
                    rows.push({
                        order_date: `2026-11-${String(20 + day).padStart(2, '0')}`,
                        region: region.value,
                        region_label: region.label,
                        channel: channel.value,
                        channel_label: channel.label,
                        store,
                        orders,
                        amount,
                        avg_amount: Math.round(amount / orders),
                    });
                }
            }
        }
    }
    return rows.sort((a, b) => String(b.order_date).localeCompare(String(a.order_date)));
})();

const filterRows = (para: Record<string, any> = {}) =>
    DETAIL_ROWS.filter(
        (row) =>
            (!para.region || row.region === para.region) &&
            (!para.channel || row.channel === para.channel),
    );

const sum = (rows: Row[], key: string) => rows.reduce((total, row) => total + Number(row[key] || 0), 0);

const trendOf = (rows: Row[], key: string) => {
    const byDate = new Map<string, number>();
    rows.forEach((row) => {
        const date = String(row.order_date);
        byDate.set(date, (byDate.get(date) || 0) + Number(row[key] || 0));
    });
    return [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, value]) => value);
};

const kpiRow = (para: Record<string, any>, metric: 'sales' | 'orders' | 'aov'): Row => {
    const rows = filterRows(para);
    const amount = sum(rows, 'amount');
    const orders = sum(rows, 'orders');
    const scope = `${para.region || 'all'}-${para.channel || 'all'}`;
    const yoy = Math.round((seeded(scope + metric) * 30 - 8) * 10) / 10;
    if (metric === 'sales') {
        return {
            indicator_title: '销售额',
            indicator_value: (amount / 10000).toFixed(1),
            indicator_unit: '万元',
            indicator_yoy: yoy,
            indicator_trend: JSON.stringify(trendOf(rows, 'amount')),
        };
    }
    if (metric === 'orders') {
        return {
            indicator_title: '订单数',
            indicator_value: orders,
            indicator_unit: '单',
            indicator_yoy: yoy,
            indicator_trend: JSON.stringify(trendOf(rows, 'orders')),
        };
    }
    return {
        indicator_title: '客单价',
        indicator_value: orders ? Math.round(amount / orders) : 0,
        indicator_unit: '元',
        indicator_yoy: yoy,
        indicator_trend: JSON.stringify(trendOf(rows, 'amount').map((value, index) => {
            const ordersTrend = trendOf(rows, 'orders');
            return ordersTrend[index] ? Math.round(value / ordersTrend[index]) : 0;
        })),
    };
};

// 各路由的取数实现（相当于后端执行 SQL 后返回行集）
const routeHandlers: Record<string, (para: Record<string, any>) => Row[]> = {
    'demo/regions': () => REGIONS,
    'demo/channels': () => CHANNELS,
    'demo/kpi-sales': (para) => [kpiRow(para, 'sales')],
    'demo/kpi-orders': (para) => [kpiRow(para, 'orders')],
    'demo/kpi-aov': (para) => [kpiRow(para, 'aov')],
    'demo/sales-detail': (para) => filterRows(para),
};

const snippetSql: Record<string, string> = {
    'demo/regions': "SELECT label, value FROM dim_region ORDER BY sort_no",
    'demo/channels': "SELECT label, value FROM dim_channel ORDER BY sort_no",
    'demo/kpi-sales':
        "SELECT '销售额' AS indicator_title,\n       ROUND(SUM(amount) / 10000, 1) AS indicator_value,\n       '万元' AS indicator_unit\nFROM sales_detail\nWHERE region = ${para.region}",
    'demo/kpi-orders':
        "SELECT '订单数' AS indicator_title,\n       SUM(orders) AS indicator_value,\n       '单' AS indicator_unit\nFROM sales_detail\nWHERE region = ${para.region}",
    'demo/kpi-aov':
        "SELECT '客单价' AS indicator_title,\n       ROUND(SUM(amount) / SUM(orders)) AS indicator_value,\n       '元' AS indicator_unit\nFROM sales_detail\nWHERE region = ${para.region}",
    'demo/sales-detail':
        'SELECT order_date, region_label, channel_label, store, orders, amount, avg_amount\nFROM sales_detail\nWHERE region = ${para.region}\nORDER BY order_date DESC',
};

const snippetNames: Record<string, string> = {
    'demo/regions': '区域选项',
    'demo/channels': '渠道选项',
    'demo/kpi-sales': '销售额指标',
    'demo/kpi-orders': '订单数指标',
    'demo/kpi-aov': '客单价指标',
    'demo/sales-detail': '销售明细',
};

// 内存 SQL 片段库：字段形状对齐 OpenAPI 契约里的 SqlSnippetRecord
const snippets: SqlSnippetRecord[] = Object.keys(routeHandlers).map((route, index) => ({
    id: index + 1,
    name: snippetNames[route],
    api_route: route,
    datasource_id: 1,
    topic_id: 1,
    sql_text: snippetSql[route],
    config_text: '{}',
    description: `演示数据：${snippetNames[route]}`,
}));

const byRoute = (route: string) => {
    const normalized = String(route || '').replace(/^\/+/, '');
    const snippet = snippets.find((item) => item.api_route === normalized);
    if (!snippet) {
        throw { code: 'ROUTE_NOT_FOUND', message: `SQL 片段不存在：${normalized}` };
    }
    return snippet;
};

const runRoute = (route: string, para: Record<string, any> = {}) => {
    const normalized = String(route || '').replace(/^\/+/, '');
    const handler = routeHandlers[normalized];
    if (!handler) {
        throw { code: 'ROUTE_NOT_FOUND', message: `SQL 片段不存在：${normalized}` };
    }
    // 模拟网络延迟，让加载态可见
    return new Promise<Row[]>((resolve) => setTimeout(() => resolve(handler(para)), 120));
};

export const mockServices: DataSourceAdapterOverrides['services'] = {
    apiBase: '/mock-api',
    listDatasources: async () => [{ id: 1, name: '演示数据库', type: 'sqlite' }],
    listTopics: async () => [{ id: 1, name: '销售演示' }],
    listSQLSummaries: async () =>
        snippets.map(({ id, name, api_route, datasource_id, topic_id, description }) => ({
            id,
            name,
            api_route,
            datasource_id,
            topic_id,
            description,
        })),
    getSQL: async (id) => {
        const snippet = snippets.find((item) => String(item.id) === String(id));
        if (!snippet) {
            throw { code: 'NOT_FOUND', message: `SQL 片段不存在：${id}` };
        }
        return snippet;
    },
    lookupSQLByRoute: async (route) => byRoute(route),
    lookupPublicSQLByRoute: async (route) => {
        // 公开投影：不下发 SQL 正文与数据源 ID，只给渲染所需的净化配置
        const snippet = byRoute(route);
        return {
            id: snippet.id,
            name: snippet.name,
            api_route: snippet.api_route,
            config_text: snippet.config_text,
            template_param_keys: ['region', 'channel'],
        };
    },
    createSQL: async (payload) => {
        const snippet = { ...(payload as SqlSnippetRecord), id: snippets.length + 1 };
        snippets.push(snippet);
        return snippet;
    },
    updateSQL: async (id, payload) => {
        const index = snippets.findIndex((item) => String(item.id) === String(id));
        if (index >= 0) {
            snippets[index] = { ...snippets[index], ...(payload as SqlSnippetRecord) };
        }
        return { updated: index >= 0 };
    },
    previewSQL: async (payload) => {
        // 模拟服务端参数编译：${para.xxx} → 字面量
        const para = ((payload as Record<string, any>)?.para || {}) as Record<string, any>;
        const sql = String((payload as Record<string, any>)?.sql || '').replace(
            /\$\{\s*para\.([\w.]+)\s*\}/g,
            (_match, key: string) => JSON.stringify(para[key] ?? null),
        );
        return { sql };
    },
    runQuery: async (payload) => {
        const { api_route, para, sql } = (payload || {}) as Record<string, any>;
        if (api_route) {
            return runRoute(String(api_route), para);
        }
        // 编辑器「运行」只传 SQL 正文不传路由：按规范化后的 SQL 文本匹配片段
        const normalize = (text: unknown) => String(text || '').replace(/\s+/g, ' ').trim();
        const matched = snippets.find((item) => normalize(item.sql_text) === normalize(sql));
        if (!matched) {
            throw { code: 'SQL_NOT_RECOGNIZED', message: '演示后端只支持已登记片段的 SQL（可改参数值，不能改语句结构）' };
        }
        return runRoute(String(matched.api_route), para);
    },
    runQueryByRoute: async (route, payload) => runRoute(route, (payload as Record<string, any>)?.para || {}),
};