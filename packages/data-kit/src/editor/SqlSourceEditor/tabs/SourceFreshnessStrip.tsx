// 数据源新鲜度条（编辑器标题栏内联 chip，只读观测）：
// 展示运行中组件的最近取数成功时间/数据年龄/服务端缓存 TTL/取数通道。
// 数据来自 boardRefreshStatus store（useSqlSourceRows 上报），按页面作用域 +
// apiRoute 定位；无页面作用域（/sqls 接口视角）或尚未取数成功时不渲染。
// compact 态单行 nowrap 供标题栏余量内嵌，不占编辑区垂直空间。
//
// 注意口径：这里展示的是「前端取数时间」，不是「数据生成时间」——
// 命中服务端缓存时数据可能早于取数时间（最多早一个缓存 TTL）。
import { Tooltip } from 'antd';
import React from 'react';
import { useDataSourcePageScope } from '../../../adapters';
import { useBoardSourceRefreshStatus } from '../../../core/boardRefreshStatus';

const formatClock = (timestamp: number) =>
    new Date(timestamp).toLocaleTimeString('zh-CN', { hour12: false });

const formatAge = (ageMs: number) => {
    const seconds = Math.max(0, Math.floor(ageMs / 1000));
    if (seconds < 60) {
        return `${seconds} 秒前`;
    }
    if (seconds < 3600) {
        return `${Math.floor(seconds / 60)} 分钟前`;
    }
    return `${Math.floor(seconds / 3600)} 小时前`;
};

const formatTtl = (ttlMs: number) => {
    if (ttlMs <= 0) {
        return '不缓存';
    }
    const seconds = Math.round(ttlMs / 1000);
    if (seconds < 60) {
        return `${seconds} 秒`;
    }
    if (seconds % 60 === 0) {
        return `${seconds / 60} 分钟`;
    }
    return `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`;
};

export const SourceFreshnessStrip: React.FC<{ compact?: boolean; isZh: boolean; sourceRoute?: string }> = ({ compact, isZh, sourceRoute }) => {
    const pageScope = useDataSourcePageScope();
    const status = useBoardSourceRefreshStatus(pageScope, sourceRoute);
    // 数据年龄实时跳动：仅本条一个 1s 时钟，不带动编辑器其它部分
    const [now, setNow] = React.useState(() => Date.now());
    React.useEffect(() => {
        if (!status?.lastSuccessAt) {
            return;
        }
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [status?.lastSuccessAt]);

    if (!status?.lastSuccessAt) {
        return null;
    }

    const hasError = Boolean(status.lastErrorMessage);
    return (
        <div
            style={{
                alignItems: 'center',
                background: hasError ? '#fff7ed' : '#f6ffed',
                border: `1px solid ${hasError ? '#fed7aa' : '#b7eb8f'}`,
                borderRadius: 5,
                color: hasError ? '#9a3412' : '#389e0d',
                display: 'flex',
                flexWrap: compact ? 'nowrap' : 'wrap',
                fontSize: compact ? 11 : 12,
                gap: compact ? '4px 10px' : '4px 14px',
                lineHeight: compact ? 1.7 : 1.8,
                padding: compact ? '1px 8px' : '4px 10px',
                whiteSpace: compact ? 'nowrap' : undefined,
            }}
        >
            <Tooltip title={isZh ? '运行中组件最近一次取数成功的时间（前端视角）；命中服务端缓存时，数据本身可能早于该时间（最多早一个缓存 TTL）' : 'Last successful fetch by the live component (client-side); cached data may be older by up to one cache TTL'}>
                <span style={{ cursor: 'help' }}>
                    {isZh ? '最近取数成功' : 'Last fetch'} {formatClock(status.lastSuccessAt)}（{formatAge(now - status.lastSuccessAt)}）
                </span>
            </Tooltip>
            {typeof status.cacheTimeMs === 'number' ? (
                <Tooltip title={isZh ? '服务端查询缓存 TTL（sql_snippets.cache_time_ms）：TTL 内的重复查询直接返回缓存，不访问数据库' : 'Server-side query cache TTL (sql_snippets.cache_time_ms)'}>
                    <span style={{ cursor: 'help' }}>
                        {isZh ? '缓存 TTL' : 'Cache TTL'} {formatTtl(status.cacheTimeMs)}
                    </span>
                </Tooltip>
            ) : null}
            <span>
                {isZh ? '取数通道' : 'Channel'}：{status.routeBound ? (isZh ? '路由绑定（发布态）' : 'route-bound') : isZh ? '直查（开发态）' : 'direct'}
            </span>
            {hasError ? (
                <Tooltip title={status.lastErrorMessage}>
                    <span style={{ cursor: 'help', fontWeight: 600 }}>
                        {isZh ? `最近取数失败（连续 ${status.consecutiveFailures} 次）` : `Fetch failing (${status.consecutiveFailures} in a row)`}
                    </span>
                </Tooltip>
            ) : null}
        </div>
    );
};