import { CodeOutlined, CopyOutlined, LinkOutlined, SyncOutlined, UnorderedListOutlined } from '@ant-design/icons';
import { Button, Space, Tag, Tooltip, message as antdMessage } from 'antd';
import React from 'react';
import type { DataSourceBoardParamProvenance, DataSourceBoardParamTriggerInfo } from '../../../adapters';
import { normalizeApiRoute } from '../../../core/sqlSource';

/**
 * 参数行来源标签：
 * - shared：页面级共享变量（shared 作用域，由其它组件或页面写入）
 * - local：某个组件的局部导出变量（local 作用域，仅本页参与合并）
 * - own：当前数据源自己产出的变量（对其它组件才是共享变量）
 * - self：宿主组件自持状态参数（React state，不在页面变量池；当前 SQL 未引用）
 * - cycle：自引用回路（self → self，本组件自己产出、自身 SQL 又消费）
 * - grant：授权变量（__* 保留键，宿主从登录态注入；发布态由服务端覆盖）
 * - url：URL 查询参数整包（_url_para，外部嵌入方/深链附加，宿主写入页面变量池）
 */
type ParamOriginKind = 'cycle' | 'grant' | 'local' | 'own' | 'self' | 'shared' | 'url';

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
    /** 地址栏自动附加的调试标记展示串（如 user=admin）：非本次导航携带的接口参数，视图顶部提示说明 */
    addressDebugMarkers?: string[];
    /** 本数据源自己导出的变量名：未被自身 SQL 引用时隐藏；被引用（自环）时仍展示并打「循环」标签 */
    excludedParamKeys?: string[];
    isZh: boolean;
    params?: Record<string, any>;
    /** 页面变量来源（shared/local + 生产方）；null=宿主未注入实现，不渲染来源标签 */
    paramProvenance?: DataSourceBoardParamProvenance | null;
    /** 当前数据源的 apiRoute：生产方与它一致时标注「本组件产出」 */
    sourceRoute?: string;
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
    grant: 'geekblue',
    local: 'gold',
    own: 'green',
    self: 'purple',
    shared: 'blue',
    url: 'cyan',
};

/** 授权变量生产方 sourceId（宿主看板从登录态注入，与后端 subjectparams 键契约对应） */
const SUBJECT_PARAM_SOURCE_ID = 'auth/subject';

/** URL 参数生产方 sourceId（宿主把地址查询参数写入页面变量池） */
const URL_PARAM_SOURCE_ID = 'url/query';

/** URL 参数整包变量名（宿主契约）：列表视图在其下平铺展开子键行，便于按 ?user=… 的键名直接查找 */
const URL_PARA_BAG_KEY = '_url_para';

/**
 * 地址栏有、运行态路由快照没有（或值不同）的查询键 → 调试标记展示串。
 * 工作区会给内网看板地址自动 replaceState 附加 ?user=<登录名> 调试标记：
 * 地址栏可见但不经路由导航，运行态不收录进 _url_para——地址栏与接口参数
 * 不一致时视图须主动说明，避免使用者误以为参数丢失。
 */
export const getAddressDebugMarkers = (liveSearch: string): string[] => {
    if (typeof window === 'undefined') {
        return [];
    }
    const address = new URLSearchParams(window.location.search);
    const live = new URLSearchParams(liveSearch.startsWith('?') ? liveSearch.slice(1) : liveSearch);
    const markers: string[] = [];
    address.forEach((_value, key) => {
        if (markers.some((marker) => marker.startsWith(`${key}=`))) {
            return;
        }
        if (address.getAll(key).join('\u0000') !== live.getAll(key).join('\u0000')) {
            markers.push(`${key}=${address.getAll(key).join(',')}`);
        }
    });
    return markers;
};

/** 授权保留键判定：__ 前缀或生产方声明为登录主体 */
const isSubjectParam = (key: string, producer?: string) =>
    key.startsWith('__') || producer === SUBJECT_PARAM_SOURCE_ID;

/** 生产方缩略标识：boards/quality-v2/qm2/category-table → qm2/category-table */
const shortSourceId = (sourceId?: string) => {
    const segments = (sourceId || '').replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
    const scoped = segments[0] === 'boards' ? segments.slice(1) : segments;
    const trimmed = scoped[0] && /-v\d+$/i.test(scoped[0]) ? scoped.slice(1) : scoped;
    return trimmed.slice(-2).join('/');
};

/** 来源标签 + hover 解释（说明数据流向与产出方，支撑「单向传递」的排查） */
const OriginTag: React.FC<{ info: ParamOriginInfo; isZh: boolean; paramKey?: string }> = ({ info, isZh, paramKey }) => {
    const { kind, owner, selfExport } = info;
    const ownerLabel = owner ? shortSourceId(owner) : '';
    let label: string;
    let hint: string;
    if (kind === 'own') {
        label = isZh ? '本组件产出' : 'Own output';
        hint = isZh
            ? `该变量由当前数据源自身产出${owner ? `（${owner}）` : ''}：对其它组件它是共享变量，对当前组件它就是自身产出。本 SQL 不应回引它，否则会变成自引用并反复触发本组件查询。`
            : 'Produced by this data source itself: shared for other components, own output here. Do not consume it in the same SQL.';
    } else if (kind === 'grant') {
        label = isZh ? '授权' : 'Authorization';
        // 配置入口指引：授权变量不是页面配置，但必须告诉使用者去哪配（可发现性）
        const key = paramKey || '';
        const guideZh = /^__(department|factory|region)(_in)?$/.test(key)
            ? '允许值/默认值在「数据权限菜单→数据范围（Scope）」按用户/角色挂授权行；是否注入/注入模式在「数据权限菜单→SQL 路由访问」按路由配置。'
            : key === '__roles'
              ? '来源：「权限策略→用户→角色」弹窗的角色绑定。'
              : '登录账号自身派生（「权限策略→用户」），无需单独配置。';
        const guideEn = /^__(department|factory|region)(_in)?$/.test(key)
            ? 'Allowed/default values: Data Permissions menu → Data Scopes (per user/role grants); injection mode: Data Permissions menu → SQL Route Access per route.'
            : key === '__roles'
              ? 'Source: role bindings in Auth Policies → Users → Roles.'
              : 'Derived from the login account itself (Auth Policies → Users); no separate configuration.';
        hint = isZh
            ? '授权变量（__* 保留键）：服务端按登录主体与数据授权注入页面变量池，供开发态预览。发布态运行时服务端会以真实登录与授权结果无条件覆盖客户端同名键，模拟值不可能生效；匿名访问不注入授权变量。\n去哪配：' + guideZh
            : 'Authorization variable (__* reserved key): injected server-side from the login subject and data grants for dev preview. At runtime the server overrides client values with the real session and grants; mock values never take effect.\nWhere to configure: ' + guideEn;
    } else if (kind === 'url') {
        label = isZh ? 'URL 变量' : 'URL vars';
        hint = isZh
            ? '来自页面地址的查询参数整包（如 ?user=admin&sk=001）：外部嵌入方/深链附加，宿主写入共享变量 _url_para，取数请求自动携带。整包下方已平铺展开各子键（_url_para.user 等），SQL 用点分路径消费：${para._url_para.sk}；同名重复键合并为数组供 IN 展开。值为客户端可控（_url_para.user 不是授权变量，登录主体看 __username），业务校验由 SQL 路由访问策略与 SQL 自身负责；__ 保留键不接受 URL 传值。'
            : 'Bag of page URL query params (e.g. ?user=admin&sk=001): supplied by embedders/deep links into the shared variable _url_para, carried by data requests. Consume via dotted path: ${para._url_para.sk}. Repeated keys merge into an array for IN expansion. Client-controlled values (_url_para.user is not the authenticated subject); validation belongs to route access policy and the SQL itself.';
    } else if (kind === 'shared') {
        label = ownerLabel ? `${isZh ? '共享' : 'Shared'} · ${ownerLabel}` : isZh ? '共享' : 'Shared';
        hint = isZh
            ? `页面级共享变量（shared 作用域）：由屏幕参数组件或其它数据源导出写入页面参数命名空间，数据单向流向页面内各消费组件，消费方不回写。${owner ? `导出方：${owner}。` : ''}`
            : `Page-level shared variable: written by screen param controls / other sources, flows one-way to consumers.${owner ? ` Producer: ${owner}.` : ''}`;
    } else if (kind === 'local') {
        label = ownerLabel ? `${isZh ? '局部' : 'Local'} · ${ownerLabel}` : isZh ? '局部' : 'Local';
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
            ? `循环风险：上游 ${upstreamText} 由本组件产生（或由本数据源导出），而当前 SQL 又消费了它的下游变量。` +
              `运行时会形成「查询 → 点击 → ${upstreamText} → 下游变量 → 查询」的闭环，请改由下游组件消费。`
            : `Cycle risk: the upstream variable(s) (${upstreamText}) are produced by this source, and the current SQL consumes their downstream variable.`;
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
    addressDebugMarkers,
    excludedParamKeys,
    isZh,
    params,
    paramProvenance,
    sourceRoute,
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
    const orderedEntries = React.useMemo(() => {
        // 展示分层（窄面板一屏看不全，重要键尽量靠前）：
        // ① 本 SQL 引用的键 → ② __ 授权变量 → ③ URL 参数（_url_para 及子键）→ ④ 其余；
        // 同层内保持变量池原始顺序。
        const tierOf = (key: string, isUsed: boolean) => {
            if (isUsed) {
                return 0;
            }
            if (key.startsWith('__')) {
                return 1;
            }
            if (key === URL_PARA_BAG_KEY || key.startsWith(`${URL_PARA_BAG_KEY}.`)) {
                return 2;
            }
            return 3;
        };
        const sorted = paramEntries
            .map(([key, value], index) => ({
                index,
                isUsed: activeKeySet.has(key),
                key,
                value,
            }))
            .sort((left, right) => {
                const tierDiff = tierOf(left.key, left.isUsed) - tierOf(right.key, right.isUsed);
                if (tierDiff !== 0) {
                    return tierDiff;
                }
                return left.index - right.index;
            });
        // URL 参数整包（_url_para）在列表视图展开子键行：整包 JSON 对按地址键名
        // （如 ?user=admin 的 user）查找的使用者不直观；子键用点分路径展示，与 SQL
        // 消费写法 ${para._url_para.user} 一致。整包行保留（运行态真实结构），
        // JSON 视图/复制仍输出整包原样。子键高亮跟随整包或点分键任一被 SQL 引用。
        const expanded: typeof sorted = [];
        sorted.forEach((entry) => {
            expanded.push(entry);
            if (
                entry.key === URL_PARA_BAG_KEY &&
                entry.value &&
                typeof entry.value === 'object' &&
                !Array.isArray(entry.value)
            ) {
                Object.entries(entry.value as Record<string, unknown>).forEach(([childKey, childValue], childIndex) => {
                    const dottedKey = `${URL_PARA_BAG_KEY}.${childKey}`;
                    expanded.push({
                        index: entry.index + (childIndex + 1) / 1000,
                        isUsed: entry.isUsed || activeKeySet.has(dottedKey),
                        key: dottedKey,
                        value: childValue,
                    });
                });
            }
        });
        return expanded;
    }, [activeKeySet, paramEntries]);
    // 每个展示键的来源分类：生产方是当前数据源 → 本组件产出；其它 → shared/local；不在变量池 → 宿主自持（self/cycle）
    // 同时计算触发链风险：本 SQL 导出了它的上游变量，或本组件就是上游变量的产出方，却又消费了它 → 查询/点击闭环
    const normalizedSourceRoute = React.useMemo(() => normalizeApiRoute(sourceRoute), [sourceRoute]);
    const originByKey = React.useMemo(() => {
        if (!paramProvenance) {
            return null;
        }
        const exportedPrefixes = (excludedParamKeys || []).filter(Boolean);
        const matchesPrefix = (prefix: string) =>
            exportedPrefixes.some((key) => key === prefix || key.startsWith(`${prefix}.`));
        // 上游变量的产出方：provenance 按完整变量名登记，dependsOn 可能是点分段前缀
        const producerOfRef = (ref: string) => {
            const exact = paramProvenance[ref]?.owner;
            if (exact) {
                return exact;
            }
            const matched = Object.keys(paramProvenance).find((key) => key.startsWith(`${ref}.`));
            return matched ? paramProvenance[matched]?.owner : undefined;
        };
        // 自产判定：本 SQL 导出了上游变量（数据源导出），或本组件就是它的产出方（页面 state / 触发链声明）
        const isSelfProducedRef = (ref: string) => {
            if (matchesPrefix(ref)) {
                return true;
            }
            const owner = producerOfRef(ref);
            return Boolean(owner && normalizedSourceRoute && normalizeApiRoute(owner) === normalizedSourceRoute);
        };
        const map: Record<string, ParamOriginInfo> = {};
        // 按展开后的展示行遍历（含 _url_para 子键行），保证子键也能拿到来源标签
        orderedEntries.forEach(({ key }) => {
            const isUsed = activeKeySet.has(key);
            const selfExport = excludedKeySet.has(key);
            const provenance = paramProvenance[key];
            const trigger = provenance?.trigger;
            // 生产方：store 登记优先；页面只能靠触发链声明推出（如 section01.selected.*）
            const producer = provenance?.owner || trigger?.sourceId;
            // 授权变量优先判定：不参与自引用/循环检测（服务端注入，非组件产出）
            if (isSubjectParam(key, producer)) {
                map[key] = { kind: 'grant', owner: producer || SUBJECT_PARAM_SOURCE_ID, trigger };
                return;
            }
            // URL 参数：宿主从地址查询串写入，非组件产出，不参与自引用/循环检测；
            // 展开的子键行（_url_para.user 等点分键）继承整包的 URL 来源
            if (producer === URL_PARAM_SOURCE_ID || key.startsWith(`${URL_PARA_BAG_KEY}.`)) {
                map[key] = { kind: 'url', owner: producer || URL_PARAM_SOURCE_ID, trigger };
                return;
            }
            const isOwnProducer = Boolean(
                producer && normalizedSourceRoute && normalizeApiRoute(producer) === normalizedSourceRoute,
            );
            if (selfExport && isUsed) {
                map[key] = { kind: 'cycle', owner: producer, selfExport: true, trigger };
                return;
            }
            if (isOwnProducer) {
                map[key] = isUsed
                    ? { kind: 'cycle', owner: producer, selfExport: true, trigger }
                    : { kind: 'own', owner: producer, trigger };
                return;
            }
            if (provenance) {
                const dependsOn = trigger?.dependsOn?.filter(Boolean) || [];
                const triggerRisk = isUsed && dependsOn.some(isSelfProducedRef);
                map[key] = {
                    kind: provenance.scope,
                    owner: producer,
                    trigger,
                    triggerRisk,
                };
                return;
            }
            map[key] = { kind: isUsed ? 'cycle' : 'self' };
        });
        return map;
    }, [activeKeySet, excludedKeySet, excludedParamKeys, normalizedSourceRoute, orderedEntries, paramProvenance]);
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
                {addressDebugMarkers && addressDebugMarkers.length > 0 ? (
                    <div
                        style={{
                            background: '#fffbeb',
                            borderBottom: '1px solid #fde68a',
                            color: '#92400e',
                            fontSize: 12,
                            lineHeight: 1.6,
                            padding: '4px 10px',
                        }}
                    >
                        {isZh
                            ? `地址栏中的 ${addressDebugMarkers.join('、')} 是工作区自动附加的登录调试标记，并非本次导航携带的接口参数，故不收录进 _url_para。接口参数以本列表为准；如需模拟 URL 参数请在「模拟参数」视图编辑并应用。`
                            : `${addressDebugMarkers.join(', ')} in the address bar is a login debug marker auto-appended by the workspace, not an API param of this navigation, so it is not collected into _url_para. This list is the source of truth; simulate URL params in the Simulate view.`}
                    </div>
                ) : null}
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
                                {originByKey?.[key] ? <OriginTag info={originByKey[key]} isZh={isZh} paramKey={key} /> : null}
                                {originByKey?.[key]?.trigger ? <TriggerTag info={originByKey[key]} isZh={isZh} /> : null}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }, [activeKeySet, addressDebugMarkers, isZh, jsonText, orderedEntries, originByKey, paramEntries.length, viewMode]);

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
