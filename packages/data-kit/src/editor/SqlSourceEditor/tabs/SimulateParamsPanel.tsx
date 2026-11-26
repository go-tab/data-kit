import { DeleteOutlined, PlusOutlined, SendOutlined, UndoOutlined } from '@ant-design/icons';
import { Button, Input, Space, Tooltip } from 'antd';
import React from 'react';
import { useDataSourceAdapters, useDataSourceAppMessage } from '../../../adapters';
import { getAddressDebugMarkers } from './DataTabParamReference';

interface SimulateParamsPanelProps {
    isZh: boolean;
}

interface SimParamRow {
    key: string;
    value: string;
}

const panelStyle: React.CSSProperties = {
    border: '1px solid #d9d9d9',
    borderRadius: 5,
    background: '#fff',
    overflow: 'hidden',
};

const sectionTitleStyle: React.CSSProperties = {
    color: '#334155',
    fontSize: 13,
    fontWeight: 600,
};

const hintBannerStyle: React.CSSProperties = {
    background: '#f8fafc',
    borderBottom: '1px solid #e2e8f0',
    color: '#64748b',
    fontSize: 12,
    lineHeight: 1.6,
    padding: '4px 10px',
};

/** URL 参数整包命名空间前缀：行内固定展示，让使用者一眼看出这是 _url_para 下的 URL 参数 */
const URL_PARA_PREFIX = '_url_para.';

/** 查询串 → 可编辑行：重复键逐值保留（?tag=a&tag=b 两行），与 _url_para 收录口径一致 */
const parseRows = (search: string): SimParamRow[] => {
    const rows: SimParamRow[] = [];
    const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
    query.forEach((value, key) => {
        rows.push({ key, value });
    });
    return rows;
};

/** 可编辑行 → 查询串：空键跳过，重复键 append 保留数组语义 */
const buildSearch = (rows: SimParamRow[]): string => {
    const query = new URLSearchParams();
    rows.forEach(({ key, value }) => {
        const trimmed = key.trim();
        if (trimmed) {
            query.append(trimmed, value);
        }
    });
    const text = query.toString();
    return text ? `?${text}` : '';
};

/** 地址无参数时的预置示例：演示 URL 键值参数的用法（可改可删，应用后才写回地址） */
const EXAMPLE_ROWS: SimParamRow[] = [
    { key: 'user', value: 'admin' },
    { key: 'sk', value: '001' },
];

/** 查询串 → 初始行：有参数按地址解析，无参数给预置示例 */
const initialUrlRows = (search: string): SimParamRow[] => {
    const parsed = parseRows(search);
    return parsed.length > 0 ? parsed : EXAMPLE_ROWS.map((row) => ({ ...row }));
};

/** 已生效模拟参数 → 可编辑行（值统一字符串化展示） */
const paramsToRows = (params: Record<string, any>): SimParamRow[] =>
    Object.entries(params || {}).map(([key, value]) => ({
        key,
        value: typeof value === 'string' ? value : JSON.stringify(value),
    }));

/** 可编辑行 → 键值对象：空键跳过，同名键后值覆盖前值 */
const buildParams = (rows: SimParamRow[]): Record<string, any> => {
    const params: Record<string, any> = {};
    rows.forEach(({ key, value }) => {
        const trimmed = key.trim();
        if (trimmed) {
            params[trimmed] = value;
        }
    });
    return params;
};

/** 模拟其他参数的非法键：__ 保留键与 _url_para 命名空间（后者请走上方 URL 区） */
const isInvalidSharedKey = (key: string) => {
    const trimmed = key.trim();
    return trimmed.startsWith('__') || trimmed === '_url_para' || trimmed.startsWith(URL_PARA_PREFIX);
};

/**
 * 数据页签右栏「模拟参数」视图（看板编辑态抽屉专属），分两个区：
 * - 模拟 URL 参数：键带 _url_para. 前缀展示（运行态整包收录进共享变量 _url_para，
 *   SQL 用 ${para._url_para.键} 消费）；「应用到整板」经宿主路由导航写回页面地址
 *   （保留路径与 hash），等价于手动改地址栏，开发态与发布态同一机制。
 * - 模拟其他参数：直接写当前页面共享变量池（整组替换），SQL 用 ${para.键} 消费，
 *   模拟页头控件/组件导出类共享变量；__ 保留键与 _url_para 命名空间拒收。
 * 两区应用后整板消费组件都随之重取数。真实参数对照请看同栏「页面参数」视图。
 */
export const SimulateParamsPanel: React.FC<SimulateParamsPanelProps> = ({ isZh }) => {
    const adapters = useDataSourceAdapters();
    const message = useDataSourceAppMessage();
    const readSearch = adapters.app.getBoardUrlSearch;
    const applySearch = adapters.app.applyBoardUrlSearch;
    const readSimulated = adapters.app.getBoardSimulatedParams;
    const applySimulated = adapters.app.applyBoardSimulatedParams;

    // ---- 模拟 URL 参数区 ----
    const [urlRows, setUrlRows] = React.useState<SimParamRow[]>(() => initialUrlRows(readSearch?.() ?? ''));
    const currentSearch = readSearch?.() ?? '';
    const nextSearch = buildSearch(urlRows);
    const urlDirty = nextSearch !== currentSearch;
    const urlHasEmptyKey = urlRows.some(({ key }) => !key.trim());
    const urlHasSubjectKeys = urlRows.some(({ key }) => key.trim().startsWith('__'));
    // 地址栏自动附加的调试标记（如 ?user=admin）不在运行态参数里：明示行以导航实际携带为准
    const addressDebugMarkers = getAddressDebugMarkers(currentSearch);
    // 地址无参数且行仍为预置示例原样：提示这是示例而非已生效参数
    const showingExamples =
        !currentSearch &&
        urlRows.length === EXAMPLE_ROWS.length &&
        urlRows.every((row, index) => row.key === EXAMPLE_ROWS[index].key && row.value === EXAMPLE_ROWS[index].value);

    const reloadUrlRows = React.useCallback(() => {
        setUrlRows(initialUrlRows(readSearch?.() ?? ''));
    }, [readSearch]);

    const handleApplyUrl = () => {
        if (!applySearch) {
            return;
        }
        applySearch(nextSearch);
        // 以应用的查询串重建行（丢弃空键等无效编辑）：导航后路由快照即真源，
        // 不立即重读适配器——桥接 effect 在 commit 后才更新，此刻读到的还是旧值。
        setUrlRows(parseRows(nextSearch));
        message.success(
            isZh ? '已应用到整板：URL 参数已写回页面地址，全部组件重新取数' : 'Applied to the whole board: URL params written back to the page address, all widgets refetching',
        );
    };

    // ---- 模拟其他参数区（宿主注入写池适配器时提供） ----
    const sharedEnabled = Boolean(readSimulated && applySimulated);
    const [sharedRows, setSharedRows] = React.useState<SimParamRow[]>(() => paramsToRows(readSimulated?.() ?? {}));
    const currentSharedParams = readSimulated?.() ?? {};
    const nextSharedParams = buildParams(sharedRows);
    const sharedDirty = JSON.stringify(nextSharedParams) !== JSON.stringify(currentSharedParams);
    const sharedHasEmptyKey = sharedRows.some(({ key }) => !key.trim());
    const sharedInvalidKeys = sharedRows.filter(({ key }) => key.trim() && isInvalidSharedKey(key));

    const reloadSharedRows = React.useCallback(() => {
        setSharedRows(paramsToRows(readSimulated?.() ?? {}));
    }, [readSimulated]);

    const handleApplyShared = () => {
        if (!applySimulated) {
            return;
        }
        applySimulated(nextSharedParams);
        setSharedRows(paramsToRows(nextSharedParams));
        message.success(
            isZh ? '已应用到整板：参数已写入页面共享变量池，消费组件重新取数' : 'Applied to the whole board: params written to the page shared pool, consuming widgets refetching',
        );
    };

    if (!readSearch || !applySearch) {
        return null;
    }

    const updateRow = (setter: React.Dispatch<React.SetStateAction<SimParamRow[]>>, index: number, patch: Partial<SimParamRow>) => {
        setter((prev) => prev.map((row, position) => (position === index ? { ...row, ...patch } : row)));
    };

    const renderRow = (
        row: SimParamRow,
        index: number,
        rows: SimParamRow[],
        setter: React.Dispatch<React.SetStateAction<SimParamRow[]>>,
        options: { urlPrefix?: boolean; invalid?: boolean },
    ) => (
        <div
            key={`${row.key || 'empty'}-${index}`}
            style={{
                alignItems: 'center',
                background: options.invalid ? '#eff6ff' : '#fff',
                borderBottom: index === rows.length - 1 ? 'none' : '1px solid #f0f0f0',
                display: 'grid',
                gap: 6,
                gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr) 28px',
                padding: '6px 8px',
            }}
        >
            <div style={{ alignItems: 'center', display: 'flex', gap: 2, minWidth: 0 }}>
                {options.urlPrefix ? (
                    <span
                        style={{
                            color: '#94a3b8',
                            flexShrink: 0,
                            fontFamily: 'Consolas, Monaco, monospace',
                            fontSize: 11,
                        }}
                    >
                        {URL_PARA_PREFIX}
                    </span>
                ) : null}
                <Input
                    placeholder={isZh ? '参数名' : 'param key'}
                    size="small"
                    status={row.key.trim() ? undefined : 'error'}
                    style={{ minWidth: 0 }}
                    value={row.key}
                    onChange={(event) => updateRow(setter, index, { key: event.target.value })}
                />
            </div>
            <Input
                placeholder={isZh ? '参数值' : 'param value'}
                size="small"
                value={row.value}
                onChange={(event) => updateRow(setter, index, { value: event.target.value })}
            />
            <Button
                aria-label={isZh ? '删除参数' : 'Remove param'}
                icon={<DeleteOutlined />}
                size="small"
                type="text"
                onClick={() => setter((prev) => prev.filter((_, position) => position !== index))}
            />
        </div>
    );

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 0, height: '100%', overflowY: 'auto' }}>
            <div
                style={{
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    borderRadius: 5,
                    color: '#64748b',
                    fontSize: 12,
                    lineHeight: 1.7,
                    padding: '6px 10px',
                }}
            >
                {isZh
                    ? '接口不区分参数类型，只认键值参数。模拟 URL 参数：写回页面地址，运行态收录进 _url_para，SQL 用 ${para._url_para.键} 消费；模拟其他参数：写入页面共享变量池，SQL 用 ${para.键} 消费。应用后整板消费组件一起重新取数。'
                    : 'The API accepts key-value params without distinguishing types. URL params are written back to the page address and collected into _url_para (${para._url_para.key}); other params go to the page shared pool (${para.key}). Applying refetches all consuming widgets.'}
            </div>

            {/* ===== 模拟 URL 参数 ===== */}
            <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <Tooltip
                    title={
                        isZh
                            ? '外部嵌入方/深链投递的参数：应用后写回页面地址，运行态整包收录进共享变量 _url_para'
                            : 'Params supplied by embedders/deep links: applied to the page address and collected into _url_para'
                    }
                >
                    <span style={sectionTitleStyle}>{isZh ? '模拟 URL 参数' : 'Simulate URL params'}</span>
                </Tooltip>
                {urlDirty ? (
                    <span style={{ color: '#d97706', fontSize: 12 }}>
                        {isZh ? '有未应用的修改' : 'Unapplied changes'}
                    </span>
                ) : null}
                <Space size={8} style={{ marginLeft: 'auto' }}>
                    <Tooltip title={isZh ? '放弃编辑，重新读取当前页面地址（无参数时恢复预置示例）' : 'Discard edits and reload from the current page address (examples restored when empty)'}>
                        <Button disabled={!urlDirty} icon={<UndoOutlined />} size="small" onClick={reloadUrlRows}>
                            {isZh ? '还原地址' : 'Reload URL'}
                        </Button>
                    </Tooltip>
                    <Tooltip
                        title={
                            urlHasEmptyKey
                                ? isZh
                                    ? '存在空参数名：请先填写或删除空行'
                                    : 'Empty param key: fill it in or remove the row'
                                : isZh
                                ? '把编辑结果写回页面地址（保留路径与 hash），整板重新取数'
                                : 'Write edits back to the page URL (path & hash preserved); the whole board refetches'
                        }
                    >
                        <Button
                            disabled={!urlDirty || urlHasEmptyKey}
                            icon={<SendOutlined />}
                            size="small"
                            type="primary"
                            onClick={handleApplyUrl}
                        >
                            {isZh ? '应用到整板' : 'Apply to board'}
                        </Button>
                    </Tooltip>
                </Space>
            </div>
            <div style={panelStyle}>
                {addressDebugMarkers.length > 0 ? (
                    <div style={{ ...hintBannerStyle, background: '#fffbeb', borderBottom: '1px solid #fde68a', color: '#92400e' }}>
                        {isZh
                            ? `地址栏中的 ${addressDebugMarkers.join('、')} 是工作区自动附加的登录调试标记，不代表运行态参数；下方行以本次导航实际携带的参数为准，编辑后「应用到整板」即成为真实接口参数。`
                            : `${addressDebugMarkers.join(', ')} in the address bar is a login debug marker auto-appended by the workspace, not a runtime param. Rows below reflect what this navigation actually carries; apply to make them real API params.`}
                    </div>
                ) : null}
                {urlHasSubjectKeys ? (
                    <div style={{ ...hintBannerStyle, background: '#eff6ff', borderBottom: '1px solid #bfdbfe', color: '#1e40af' }}>
                        {isZh
                            ? '__ 保留键不接受地址传值：写回后会被运行态拒收，不会进入 _url_para。登录主体请看「页面参数」中的 __username 等键。'
                            : '__ reserved keys are rejected from address params: they will not enter _url_para. See __username etc. in the Page view for the authenticated subject.'}
                    </div>
                ) : null}
                {showingExamples ? (
                    <div style={hintBannerStyle}>
                        {isZh
                            ? '当前地址没有参数，以下为预置示例（演示 URL 键值参数的用法）：可直接修改或删除，点「应用到整板」后生效。'
                            : 'No params on the current address; the rows below are preset examples showing URL key-value param usage. Edit or remove them, then apply to the board.'}
                    </div>
                ) : null}
                {urlRows.length === 0 ? (
                    <div style={{ color: '#8c8c8c', fontSize: 13, padding: '14px 12px', textAlign: 'center' }}>
                        {isZh ? '暂无参数，可添加后应用到整板' : 'No params yet; add some and apply to the board'}
                    </div>
                ) : (
                    urlRows.map((row, index) =>
                        renderRow(row, index, urlRows, setUrlRows, { urlPrefix: true, invalid: row.key.trim().startsWith('__') }),
                    )
                )}
                <div style={{ borderTop: urlRows.length > 0 ? '1px solid #f0f0f0' : 'none', display: 'flex', alignItems: 'center', gap: 8, padding: 8 }}>
                    <Button disabled={urlHasEmptyKey} icon={<PlusOutlined />} size="small" onClick={() => setUrlRows((prev) => [...prev, { key: '', value: '' }])}>
                        {isZh ? '添加参数' : 'Add param'}
                    </Button>
                    <span
                        style={{
                            color: '#94a3b8',
                            fontFamily: 'Consolas, Monaco, monospace',
                            fontSize: 12,
                            marginLeft: 'auto',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {nextSearch || (isZh ? '（无查询参数）' : '(no query)')}
                    </span>
                </div>
            </div>

            {/* ===== 模拟其他参数 ===== */}
            {sharedEnabled ? (
                <>
                    <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                        <Tooltip
                            title={
                                isZh
                                    ? '页面共享变量（页头控件/组件导出类参数）：应用后直接写入页面变量池，SQL 用 ${para.键} 消费'
                                    : 'Page shared variables (header controls / component exports): applied directly to the page pool, consumed via ${para.key}'
                            }
                        >
                            <span style={sectionTitleStyle}>{isZh ? '模拟其他参数' : 'Simulate other params'}</span>
                        </Tooltip>
                        {sharedDirty ? (
                            <span style={{ color: '#d97706', fontSize: 12 }}>
                                {isZh ? '有未应用的修改' : 'Unapplied changes'}
                            </span>
                        ) : null}
                        <Space size={8} style={{ marginLeft: 'auto' }}>
                            <Tooltip title={isZh ? '放弃编辑，重新读取已生效的模拟参数' : 'Discard edits and reload the applied simulated params'}>
                                <Button disabled={!sharedDirty} icon={<UndoOutlined />} size="small" onClick={reloadSharedRows}>
                                    {isZh ? '还原' : 'Reload'}
                                </Button>
                            </Tooltip>
                            <Tooltip
                                title={
                                    sharedHasEmptyKey
                                        ? isZh
                                            ? '存在空参数名：请先填写或删除空行'
                                            : 'Empty param key: fill it in or remove the row'
                                        : sharedInvalidKeys.length > 0
                                        ? isZh
                                            ? '存在不允许模拟的键（__ 保留键 / _url_para 命名空间）'
                                            : 'Keys not allowed for simulation (__ reserved keys / _url_para namespace)'
                                        : isZh
                                        ? '整组替换写入页面共享变量池：本次移除的键会被清场，消费组件重新取数'
                                        : 'Replace the simulated set in the page shared pool: removed keys are cleared, consuming widgets refetch'
                                }
                            >
                                <Button
                                    disabled={!sharedDirty || sharedHasEmptyKey || sharedInvalidKeys.length > 0}
                                    icon={<SendOutlined />}
                                    size="small"
                                    type="primary"
                                    onClick={handleApplyShared}
                                >
                                    {isZh ? '应用到整板' : 'Apply to board'}
                                </Button>
                            </Tooltip>
                        </Space>
                    </div>
                    <div style={panelStyle}>
                        {sharedInvalidKeys.length > 0 ? (
                            <div style={{ ...hintBannerStyle, background: '#eff6ff', borderBottom: '1px solid #bfdbfe', color: '#1e40af' }}>
                                {isZh
                                    ? '__ 保留键由登录态注入，_url_para 命名空间请用上方「模拟 URL 参数」区；这两类键不接受此处模拟。'
                                    : '__ reserved keys come from the session; use the URL section above for the _url_para namespace. Neither can be simulated here.'}
                            </div>
                        ) : null}
                        {sharedRows.length === 0 ? (
                            <div style={{ color: '#8c8c8c', fontSize: 13, padding: '14px 12px', textAlign: 'center' }}>
                                {isZh ? '暂无模拟参数：添加键值后应用，写入页面共享变量池' : 'No simulated params: add key-values and apply to the page shared pool'}
                            </div>
                        ) : (
                            sharedRows.map((row, index) =>
                                renderRow(row, index, sharedRows, setSharedRows, { invalid: isInvalidSharedKey(row.key) }),
                            )
                        )}
                        <div style={{ borderTop: sharedRows.length > 0 ? '1px solid #f0f0f0' : 'none', display: 'flex', alignItems: 'center', gap: 8, padding: 8 }}>
                            <Button disabled={sharedHasEmptyKey} icon={<PlusOutlined />} size="small" onClick={() => setSharedRows((prev) => [...prev, { key: '', value: '' }])}>
                                {isZh ? '添加参数' : 'Add param'}
                            </Button>
                        </div>
                    </div>
                </>
            ) : null}
        </div>
    );
};

export default SimulateParamsPanel;