import { CodeOutlined, CopyOutlined, LinkOutlined, SyncOutlined, UnorderedListOutlined } from '@ant-design/icons';
import { Button, Space, Tag, Tooltip, message as antdMessage } from 'antd';
import React from 'react';
import type { DataSourceBoardParamProvenance, DataSourceBoardParamTriggerInfo } from '../../adapters';

/**
 * 参数行来源标签：
 * - shared：页面级共享变量（shared 作用域，屏幕参数组件/数据源导出写入）
 * - local：某个组件的局部导出变量（local 作用域，仅本页参与合并）
 * - self：宿主组件自持状态参数（React state，不在页面变量池；当前 SQL 未引用）
 * - cycle：自引用回路（self → self，本组件自己产出、自身 SQL 又消费）
 */
type ParamOriginKind = 'cycle' | 'local' | 'self' | 'shared';

interface ParamOriginInfo {
    kind: ParamOriginKind;
    owner?: string;
    /** cycle 时区分两种成因：true=本数据源导出变量被自身 SQL 消费；false=宿主组件状态自持回路 */
    selfExport?: boolean;
    /** 触发链声明：该变量由哪个交互产生、依赖哪些上游变量 */
    trigger?: DataSourceBoardParamTriggerInfo;
    /** 触发链风险：本 SQL 导出了它的上游变量，却又消费了它 → 查询/点击闭环 */
    triggerRisk?: boolean;
}

interface UseDataTabParamReferenceProps {
    /** 本数据源自己导出的变量名：未被自身 SQL 引用时隐藏；被引用（自环）时仍展示并打「循环」标签 */
    excludedParamKeys?: string[];
    isZh: boolean;
    params?: Record<string, any>;
    /** 页面变量来源（shared/local + 生产方）；null=宿主未注入实现，不渲染来源标签 */
    paramProvenance?: DataSourceBoardParamProvenance | null;
    usedParamKeys?: string[];
}

const stringifyParamValue = (value: unknown) => {
    if (typeof value === 'string') {
        return value;
    }

    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return String(value);
    }
};

const copyText = async (text: string) => {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            antdMessage.success('内容已复制');
            return;
        }

        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        antdMessage.success('内容已复制');
    } catch (error) {
        console.error('Failed to copy JSON params:', error);
        antdMessage.error('复制失败');
    }
};

const referencePanelStyle: React.CSSProperties = {
    border: '1px solid #d9d9d9',
    borderRadius: 5,
    background: '#fff',
    overflow: 'hidden',
    minHeight: 0,
};

const referenceScrollStyle: React.CSSProperties = {
    maxHeight: '100%',
    overflowY: 'auto',
};

const originTagStyle: React.CSSProperties = {
    fontSize: 10,
    lineHeight: '16px',
    marginInlineEnd: 0,
    padding: '0 4px',
};

const ORIGIN_TAG_COLORS: Record<ParamOriginKind, string> = {
    cycle: 'volcano',
    local: 'gold',
    self: 'purple',
    shared: 'blue',
};

/** 来源标签 + hover 解释（说明数据流向与产出方，支撑「单向传递」的排查） */
const OriginTag: React.FC<{ info: ParamOriginInfo; isZh: boolean }> = ({ info, isZh }) => {
    const { kind, owner, selfExport } = info;
    let label: string;
    let hint: string;
    if (kind === 'shared') {
        label = isZh ? '共享' : 'Shared';
        hint = isZh
            ? `页面级共享变量（shared 作用域）：由屏幕参数组件或数据源导出写入页面参数命名空间，数据单向流向页面内各消费组件，消费方不回写。${owner ? `导出方：${owner}。` : ''}`
            : `Page-level shared variable: written by screen param controls / data source exports, flows one-way to consumers.${owner ? ` Producer: ${owner}.` : ''}`;
    } else if (kind === 'local') {
        label = isZh ? '局部' : 'Local';
        hint = isZh
            ? `组件「${owner || '未知'}」的局部导出变量（local 作用域）：仅在本页面参与参数合并，不进入共享命名空间；由导出组件单向产出，其它组件只读消费、不跨页泄漏。`
            : `Local export variable of "${owner || 'unknown'}" (local scope): merged within this page only, produced one-way by its owner.`;
    } else if (kind === 'cycle') {
        label = isZh ? '自引用' : 'Self-ref';
        hint = selfExport
            ? isZh
                ? '自引用回路（self → self）：本数据源导出该变量、自身 SQL 又消费它。运行时取的是上一轮查询结果的快照，值变化会立即触发本组件重查；依赖图检测不把自环判为死循环，但需警惕自反馈造成的查询循环。'
                : 'Self-reference loop: this source exports the variable and its own SQL consumes it; the value is a snapshot of the previous run and changes re-trigger this component.'
            : isZh
              ? '自引用回路（self → self）：该参数不在页面变量池中，是宿主组件/页面自持的 React 状态参数（筛选、分页、选中行等），本数据源 SQL 直接消费它。当组件自身的 UI 又负责写入它时（如面板内筛选下拉），即"自己产出、自己消费"，值变化立刻触发本组件重查；依赖图不采集这类参数，循环节奏需由组件自身控制。'
              : 'Self-reference loop: host-owned React state param (filters/pagination/selection) consumed by this SQL but absent from the board variable pool; when the same component UI also writes it, value changes re-trigger its own query. Not tracked by the dependency graph.';
    } else {
        label = isZh ? '自身' : 'Self';
        hint = isZh
            ? '宿主组件自持参数（React 状态）：由组件/页面自身维护（筛选、分页、选中行等），不进入页面变量池，依赖图不采集；当前 SQL 未引用它。'
            : 'Host-owned React state param (filters/pagination/selection); not in the board variable pool; unused by the current SQL.';
    }
    return (
        <Tooltip title={hint}>
            <Tag color={ORIGIN_TAG_COLORS[kind]} icon={kind === 'cycle' ? <SyncOutlined /> : undefined} style={originTagStyle}>
                {label}
            </Tag>
        </Tooltip>
    );
};

/** 上游变量前缀（如 section01.selected → section01），用于标签短文案 */
const shortUpstreamLabel = (prefix: string) => (prefix || '').split('.')[0] || prefix;

/**
 * 触发链标签（页面声明的下游变量）：
 * - 普通：青色「依赖 section01」——该变量是上游交互的产物，上游查询不应消费它；
 * - 风险：红色「循环风险」——本 SQL 导出了它的上游变量，却又消费了它，会形成
 *   查询 → 点击 → 下游变量 → 查询的闭环。
 */
const TriggerTag: React.FC<{ info: ParamOriginInfo; isZh: boolean }> = ({ info, isZh }) => {
    const trigger = info.trigger;
    if (!trigger) {
        return null;
    }
    const upstream = (trigger.dependsOn || []).map(shortUpstreamLabel).filter(Boolean);
    // 链条起点（如 section01 的选中行）没有上游变量：只保留来源标签，不额外加「下游」噪音
    if (upstream.length === 0) {
        return null;
    }
    const upstreamText = upstream.join('、');
    const triggerLabel = trigger.label || (isZh ? '交互触发' : 'interaction');
    const sourceText = trigger.sourceId
        ? isZh
            ? `（产生方 ${trigger.sourceId}）`
            : ` (produced by ${trigger.sourceId})`
        : '';

    if (info.triggerRisk) {
        const hint = isZh
            ? `循环风险：本数据源导出的变量（${upstreamText}）是它的触发条件，而当前 SQL 又消费了该下游变量。` +
              `运行时会形成「查询 → 点击 → ${upstreamText} → 下游变量 → 查询」的闭环，请改由下游组件消费。`
            : `Cycle risk: this source exports the upstream variable(s) (${upstreamText}) that trigger this variable, and the current SQL consumes it.`;
        return (
            <Tooltip title={hint}>
                <Tag color="red" icon={<SyncOutlined />} style={originTagStyle}>
                    {isZh ? '循环风险' : 'Cycle risk'}
                </Tag>
            </Tooltip>
        );
    }

    const hint = isZh
        ? `触发链变量：${triggerLabel}${sourceText}后才产生，依赖上游 ${upstreamText}。它是下游交互的产物，上游查询不应消费它，否则会形成循环依赖。`
        : `Downstream variable: produced by "${triggerLabel}"${sourceText}, depending on ${upstreamText}. Upstream queries should not consume it.`;
    return (
        <Tooltip title={hint}>
            <Tag color="cyan" icon={<LinkOutlined />} style={originTagStyle}>
                {isZh ? `依赖 ${upstreamText}` : `After ${upstreamText}`}
            </Tag>
        </Tooltip>
    );
};

export const useDataTabParamReference = ({
    excludedParamKeys,
    isZh,
    params,
    paramProvenance,
    usedParamKeys,
}: UseDataTabParamReferenceProps) => {
    const [viewMode, setViewMode] = React.useState<'list' | 'json'>('list');
    const activeKeySet = React.useMemo(() => new Set(usedParamKeys || []), [usedParamKeys]);
    const excludedKeySet = React.useMemo(() => new Set(excludedParamKeys || []), [excludedParamKeys]);
    // 自己导出的变量默认隐藏（避免"自己引用自己"的误导）；
    // 但自身 SQL 确实消费了它（自引用回路，如复杂表格用自身筛选状态查询）时必须展示出来，打「循环」标签。
    const paramEntries = React.useMemo(
        () =>
            Object.entries(params || {}).filter(
                ([key]) => !excludedKeySet.has(key) || activeKeySet.has(key),
            ),
        [activeKeySet, excludedKeySet, params],
    );
    const orderedEntries = React.useMemo(
        () =>
            paramEntries
                .map(([key, value], index) => ({
                    index,
                    isUsed: activeKeySet.has(key),
                    key,
                    value,
                }))
                .sort((left, right) => {
                    if (left.isUsed === right.isUsed) {
                        return left.index - right.index;
                    }
                    return left.isUsed ? -1 : 1;
                }),
        [activeKeySet, paramEntries],
    );
    // 每个展示键的来源分类：store 里有登记 → shared/local；不在变量池 → 宿主自持（self/cycle）
    // 同时计算触发链风险：本 SQL 导出的变量覆盖了它的上游前缀，却又消费了它 → 查询/点击闭环
    const originByKey = React.useMemo(() => {
        if (!paramProvenance) {
            return null;
        }
        const exportedPrefixes = (excludedParamKeys || []).filter(Boolean);
        const matchesPrefix = (prefix: string) =>
            exportedPrefixes.some((key) => key === prefix || key.startsWith(`${prefix}.`));
        const map: Record<string, ParamOriginInfo> = {};
        paramEntries.forEach(([key]) => {
            const isUsed = activeKeySet.has(key);
            const selfExport = excludedKeySet.has(key);
            const provenance = paramProvenance[key];
            if (selfExport && isUsed) {
                map[key] = { kind: 'cycle', owner: provenance?.owner, selfExport: true };
                return;
            }
            if (provenance) {
                const trigger = provenance.trigger;
                const dependsOn = trigger?.dependsOn?.filter(Boolean) || [];
                const triggerRisk = isUsed && dependsOn.some(matchesPrefix);
                map[key] = {
                    kind: provenance.scope,
                    owner: provenance.owner,
                    trigger,
                    triggerRisk,
                };
                return;
            }
            map[key] = { kind: isUsed ? 'cycle' : 'self' };
        });
        return map;
    }, [activeKeySet, excludedKeySet, excludedParamKeys, paramEntries, paramProvenance]);
    const jsonText = React.useMemo(() => stringifyParamValue(Object.fromEntries(paramEntries)), [paramEntries]);

    const referenceBody = React.useMemo(() => {
        if (paramEntries.length === 0) {
            return (
                <div
                    style={{
                        ...referencePanelStyle,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        minHeight: 120,
                        padding: 16,
                        color: '#8c8c8c',
                        fontSize: 13,
                    }}
                >
                    {isZh ? '暂无全局参数' : 'No Board Params'}
                </div>
            );
        }

        if (viewMode === 'json') {
            return (
                <div style={referencePanelStyle}>
                    <div style={referenceScrollStyle}>
                        <pre
                            style={{
                                margin: 0,
                                padding: 12,
                                fontSize: 12,
                                lineHeight: 1.6,
                                fontFamily: 'Consolas, Monaco, monospace',
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                background: '#fafafa',
                            }}
                        >
                            {jsonText}
                        </pre>
                    </div>
                </div>
            );
        }

        return (
            <div style={referencePanelStyle}>
                <div style={referenceScrollStyle}>
                    {orderedEntries.map(({ key, value }, index) => (
                        <div
                            key={key}
                            style={{
                                display: 'grid',
                                // 键 | 值(弹性) | 来源标签(固定贴右、同一行)。标签不再挤到第二行
                                gridTemplateColumns: 'minmax(0, 168px) minmax(0, 1fr) auto',
                                gap: 10,
                                alignItems: 'center',
                                padding: '9px 12px',
                                background: activeKeySet.has(key) ? '#f0fdf4' : '#fff',
                                borderBottom: index === orderedEntries.length - 1 ? 'none' : '1px solid #f0f0f0',
                            }}
                        >
                            <div
                                style={{
                                    color: activeKeySet.has(key) ? '#166534' : '#475569',
                                    fontWeight: activeKeySet.has(key) ? 600 : 400,
                                    fontSize: 12,
                                    lineHeight: 1.5,
                                    wordBreak: 'break-word',
                                }}
                            >
                                {key}
                            </div>
                            <div
                                style={{
                                    color: activeKeySet.has(key) ? '#14532d' : '#1f2937',
                                    fontSize: 12,
                                    lineHeight: 1.5,
                                    whiteSpace: 'pre-wrap',
                                    wordBreak: 'break-word',
                                    minWidth: 0,
                                }}
                            >
                                {stringifyParamValue(value)}
                            </div>
                            <div style={{ display: 'flex', gap: 4, justifySelf: 'end' }}>
                                {originByKey?.[key] ? <OriginTag info={originByKey[key]} isZh={isZh} /> : null}
                                {originByKey?.[key]?.trigger ? <TriggerTag info={originByKey[key]} isZh={isZh} /> : null}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }, [activeKeySet, isZh, jsonText, orderedEntries, originByKey, paramEntries.length, viewMode]);

    const referenceHeaderExtra = (
        <Space size={8}>
            <Space.Compact size="small">
                <Tooltip title={isZh ? '列表模式' : 'List mode'}>
                    <Button
                        type={viewMode === 'list' ? 'primary' : 'default'}
                        size="small"
                        icon={<UnorderedListOutlined />}
                        onClick={() => setViewMode('list')}
                    />
                </Tooltip>
                <Tooltip title={isZh ? 'JSON 模式' : 'JSON mode'}>
                    <Button
                        type={viewMode === 'json' ? 'primary' : 'default'}
                        size="small"
                        icon={<CodeOutlined />}
                        onClick={() => setViewMode('json')}
                    />
                </Tooltip>
            </Space.Compact>
            <Tooltip title={isZh ? '复制' : 'Copy'}>
                <Button size="small" icon={<CopyOutlined />} onClick={() => void copyText(jsonText)} />
            </Tooltip>
        </Space>
    );

    return {
        referenceBody,
        referenceHeaderExtra,
    };
};
