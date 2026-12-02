import { ExportOutlined, PlusOutlined, UpOutlined } from '@ant-design/icons';
import { Alert, Button, Popover, Tag } from 'antd';
import React, { useMemo } from 'react';
import { useDataSourceAppMessage, useDataSourceExportVariableOwners } from '../../../adapters';
import { parseSqlSourceConfigText, type SqlSourceKind } from '../../../core/sqlSource';
import { SqlSourceThreePaneLayout } from '../ReferenceSidebar';
import { ConfigReferenceWiki } from '../ReferenceSidebar/ConfigReferenceWiki';
import { SqlCodeEditor } from '../monaco/SqlCodeEditor';
import { discoverResultColumns } from '../state/columnDiscovery';

interface ConfigTabProps {
    controlKind?: string;
    defaultConfigHint?: React.ReactNode;
    error?: string | null;
    isUsingGeneratedDefault?: boolean;
    isZh?: boolean;
    kind?: SqlSourceKind;
    onChange: (value: string) => void;
    onSelectionChange?: (hasSelection: boolean) => void;
    /** 本数据源标识（apiRoute 优先，name 兜底），用于在归属查询里排除自己 */
    ownSourceId?: string;
    /** 宿主解析后的参数；builtin-ui 控件此处即实时 payload，用于展示导出变量当前值 */
    params?: Record<string, any>;
    readOnly?: boolean;
    /** 最近一次查询结果的列键（columnOrder）；table 配置页据此提供「从查询结果补列」 */
    resultColumnKeys?: string[];
    /** 值来源：builtin-ui 显示导出变量实时值；SQL 源显示「运行期产生」 */
    valueOrigin?: 'sql' | 'builtin-ui';
    value: string;
}

/** 导出契约条目：exportFields=页面级变量，sharedExportFields=跨页共享变量。 */
interface ExportContractEntry {
    /** 与运行时口径一致：enabled 为 true 且 field/variableName 齐备才参与导出 */
    active: boolean;
    field: string;
    scope: 'page' | 'shared';
    variableName: string;
}

/** 从配置文本解析全部导出契约条目（exportFields + sharedExportFields）。 */
const collectExportEntries = (configText: string): ExportContractEntry[] => {
    try {
        const config = parseSqlSourceConfigText(configText) as Record<string, any>;
        const read = (list: unknown, scope: 'page' | 'shared'): ExportContractEntry[] =>
            (Array.isArray(list) ? list : [])
                .map((item: any) => {
                    const field = String(item?.field || '').trim();
                    const variableName = String(item?.variableName || '').trim();
                    return {
                        active: item?.enabled === true && Boolean(field) && Boolean(variableName),
                        field,
                        scope,
                        variableName,
                    };
                })
                .filter((entry: ExportContractEntry) => Boolean(entry.variableName));
        return [...read(config?.exportFields, 'page'), ...read(config?.sharedExportFields, 'shared')];
    } catch {
        // 配置文本非法时交给 JSON 报错提示，这里不做冲突检测与导出预览
        return [];
    }
};

/** 导出变量当前值格式化：空值不显示；对象退化为 JSON。 */
const formatExportChipValue = (value: unknown): string | undefined => {
    if (value === undefined || value === null || value === '') {
        return undefined;
    }
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    try {
        return JSON.stringify(value);
    } catch {
        return String(value);
    }
};

export const ConfigTab: React.FC<ConfigTabProps> = ({
    controlKind,
    defaultConfigHint,
    error,
    isUsingGeneratedDefault = false,
    isZh = true,
    kind,
    onChange,
    onSelectionChange,
    ownSourceId,
    params,
    readOnly = false,
    resultColumnKeys,
    valueOrigin,
    value,
}) => {
    const message = useDataSourceAppMessage();
    const selectedCategory: SqlSourceKind = kind || 'indicator';
    const referenceBody = useMemo(
        () => <ConfigReferenceWiki kind={selectedCategory} onApplyTemplate={onChange} readOnly={readOnly} />,
        [onChange, readOnly, selectedCategory],
    );

    // 列发现：table 且有查询结果时展示「从查询结果补列」。解析失败不展示数量，
    // 点击时再解析并给出明确报错，绝不改动用户原文。
    const columnDiscovery = useMemo(() => {
        if (selectedCategory !== 'table' || !resultColumnKeys || resultColumnKeys.length === 0) {
            return null;
        }
        try {
            return discoverResultColumns(value, resultColumnKeys);
        } catch {
            return null;
        }
    }, [resultColumnKeys, selectedCategory, value]);
    const showColumnDiscovery = selectedCategory === 'table' && (resultColumnKeys?.length ?? 0) > 0;
    const handleDiscoverColumns = () => {
        try {
            const { missingKeys, nextText } = discoverResultColumns(value, resultColumnKeys || []);
            if (missingKeys.length === 0) {
                message.info(isZh ? '查询结果列均已在配置中' : 'All result columns are already configured');
                return;
            }
            onChange(nextText);
            message.success(
                isZh ? `已补 ${missingKeys.length} 列：${missingKeys.join('、')}` : `Added ${missingKeys.length} column(s): ${missingKeys.join(', ')}`,
            );
        } catch (error: any) {
            message.error(
                isZh
                    ? `配置 JSON 解析失败，请先修正后再补列：${error?.message || error}`
                    : `Config JSON is invalid, fix it before adding columns: ${error?.message || error}`,
            );
        }
    };

    // 导出契约面板 + 同名导出冲突检测共用同一份解析结果。
    // 运行时同名导出"先到先得"，后注册方的整组导出会被拒绝，属于配置错误，应在编辑期发现。
    const exportEntries = useMemo(() => collectExportEntries(value), [value]);
    const exportVariableNames = useMemo(
        () => exportEntries.map((entry) => entry.variableName).filter(Boolean),
        [exportEntries],
    );
    const exportVariableOwners = useDataSourceExportVariableOwners(exportVariableNames);
    const exportConflicts = useMemo(
        () =>
            Object.entries(exportVariableOwners)
                .filter(([, ownerSourceId]) => ownerSourceId && ownerSourceId !== ownSourceId)
                .map(([variableName, ownerSourceId]) => ({ variableName, ownerSourceId })),
        [exportVariableOwners, ownSourceId],
    );

    // 导出行实时值：仅 builtin-ui 控件在编辑器里持有实时 payload（宿主经 params 传入）；
    // SQL 源的导出值运行期才由选中行产生，编辑期不显示当前值
    const exportRows = useMemo(
        () =>
            exportEntries.map((entry) => ({
                entry,
                valueText:
                    valueOrigin === 'builtin-ui' && params
                        ? formatExportChipValue(params[entry.field] ?? params[entry.variableName])
                        : undefined,
            })),
        [exportEntries, params, valueOrigin],
    );
    // 链路说明长文案随弹出详情按需展示，不再常驻编辑器上方
    const exportFlowText =
        valueOrigin === 'builtin-ui'
            ? isZh
                ? '选中值由控件内置 UI 在前端产生，按上表映射写入页面级变量（标「共享」的写入跨页共享变量）；本页其他数据源 SQL 可用 {{变量名}} 引用。'
                : 'The built-in UI produces the value in the frontend and writes it to page variables per the mapping above ("shared" entries go to cross-page shared variables); other SQL sources on this page can reference it via {{variableName}}.'
            : isZh
            ? '运行期由选中行按上表映射写入页面级变量（标「共享」的写入跨页共享变量）；其他数据源 SQL 可用 {{变量名}} 引用。'
            : 'At runtime the selected row is written to page variables per the mapping above ("shared" entries go to cross-page shared variables); other SQL sources can reference it via {{variableName}}.';

    return (
        <div
            style={{
                padding: 16,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                background: '#fff',
                overflow: 'hidden',
                minHeight: 0,
            }}
        >
            {/* 宿主传入的配置页说明横幅（如内置日期/时间控件声明「值由 UI 产生、SQL 不参与运行」）；
                未传入时不渲染，普通 SQL 驱动组件不受影响 */}
            {defaultConfigHint ? <Alert type="info" showIcon title={defaultConfigHint} /> : null}
            {error ? <Alert type="error" showIcon title={error} /> : null}
            {exportConflicts.length > 0 ? (
                <Alert
                    type="warning"
                    showIcon
                    title={
                        isZh
                            ? `导出变量名与本页其它数据源冲突：${exportConflicts
                                  .map((item) => `${item.variableName}（已被 ${item.ownerSourceId} 导出）`)
                                  .join('、')}。同一页面同名导出变量只允许一个数据源持有，运行时先到先得，本源的整组导出会被拒绝。请为变量名加上数据集前缀（如 my_table.selected_row_id）。`
                            : `Export variable name conflict: ${exportConflicts
                                  .map((item) => `${item.variableName} (owned by ${item.ownerSourceId})`)
                                  .join(', ')}. Only one source per page may export a given variable name; the runtime keeps the first owner and rejects this source's exports. Add a dataset prefix (e.g. my_table.selected_row_id).`
                    }
                />
            ) : null}
            <SqlSourceThreePaneLayout
                leftTitle=""
                leftPane={
                    <div
                        style={{
                            height: '100%',
                            minHeight: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            border: '1px solid #d9d9d9',
                            borderRadius: 5,
                            overflow: 'hidden',
                        }}
                    >
                        {/* 列发现工具栏：保留已有列条目，只把结果中缺失的键追加进 columns */}
                        {showColumnDiscovery ? (
                            <div
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    padding: '6px 8px',
                                    borderBottom: '1px solid #e2e8f0',
                                    background: '#f8fafc',
                                    flexShrink: 0,
                                }}
                            >
                                <Button size="small" icon={<PlusOutlined />} disabled={readOnly} onClick={handleDiscoverColumns}>
                                    {isZh ? '从查询结果补列' : 'Add result columns'}
                                    {columnDiscovery && columnDiscovery.missingKeys.length > 0
                                        ? `（${columnDiscovery.missingKeys.length}）`
                                        : ''}
                                </Button>
                                <span style={{ fontSize: 12, color: '#64748b' }}>
                                    {isZh
                                        ? 'SQL 新增字段后运行一次，点这里把结果列并入 columns（已有条目不动）'
                                        : 'Run the SQL once, then merge result columns into columns (existing entries untouched)'}
                                </span>
                            </div>
                        ) : null}
                        <div style={{ flex: 1, minHeight: 0 }}>
                            <SqlCodeEditor
                                active={true}
                                sql={value}
                                setSql={onChange}
                                onSelectionChange={onSelectionChange}
                                readOnly={readOnly}
                                language="json"
                                options={{ minimap: { enabled: false }, lineNumbers: 'on' }}
                            />
                        </div>
                    </div>
                }
                readOnly={readOnly}
                referenceBody={referenceBody}
                referenceCards={[]}
                referenceTitle=""
                selectedCategory={selectedCategory}
            />
            {/* 输出契约状态条：单行附着在配置页底部，不挤占编辑器高度；悬停/点击弹出完整
                映射表与链路说明。与数据页签的输入参数侧栏构成方向对偶。无导出配置时不渲染。 */}
            {exportRows.length > 0 ? (
                <Popover
                    placement="topRight"
                    trigger={['hover', 'click']}
                    mouseEnterDelay={0.15}
                    title={isZh ? '导出契约（payload 字段 → 变量）' : 'Export contract (payload field → variable)'}
                    content={
                        <div style={{ width: 420, maxWidth: '70vw', display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {exportRows.map(({ entry, valueText }, index) => {
                                const scopeLabel =
                                    entry.scope === 'shared' ? (isZh ? '共享' : 'shared') : isZh ? '页面级' : 'page';
                                const stateText = !entry.active
                                    ? isZh
                                        ? '已停用（运行时不导出）'
                                        : 'disabled (not exported)'
                                    : valueText !== undefined
                                    ? `= ${valueText}`
                                    : valueOrigin === 'builtin-ui'
                                    ? isZh
                                        ? '待产生'
                                        : 'pending'
                                    : isZh
                                    ? '运行期产生'
                                    : 'at runtime';
                                return (
                                    <div
                                        key={`${entry.scope}:${entry.variableName}:${index}`}
                                        style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}
                                    >
                                        <code
                                            style={{
                                                flex: '0 0 30%',
                                                color: '#64748b',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {entry.field || '—'}
                                        </code>
                                        <span style={{ color: '#94a3b8', flexShrink: 0 }}>→</span>
                                        <span
                                            style={{
                                                fontWeight: 600,
                                                color: entry.active ? '#334155' : '#94a3b8',
                                                textDecoration: entry.active ? undefined : 'line-through',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                                whiteSpace: 'nowrap',
                                            }}
                                        >
                                            {entry.variableName}
                                        </span>
                                        <Tag
                                            color={
                                                entry.active
                                                    ? entry.scope === 'shared'
                                                        ? 'geekblue'
                                                        : 'green'
                                                    : 'default'
                                            }
                                            style={{ margin: 0, flexShrink: 0 }}
                                        >
                                            {scopeLabel}
                                        </Tag>
                                        <span
                                            style={{
                                                marginLeft: 'auto',
                                                flexShrink: 0,
                                                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                                                color: entry.active ? '#0f172a' : '#94a3b8',
                                            }}
                                        >
                                            {stateText}
                                        </span>
                                    </div>
                                );
                            })}
                            <div
                                style={{
                                    borderTop: '1px solid #e2e8f0',
                                    marginTop: 2,
                                    paddingTop: 8,
                                    fontSize: 12,
                                    color: '#64748b',
                                    lineHeight: 1.6,
                                }}
                            >
                                {exportFlowText}
                            </div>
                        </div>
                    }
                >
                    <div
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            padding: '4px 12px',
                            minHeight: 30,
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: 6,
                            flexShrink: 0,
                            cursor: 'default',
                        }}
                    >
                        <span
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                fontSize: 12,
                                fontWeight: 600,
                                color: '#334155',
                                flexShrink: 0,
                            }}
                        >
                            <ExportOutlined style={{ color: '#16a34a' }} />
                            {isZh ? '对外导出' : 'Exports'}
                        </span>
                        <div
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                flex: 1,
                                minWidth: 0,
                                overflow: 'hidden',
                                whiteSpace: 'nowrap',
                                fontSize: 12,
                            }}
                        >
                            {exportRows.map(({ entry, valueText }, index) => (
                                <React.Fragment key={`${entry.scope}:${entry.variableName}:${index}`}>
                                    {index > 0 ? (
                                        <span style={{ color: '#cbd5e1', flexShrink: 0 }}>·</span>
                                    ) : null}
                                    <span
                                        style={{
                                            flexShrink: 0,
                                            opacity: entry.active ? 1 : 0.5,
                                            textDecoration: entry.active ? undefined : 'line-through',
                                        }}
                                    >
                                        <span style={{ color: '#64748b' }}>{entry.variableName}</span>
                                        {valueOrigin === 'builtin-ui' && entry.active ? (
                                            <>
                                                <span style={{ color: '#94a3b8' }}>=</span>
                                                <span
                                                    style={{
                                                        color: entry.scope === 'shared' ? '#2f54eb' : '#16a34a',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {valueText ?? '—'}
                                                </span>
                                            </>
                                        ) : null}
                                    </span>
                                </React.Fragment>
                            ))}
                        </div>
                        <span
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                fontSize: 12,
                                color: '#64748b',
                                flexShrink: 0,
                            }}
                        >
                            {exportRows.length}
                            {isZh ? '项' : 'items'}
                            <UpOutlined style={{ fontSize: 10 }} />
                        </span>
                    </div>
                </Popover>
            ) : null}
        </div>
    );
};
