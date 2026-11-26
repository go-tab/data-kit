import { CodeOutlined, CopyOutlined, DiffOutlined, EditOutlined, ThunderboltOutlined, UnorderedListOutlined, WarningOutlined } from '@ant-design/icons';
import { Alert, Button, ConfigProvider, Segmented, Space, Spin, Tooltip, theme as antdTheme, message as antdMessage } from 'antd';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useDataSourceAdapters, useDataSourceBoardParamProvenance } from '../../../adapters';
import { getDataSourceAdapters } from '../../../adapters/context';
import type { SqlSourceKind } from '../../../core/sqlSource';
import { MockParamsEditor } from './MockParamsEditor';
import { SimulateParamsPanel } from './SimulateParamsPanel';
import { getAddressDebugMarkers, useDataTabParamReference } from './DataTabParamReference';
import { SqlSourceThreePaneLayout } from '../ReferenceSidebar';
import { SqlCodeEditor } from '../monaco/SqlCodeEditor';
import { SqlDiffModal } from '../monaco/SqlDiffModal';
import { copyTextToClipboard } from '../SqlResultsPanel/helpers';
import type { SqlEditorSqlViewMode } from '../sqlSourceEditorParts/types';
import type { SqlEditorRunRequest } from '../types';

interface DataTabProps {
    active: boolean;
    compiledFromSql?: string;
    compiledSql?: string;
    compiling?: boolean;
    /** 当前选中的数据源 ID，用于「运行 SQL」把可执行语句送到查询工作台。 */
    datasourceId?: number;
    /** 页面级依赖图检测到的循环依赖路径（如 ['A','B','A']），有环时在顶部警示 */
    dependencyCyclePath?: string[] | null;
    /**
     * 本数据源自己导出的变量名：参数列表中默认隐藏,避免"自己引用自己"的误导；
     * 但若自身 SQL 确实消费了它（自引用回路）,仍会展示并打「循环」标签。
     */
    excludedParamKeys?: string[];
    kind?: SqlSourceKind;
    onChange: (value: string) => void;
    onBlockedEdit?: () => void;
    /**
     * 就地执行一段可执行 SQL（参数已渲染），结果直接写入抽屉下方结果面板。
     * 未注入时不提供「运行选中 / 运行整段」菜单项。
     */
    onExecuteSql?: (payload: { mode: 'selection' | 'full'; sql: string }) => void | Promise<void>;
    onRequestCompile?: () => void;
    onSelectionChange?: (hasSelection: boolean) => void;
    onSqlViewModeChange?: (mode: SqlEditorSqlViewMode) => void;
    params?: Record<string, any>;
    readOnly?: boolean;
    /** 当前数据源的 apiRoute：用于把「当前组件自己产出」与「其它组件的共享变量」区分开 */
    sourceRoute?: string;
    sqlViewMode?: SqlEditorSqlViewMode;
    usedParamKeys?: string[];
    value: string;
    /** ===== 页面参数 / 参数列表 / 模拟参数（宿主传入回调后启用；缺省保持旧版只读参数面板） ===== */
    /** 宿主入口形态：仅看板抽屉（drawer）提供「模拟参数」视图（整板接口参数模拟） */
    mode?: 'drawer' | 'page';
    /** 当前 paramSourceMode='mock' 时展示的可编辑参数列表（持久化到 sql_snippets.params） */
    mockParams?: Record<string, any>;
    /** 参数列表未覆盖的 SQL 占位符键（在切换器与补齐按钮上提示数量） */
    missingMockKeys?: string[];
    /** 一键把 missingMockKeys 补进参数列表 */
    onFillMissingMockParams?: () => void;
    onMockParamsChange?: (next: Record<string, any>) => void;
    onParamSourceModeChange?: (mode: 'mock' | 'page' | 'simulate') => void;
    /**
     * 参数列表是否只读（与 SQL 主编辑区的编辑锁解耦）：
     * - /sqls 列表 → 详情页（API 视角，mode=page）：false，预设测试值直接可编辑；
     * - 看板右键「查看数据源」（mode=drawer）：跟随编辑锁（!editUnlocked），防止板上误改。
     */
    mockReadOnly?: boolean;
    /**
     * 看板页面挂载时的真实页面参数（只读展示）：页面变量池（shared 共享 + local 局部导出）
     * 与宿主组件自持状态参数（筛选/选中行等，drawer 场景）的运行时同序合并结果。
     */
    pageParams?: Record<string, any>;
    paramSourceMode?: 'mock' | 'page' | 'simulate';
}

/**
 * 数据标签页组件,提供 SQL 编辑和看板全局参数查看功能
 *
 * 该组件实现了三栏布局,包括:
 * - 左侧:SQL 主编辑区,支持「模板 ⇄ 可执行 SQL」两种视图
 *   (模板视图可编辑;可执行视图只读,展示参数替换后的 SQL,支持对照/复制)
 * - 右侧:当前看板传入这个数据源的全局参数
 *
 * @param active - 组件是否处于激活状态,用于触发编辑器布局更新
 * @param compiledFromSql - 生成当前可执行 SQL 时所用的模板,用于判断是否过期
 * @param compiledSql - 参数替换后的可执行 SQL
 * @param compiling - 是否正在生成可执行 SQL
 * @param kind - SQL 源类型,可选值为 'indicator' | 'chart' | 'table' | 'select'
 * @param onChange - SQL 内容变更回调函数,接收新的 SQL 字符串作为参数
 * @param onRequestCompile - 请求重新生成可执行 SQL(切到可执行视图且内容缺失/过期时自动触发)
 * @param onSelectionChange - 编辑器选区变更回调函数,当用户在编辑器中选择文本时触发,
 *                           参数为布尔值表示是否有选中的文本
 * @param onSqlViewModeChange - 主编辑区视图切换回调
 * @param params - 当前看板解析后的全局参数
 * @param readOnly - 是否为只读模式,默认 false,只读模式下禁止编辑和填入模板
 * @param sqlViewMode - 主编辑区当前视图:template(模板) / executable(可执行 SQL)
 * @param usedParamKeys - 当前 SQL 中已使用的参数键
 * @param value - 当前 SQL 模板内容
 *
 * @returns React 组件,渲染包含 SQL 编辑器和全局参数侧栏的数据标签页
 */
export const DataTab: React.FC<DataTabProps> = ({
    active,
    compiledFromSql,
    compiledSql,
    compiling = false,
    datasourceId,
    dependencyCyclePath,
    excludedParamKeys,
    kind,
    onChange,
    onBlockedEdit,
    onExecuteSql,
    onRequestCompile,
    onSelectionChange,
    onSqlViewModeChange,
    params,
    readOnly = false,
    sourceRoute,
    sqlViewMode = 'template',
    usedParamKeys,
    value,
    mode,
    mockParams,
    missingMockKeys,
    onFillMissingMockParams,
    onMockParamsChange,
    onParamSourceModeChange,
    mockReadOnly,
    pageParams,
    paramSourceMode = 'mock',
}) => {
    const { i18n } = useTranslation();
    const { token } = antdTheme.useToken();
    const isZh = i18n.resolvedLanguage?.startsWith('zh') ?? true;
    const selectedCategory: SqlSourceKind = kind || 'indicator';
    // 右键菜单三项：前两项就地执行（结果直接进抽屉下方结果面板，和顶部「运行」同一块面板），
    // 第三项才把可执行 SQL 送到宿主查询工作台（新标签页），用于收藏/多标签对比。
    const handleRunSql = React.useCallback(
        (payload: SqlEditorRunRequest) => {
            if (payload.target === 'inline') {
                if (!onExecuteSql) {
                    antdMessage.warning('当前环境未接入查询执行');
                    return;
                }
                void onExecuteSql({ mode: payload.mode, sql: payload.sql });
                return;
            }
            // data-kit 不感知宿主路由：草稿交给宿主注入的 openQueryDraft。
            const openQueryDraft = getDataSourceAdapters().app.openQueryDraft;
            if (!openQueryDraft) {
                antdMessage.warning('当前环境未接入查询工作台');
                return;
            }
            void openQueryDraft({
                datasourceID: datasourceId,
                mode: payload.mode,
                sql: payload.sql,
                title: payload.mode === 'selection' ? '选中 SQL' : '查询',
            });
        },
        [datasourceId, onExecuteSql],
    );
    // 宿主提供切换回调时进入「页面参数 / 参数列表 / 模拟参数」三视图交互模式；只读面板用于展示真实页面参数
    const paramModeInteractive = Boolean(onMockParamsChange && onParamSourceModeChange);
    // 「模拟参数」视图门控：仅看板抽屉场景（页面模式无整板运行态）且宿主注入了地址参数读写适配器
    const adapters = useDataSourceAdapters();
    const simulateEnabled =
        mode === 'drawer' && Boolean(adapters.app.getBoardUrlSearch && adapters.app.applyBoardUrlSearch);
    // 页面变量来源（shared/local + 生产方）：驱动参数行的「共享/局部/自身/循环」标签；宿主未注入时为 null（不打标签）
    const paramProvenance = useDataSourceBoardParamProvenance();
    // 地址栏与运行态路由快照不一致的键（工作区自动附加的 ?user 调试标记）：
    // 仅看板上下文（宿主注入地址读适配器）才比对，避免独立编辑页误报
    const addressDebugMarkers = adapters.app.getBoardUrlSearch
        ? getAddressDebugMarkers(adapters.app.getBoardUrlSearch())
        : [];
    const { referenceBody, referenceHeaderExtra } = useDataTabParamReference({
        addressDebugMarkers,
        excludedParamKeys,
        isZh,
        params: paramModeInteractive ? pageParams ?? {} : params,
        paramProvenance,
        sourceRoute,
        usedParamKeys,
    });
    const showMockEditor = paramModeInteractive && paramSourceMode === 'mock';
    const showSimulatePanel = paramModeInteractive && simulateEnabled && paramSourceMode === 'simulate';
    const effectiveMockReadOnly = mockReadOnly ?? readOnly;
    // 参数列表同样支持 列表/JSON/复制：列表=可编辑行，JSON=只读快照（与页面参数视图口径一致）
    const [mockViewMode, setMockViewMode] = React.useState<'list' | 'json'>('list');
    const mockJsonText = React.useMemo(() => {
        try {
            return JSON.stringify(mockParams || {}, null, 2);
        } catch {
            return '{}';
        }
    }, [mockParams]);
    const handleCopyMockJson = React.useCallback(async () => {
        try {
            await copyTextToClipboard(mockJsonText);
            antdMessage.success(isZh ? '参数列表 JSON 已复制' : 'Param list JSON copied');
        } catch {
            antdMessage.error(isZh ? '复制失败' : 'Copy failed');
        }
    }, [isZh, mockJsonText]);
    const pageParamsEmpty = Object.keys(pageParams || {}).length === 0;
    const activeReferenceBody = showSimulatePanel ? (
        <SimulateParamsPanel isZh={isZh} />
    ) : showMockEditor ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {effectiveMockReadOnly ? (
                <div
                    style={{
                        background: '#fff7ed',
                        border: '1px solid #fed7aa',
                        borderRadius: 5,
                        color: '#9a3412',
                        fontSize: 12,
                        lineHeight: 1.6,
                        padding: '4px 8px',
                    }}
                >
                    {isZh
                        ? '看板右键入口默认只读参数列表：点击头部「编辑」解锁后可修改（保存随编辑器统一提交）。'
                        : 'Param list is read-only from the board context: click Edit in the header to unlock.'}
                </div>
            ) : null}
            {mockViewMode === 'json' ? (
                <div
                    style={{
                        border: '1px solid #d9d9d9',
                        borderRadius: 5,
                        background: '#fff',
                        overflow: 'hidden',
                        minHeight: 120,
                    }}
                >
                    <div style={{ maxHeight: '100%', overflowY: 'auto' }}>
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
                            {mockJsonText}
                        </pre>
                    </div>
                </div>
            ) : (
                <MockParamsEditor
                    isZh={isZh}
                    missingKeys={missingMockKeys || []}
                    readOnly={effectiveMockReadOnly}
                    usedKeys={usedParamKeys}
                    value={mockParams || {}}
                    onChange={onMockParamsChange || (() => {})}
                    onFillMissing={onFillMissingMockParams}
                />
            )}
        </div>
    ) : paramModeInteractive && pageParamsEmpty ? (
        <div
            style={{
                border: '1px solid #d9d9d9',
                borderRadius: 5,
                background: '#fff',
                color: '#8c8c8c',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: 120,
                padding: 16,
                fontSize: 13,
                textAlign: 'center',
            }}
        >
            {isZh
                ? '页面参数为空：当前从接口视角进入，未挂载看板页面上下文；切回「参数列表」即可测试。'
                : 'No live page params: opened from the API workspace without board context. Switch back to the param list to test.'}
        </div>
    ) : referenceBody;
    const activeReferenceHeaderExtra = paramModeInteractive ? (
        <Space size={8}>
            {/* 选中态用主色实底 + 白字：一眼能看出当前取值来源，且跟随管理端主题主色 */}
            <ConfigProvider
                theme={{
                    components: {
                        Segmented: {
                            itemColor: token.colorTextSecondary,
                            itemSelectedBg: token.colorPrimary,
                            itemSelectedColor: '#fff',
                        },
                    },
                }}
            >
            <Segmented
                options={[
                    {
                        label: (
                            <Tooltip
                                title={
                                    isZh
                                        ? '真实页面参数：页面变量池（共享/局部导出）+ 宿主组件自持状态参数（筛选/选中行等）的实时取值，只读；每行带来源标签（共享/局部/自身/循环），hover 查看数据流向；从看板右键查看数据源进入时默认选中'
                                        : 'Live page params from the mounted board page (read-only), each row tagged with its origin (shared/local/self/loop)'
                                }
                            >
                                <span>{isZh ? '页面参数' : 'Page'}</span>
                            </Tooltip>
                        ),
                        value: 'page',
                    },
                    {
                        label: (
                            <Tooltip
                                title={
                                    isZh
                                        ? '参数列表（sql_snippets.params）：数据 API 视角的预设测试值，可编辑、随保存持久化；从 /sqls 列表进入调试页时默认选中'
                                        : 'Param list (sql_snippets.params): preset values for API-only testing'
                                }
                            >
                                <span>
                                    {isZh ? '参数列表' : 'List'}
                                    {(missingMockKeys || []).length > 0 ? `(${missingMockKeys!.length})` : ''}
                                </span>
                            </Tooltip>
                        ),
                        value: 'mock',
                    },
                    ...(simulateEnabled
                        ? [
                              {
                                  label: (
                                      <Tooltip
                                          title={
                                              isZh
                                                  ? '模拟参数：编辑真实接口参数并应用到整板（写回页面地址后全部组件重新取数）；仅看板右键入口提供'
                                                  : 'Simulate: edit real API params and apply to the whole board (written back to the page address, all widgets refetch); board drawer only'
                                          }
                                      >
                                          <span>{isZh ? '模拟参数' : 'Simulate'}</span>
                                      </Tooltip>
                                  ),
                                  value: 'simulate',
                              },
                          ]
                        : []),
                ]}
                size="small"
                value={showSimulatePanel ? 'simulate' : showMockEditor ? 'mock' : 'page'}
                onChange={(next) => onParamSourceModeChange?.(next as 'mock' | 'page' | 'simulate')}
            />
            </ConfigProvider>
            {showMockEditor ? (
                <>
                    <Space.Compact size="small">
                        <Tooltip title={isZh ? '列表模式（可编辑）' : 'List mode (editable)'}>
                            <Button
                                icon={<UnorderedListOutlined />}
                                size="small"
                                type={mockViewMode === 'list' ? 'primary' : 'default'}
                                onClick={() => setMockViewMode('list')}
                            />
                        </Tooltip>
                        <Tooltip title={isZh ? 'JSON 模式（只读快照）' : 'JSON mode (read-only)'}>
                            <Button
                                icon={<CodeOutlined />}
                                size="small"
                                type={mockViewMode === 'json' ? 'primary' : 'default'}
                                onClick={() => setMockViewMode('json')}
                            />
                        </Tooltip>
                    </Space.Compact>
                    <Tooltip title={isZh ? '复制参数列表 JSON' : 'Copy param list JSON'}>
                        <Button icon={<CopyOutlined />} size="small" onClick={() => void handleCopyMockJson()} />
                    </Tooltip>
                </>
            ) : showSimulatePanel ? null : referenceHeaderExtra}
        </Space>
    ) : referenceHeaderExtra;
    const isExecutableView = sqlViewMode === 'executable';
    const executableSql = compiledSql ?? '';
    // 模板在生成之后又被编辑过:可执行 SQL 已过期,需要重新生成
    const isStale = Boolean(executableSql) && value !== compiledFromSql;
    const [diffOpen, setDiffOpen] = React.useState(false);

    const noopSetSql = React.useCallback(() => {}, []);

    const handleViewModeChange = React.useCallback(
        (next: SqlEditorSqlViewMode) => {
            onSqlViewModeChange?.(next);
            if (next === 'executable' && (!executableSql || isStale)) {
                // 切到可执行视图时若内容缺失或已过期,自动重新生成,保证展示与当前模板一致
                onRequestCompile?.();
            }
        },
        [executableSql, isStale, onRequestCompile, onSqlViewModeChange],
    );

    const handleCopyExecutable = React.useCallback(async () => {
        try {
            await copyTextToClipboard(executableSql);
            antdMessage.success(isZh ? '可执行 SQL 已复制' : 'Executable SQL copied');
        } catch (error) {
            console.error('Failed to copy executable SQL:', error);
            antdMessage.error(isZh ? '复制失败' : 'Copy failed');
        }
    }, [executableSql, isZh]);

    // 「对照」:先直接切到可执行视图,再打开对照弹窗(模板视图下也提供此入口)
    const handleOpenDiff = React.useCallback(() => {
        handleViewModeChange('executable');
        setDiffOpen(true);
    }, [handleViewModeChange]);

    const toolbar = (
        <div
            style={{
                alignItems: 'center',
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                marginBottom: 8,
                minHeight: 24,
            }}
        >
            <ConfigProvider
                theme={{
                    components: {
                        Segmented: {
                            // 选中项背景加深,与未选中轨道拉开对比(默认色太浅,看不出当前处于哪个视图)
                            itemSelectedBg: '#a8cfff',
                            itemSelectedColor: '#0b5aa5',
                            trackBg: '#eef3f9',
                            itemColor: '#64748b',
                            itemHoverColor: '#1f1f1f',
                        },
                    },
                }}
            >
                <Segmented
                    onChange={(next) => handleViewModeChange(next as SqlEditorSqlViewMode)}
                    options={[
                        {
                            // 纯 icon 切换:模板(铅笔) / 可执行 SQL(闪电),含义靠 Tooltip 说明
                            label: (
                                <Tooltip title={isZh ? '模板（含参数占位，可编辑）' : 'Template (with params, editable)'}>
                                    <EditOutlined />
                                </Tooltip>
                            ),
                            value: 'template',
                        },
                        {
                            label: (
                                <Tooltip
                                    title={isZh ? '可执行 SQL（参数已替换，只读）' : 'Executable SQL (params replaced, read-only)'}
                                >
                                    <ThunderboltOutlined />
                                </Tooltip>
                            ),
                            value: 'executable',
                        },
                    ]}
                    size="small"
                    value={sqlViewMode}
                />
            </ConfigProvider>
            {isStale && !compiling ? (
                <Tooltip
                    title={
                        isZh
                            ? '模板已修改,可执行 SQL 已过期;切到「可执行 SQL」视图会自动重新生成'
                            : 'Template changed; executable SQL is stale and regenerates when selected'
                    }
                >
                    <span
                        style={{
                            alignItems: 'center',
                            color: '#d46b08',
                            display: 'inline-flex',
                            fontSize: 12,
                            gap: 4,
                        }}
                    >
                        <WarningOutlined />
                        {isZh ? '模板已修改' : 'Template changed'}
                    </span>
                </Tooltip>
            ) : null}
            {value.trim() ? (
                <span style={{ display: 'inline-flex', gap: 4, marginLeft: 'auto' }}>
                    <Tooltip
                        title={
                            executableSql && !compiling
                                ? isZh
                                    ? '模板 ⇄ 可执行 SQL 对照（点击后切到可执行视图）'
                                    : 'Diff template vs executable SQL (switches to executable view)'
                                : isZh
                                  ? '正在生成可执行 SQL…'
                                  : 'Generating executable SQL…'
                        }
                    >
                        <Button
                            icon={<DiffOutlined />}
                            onClick={handleOpenDiff}
                            size="small"
                            disabled={!executableSql || compiling}
                        />
                    </Tooltip>
                    <Tooltip
                        title={
                            executableSql && !compiling
                                ? isZh
                                    ? '复制可执行 SQL'
                                    : 'Copy executable SQL'
                                : isZh
                                  ? '正在生成可执行 SQL…'
                                  : 'Generating executable SQL…'
                        }
                    >
                        <Button
                            icon={<CopyOutlined />}
                            onClick={() => void handleCopyExecutable()}
                            size="small"
                            disabled={!executableSql || compiling}
                        />
                    </Tooltip>
                </span>
            ) : null}
        </div>
    );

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
            {dependencyCyclePath && dependencyCyclePath.length > 0 ? (
                <Alert
                    title={
                        isZh
                            ? `检测到循环依赖：${dependencyCyclePath.join(' → ')}。相关查询已停止，请移除 SQL 中造成环的参数引用（本数据源导出的变量供其它组件消费，不应被自己或上游依赖方回引）。`
                            : `Circular dependency detected: ${dependencyCyclePath.join(' → ')}. Related queries are disabled; remove the param reference that forms the cycle.`
                    }
                    showIcon
                    type="warning"
                />
            ) : null}
            <SqlSourceThreePaneLayout
                leftTitle=""
                leftPane={
                    <div
                        style={{
                            display: 'flex',
                            flexDirection: 'column',
                            height: '100%',
                            minHeight: 0,
                            overflow: 'hidden',
                        }}
                    >
                        {toolbar}
                        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', position: 'relative' }}>
                            {/* 同一个编辑器实例在两种视图间切换:模板视图可编辑,
                                可执行视图只读展示参数替换后的 SQL(外部同步 effect 负责换内容) */}
                            <SqlCodeEditor
                                active={active}
                                onAttemptReadOnlyEdit={readOnly && !isExecutableView ? onBlockedEdit : undefined}
                                onSelectionChange={onSelectionChange}
                                readOnly={readOnly || isExecutableView}
                                onRunSql={isExecutableView ? handleRunSql : undefined}
                                setSql={isExecutableView ? noopSetSql : onChange}
                                sql={isExecutableView ? executableSql : value}
                            />
                            {/* 可执行视图的生成中遮罩:没有它,首次生成期间编辑区是一片空白,
                                看起来像"点了闪电没反应" */}
                            {isExecutableView && compiling ? (
                                <div
                                    style={{
                                        alignItems: 'center',
                                        background: executableSql
                                            ? 'rgba(255, 255, 255, 0.72)'
                                            : 'rgba(255, 255, 255, 0.94)',
                                        color: '#475569',
                                        display: 'flex',
                                        fontSize: 13,
                                        gap: 8,
                                        inset: 0,
                                        justifyContent: 'center',
                                        pointerEvents: 'none',
                                        position: 'absolute',
                                        zIndex: 2,
                                    }}
                                >
                                    <Spin />
                                    {executableSql
                                        ? isZh
                                            ? '模板已更新,正在重新生成...'
                                            : 'Template changed, regenerating...'
                                        : isZh
                                          ? '正在生成可执行 SQL...'
                                          : 'Generating executable SQL...'}
                                </div>
                            ) : null}
                            {/* 生成失败/尚未生成时的兜底状态,提供重试入口 */}
                            {isExecutableView && !compiling && !executableSql ? (
                                <div
                                    style={{
                                        alignItems: 'center',
                                        background: '#fff',
                                        color: '#64748b',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        fontSize: 13,
                                        gap: 12,
                                        inset: 0,
                                        justifyContent: 'center',
                                        position: 'absolute',
                                        zIndex: 2,
                                    }}
                                >
                                    <span>{isZh ? '暂无可执行 SQL(生成失败或尚未生成)' : 'No executable SQL yet'}</span>
                                    <Button onClick={() => onRequestCompile?.()} size="small" type="primary">
                                        {isZh ? '重新生成' : 'Regenerate'}
                                    </Button>
                                </div>
                            ) : null}
                        </div>
                    </div>
                }
                readOnly={readOnly}
                referenceCards={[]}
                referenceBody={activeReferenceBody}
                referenceHeaderExtra={activeReferenceHeaderExtra}
                referenceTitle=""
                selectedCategory={selectedCategory}
                showCategoryAlert={false}
            />
            <SqlDiffModal
                compiledSql={executableSql}
                isZh={isZh}
                onClose={() => setDiffOpen(false)}
                open={diffOpen}
                templateSql={value}
            />
        </div>
    );
};
