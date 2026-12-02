import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDataSourceAppMessage, useDataSourceResolvedBoardParams } from '../../../adapters';
import { extractSqlParamKeys, type SqlSourceDraft, type SqlSourceMeta } from '../../../core/sqlSource';
import { useSqlExecution } from '../../../hooks/useSqlExecution';
import { discoverResultColumns } from './columnDiscovery';
import { buildEventText } from './metaDraft';
import type { SqlEditorSqlViewMode } from '../sqlSourceEditorParts/types';
import type { SqlSourceEditorConfig } from '../types';
import { resolveConfigText } from '../useSqlSourceEditorParts/resolveConfigText';
import { useSqlSourceEditorActions } from '../useSqlSourceEditorParts/useSqlSourceEditorActions';

interface UseSqlSourceEditorProps {
    visible: boolean;
    initialSourceDraft: SqlSourceDraft;
    datasources: Array<{ id: number; name: string }>;
    params?: Record<string, any>;
    onSave: (draft: SqlSourceDraft) => Promise<boolean>;
    editorConfig?: SqlSourceEditorConfig;
    /** 宿主入口：drawer=看板页面右键「查看数据源」；page=/sqls 列表单击进入的独立调试页 */
    mode?: 'drawer' | 'page';
}

// 只看用户可编辑、且保存后会回灌到草稿的字段，判断工作区是否有未保存修改。
const buildDraftSignature = (input: {
    apiRoute?: string;
    cacheTimeMs?: number;
    configText?: string;
    datasourceId?: number;
    description?: string;
    eventText?: string;
    mainTable?: string;
    name?: string;
    sql?: string;
    topicId?: number | null;
}) =>
    JSON.stringify([
        input.sql ?? '',
        input.name ?? '',
        input.datasourceId ?? null,
        input.topicId ?? null,
        input.mainTable ?? '',
        input.apiRoute ?? '',
        input.description ?? '',
        input.configText ?? '',
        input.eventText ?? '',
        input.cacheTimeMs ?? null,
    ]);

// This hook owns editor state; command-style callbacks are delegated to a helper hook.
export const useSqlSourceEditor = ({
    visible,
    initialSourceDraft,
    datasources,
    params,
    onSave,
    editorConfig,
    mode = 'page',
}: UseSqlSourceEditorProps) => {
    const { t, i18n } = useTranslation();
    const message = useDataSourceAppMessage();
    const isZh = i18n.resolvedLanguage?.startsWith('zh') ?? true;
    const [sql, setSql] = useState(initialSourceDraft.sql);
    const [datasourceId, setDatasourceId] = useState<number | undefined>(initialSourceDraft.datasourceId);
    const [name, setName] = useState(initialSourceDraft.name);
    const [topicId, setTopicId] = useState<number | null | undefined>(initialSourceDraft.topicId);
    const [mainTable, setMainTable] = useState(initialSourceDraft.mainTable);
    const [apiRoute, setApiRoute] = useState(initialSourceDraft.apiRoute);
    const [description, setDescription] = useState(initialSourceDraft.description);
    const [meta, setMeta] = useState<SqlSourceMeta>(initialSourceDraft.meta || {});
    const [savedParams, setSavedParams] = useState<Record<string, any> | undefined>(initialSourceDraft.params);
    // 运行/预览取值来源：mock=sql_snippets.params 的参数列表（可编辑）；page=看板页面挂载的真实页面参数；
    // simulate=整板 URL 参数模拟（只改页面地址，编辑器运行底座与 page 一致）。
    const [paramSourceMode, setParamSourceMode] = useState<'mock' | 'page' | 'simulate'>('mock');
    const paramSourceModeInitedRef = useRef(false);
    const [cacheTimeMs, setCacheTimeMs] = useState<number | undefined>(initialSourceDraft.cacheTimeMs);
    const [revision, setRevision] = useState<number | undefined>(initialSourceDraft.revision);
    const initialConfigState = useMemo(
        () => resolveConfigText(initialSourceDraft, editorConfig),
        [editorConfig, initialSourceDraft],
    );
    const [configText, setConfigText] = useState(initialConfigState.text);
    const [isUsingGeneratedDefaultConfig, setIsUsingGeneratedDefaultConfig] = useState(
        initialConfigState.isGeneratedDefault,
    );
    const [eventText, setEventText] = useState(buildEventText(initialSourceDraft.meta || {}));
    const [configError, setConfigError] = useState<string | null>(null);
    const [eventError, setEventError] = useState<string | null>(null);
    const [activeResultTab, setActiveResultTab] = useState<'table' | 'json' | 'info'>('table');
    // 主编辑区视图:模板 ⇄ 可执行 SQL(生成/运行成功后自动切到可执行视图)
    const [sqlViewMode, setSqlViewMode] = useState<SqlEditorSqlViewMode>('template');
    const wasVisibleRef = useRef(false);
    const autoCompiledRef = useRef('');
    const {
        running,
        result,
        columnOrder,
        columns,
        executionTime,
        runError,
        runErrorDetails,
        compiling,
        compiledSql,
        compiledFromSql,
        executeQuery,
        previewQuery,
        resetExecution,
    } = useSqlExecution();
    const usedParamKeys = useMemo(() => extractSqlParamKeys(sql), [sql]);
    // 真实页面参数（页面级命名空间）：includeManagedParams=true，同时带上共享变量(sharedParams)
    // 与各 owner 的局部导出变量(如表格选中行导出的 dataTable.selected.row_data)。
    // 编辑器右侧「页面参数」与「运行/预览」都以它为底座——在看板上选了表行后,
    // 右键打开数据源即可直接用页面真实值在线调试,不必走参数列表。不含本组件参数列表预设值。
    const boardOnlyParams = useDataSourceResolvedBoardParams({}, true);
    // 「页面参数」视图的完整口径：drawer（看板右键）场景下宿主组件自持的 React 状态参数
    // （筛选/分页/选中行等，如 rd/projects 的过滤条件——组件自己写、自己 SQL 再消费的
    // 自引用变量）也是实时生效值的一部分，按 shared ← 宿主 ← local 叠加展示；
    // 注意：这与编辑器「页面参数」模式的运行底座严格一致(见 runtimeParams)，
    // 而看板 widget 运行时只合并 shared←宿主(local 由页面代码显式 wiring)，两种口径在注释里别再混称；
    // /sqls 接口视角的 params prop 是参数列表(draft.params)，不能混入页面参数视图。
    const pageParams = useDataSourceResolvedBoardParams(mode === 'drawer' ? params || {} : {}, true);
    // 默认取值来源跟随进入路径：
    // - 看板右键「查看数据源」（mode=drawer）：存在实时页面参数时默认「页面参数」，让调试所见即线上所跑；
    //   页面参数为空（如尚未导出变量的板）回退「参数列表」，避免默认落在空面板上；
    // - /sqls 列表单击进入的独立调试页（mode=page）：无页面上下文，恒默认「参数列表」。
    // 仅在每次抽屉/页面打开时判定一次，之后允许用户手动切换不被实时参数变化打断。
    useEffect(() => {
        if (!visible) {
            paramSourceModeInitedRef.current = false;
            return;
        }
        if (paramSourceModeInitedRef.current) {
            return;
        }
        paramSourceModeInitedRef.current = true;
        const hasLivePageParams = mode === 'drawer' && Object.keys(pageParams || {}).length > 0;
        setParamSourceMode(hasLivePageParams ? 'page' : 'mock');
    }, [mode, pageParams, visible]);
    // SQL 占位符引用了、但参数列表还没预设的键：驱动“按占位符补齐”按钮与切换器上的数量提示
    const missingMockKeys = useMemo(
        () => usedParamKeys.filter((key) => !Object.prototype.hasOwnProperty.call(savedParams || {}, key)),
        [savedParams, usedParamKeys],
    );
    const fillMissingMockParams = useCallback(() => {
        if (missingMockKeys.length === 0) {
            return;
        }
        setSavedParams({
            ...(savedParams || {}),
            ...Object.fromEntries(missingMockKeys.map((key) => [key, ''])),
        });
    }, [missingMockKeys, savedParams]);

    const baselineSignature = useMemo(
        () =>
            buildDraftSignature({
                sql: initialSourceDraft.sql,
                name: initialSourceDraft.name,
                datasourceId: initialSourceDraft.datasourceId,
                topicId: initialSourceDraft.topicId,
                mainTable: initialSourceDraft.mainTable,
                apiRoute: initialSourceDraft.apiRoute,
                description: initialSourceDraft.description,
                configText: initialConfigState.text,
                eventText: buildEventText(initialSourceDraft.meta || {}),
                cacheTimeMs: initialSourceDraft.cacheTimeMs,
            }),
        [
            initialConfigState.text,
            initialSourceDraft.apiRoute,
            initialSourceDraft.cacheTimeMs,
            initialSourceDraft.datasourceId,
            initialSourceDraft.description,
            initialSourceDraft.mainTable,
            initialSourceDraft.meta,
            initialSourceDraft.name,
            initialSourceDraft.sql,
            initialSourceDraft.topicId,
        ],
    );

    const currentSignature = useMemo(
        () =>
            buildDraftSignature({
                sql,
                name,
                datasourceId,
                topicId,
                mainTable,
                apiRoute,
                description,
                configText,
                eventText,
                cacheTimeMs,
            }),
        [apiRoute, cacheTimeMs, configText, datasourceId, description, eventText, mainTable, name, sql, topicId],
    );

    const isDirty = currentSignature !== baselineSignature;

    const initializeFromDraft = useCallback(() => {
        setSql(initialSourceDraft.sql);
        setDatasourceId(initialSourceDraft.datasourceId);
        setName(initialSourceDraft.name);
        setTopicId(initialSourceDraft.topicId);
        setMainTable(initialSourceDraft.mainTable);
        setApiRoute(initialSourceDraft.apiRoute);
        setDescription(initialSourceDraft.description);
        setMeta(initialSourceDraft.meta || {});
        setSavedParams(initialSourceDraft.params);
        setCacheTimeMs(initialSourceDraft.cacheTimeMs);
        setRevision(initialSourceDraft.revision);
        const configState = resolveConfigText(initialSourceDraft, editorConfig);
        setConfigText(configState.text);
        setIsUsingGeneratedDefaultConfig(configState.isGeneratedDefault);
        setEventText(buildEventText(initialSourceDraft.meta || {}));
        setConfigError(null);
        setEventError(null);
        setActiveResultTab('table');
        setSqlViewMode('template');
        resetExecution();
        autoCompiledRef.current = '';
    }, [editorConfig, initialSourceDraft, resetExecution]);

    useEffect(() => {
        if (!visible) {
            wasVisibleRef.current = false;
            autoCompiledRef.current = '';
            return;
        }

        // Keep the current run result while the drawer stays open, even if the
        // parent re-renders and passes a fresh draft object.
        if (wasVisibleRef.current) {
            return;
        }

        wasVisibleRef.current = true;
        initializeFromDraft();

        // 默认打开数据页时静默生成可执行 SQL,让「对照/复制」在模板视图下也可用。
        // 使用草稿值而不是状态值,避免重新打开时编译到上一份草稿。
        // 失败不弹提示,用户手动切换/生成时仍会得到明确报错。
        const draftSql = initialSourceDraft.sql?.trim() ?? '';
        if (draftSql && initialSourceDraft.datasourceId) {
            autoCompiledRef.current = `${initialSourceDraft.datasourceId}:${draftSql}`;
            void previewQuery(draftSql, initialSourceDraft.datasourceId, params, { silent: true });
        }
    }, [initializeFromDraft, initialSourceDraft, params, previewQuery, visible]);

    useEffect(() => {
        if (visible && !datasourceId && datasources.length > 0) {
            setDatasourceId(datasources[0].id);
        }
    }, [datasourceId, datasources, visible]);

    // 列发现：生成模板（用户尚未编辑）在查询结果到达后自动并入结果列键（预设 ∪ 结果键）。
    // 用裸 setConfigText 保持「生成模板」标记，后续运行出新列仍可继续并入；
    // 用户已编辑的文本（isUsingGeneratedDefaultConfig=false）绝不自动覆盖。
    useEffect(() => {
        if (!visible || !isUsingGeneratedDefaultConfig || editorConfig?.kind !== 'table' || columnOrder.length === 0) {
            return;
        }
        try {
            const { missingKeys, nextText } = discoverResultColumns(configText, columnOrder);
            if (missingKeys.length > 0) {
                setConfigText(nextText);
            }
        } catch {
            // 生成模板理论上恒合法；解析失败时保持原文，交给配置页报错
        }
    }, [columnOrder, configText, editorConfig?.kind, isUsingGeneratedDefaultConfig, visible]);

    // 保存成功后父层草稿会带回服务端归一化后的持久化字段。
    // 不能只依赖 revision：内容没变化时 revision 不变，但 cacheTimeMs 仍可能被归一化。
    const persistedParamsSignature = useMemo(
        () => JSON.stringify(initialSourceDraft.params ?? null),
        [initialSourceDraft.params],
    );
    useEffect(() => {
        if (visible) {
            setRevision(initialSourceDraft.revision);
            setCacheTimeMs(initialSourceDraft.cacheTimeMs);
            setSavedParams(initialSourceDraft.params);
        }
    }, [initialSourceDraft.cacheTimeMs, initialSourceDraft.revision, persistedParamsSignature, visible]);

    // 草稿没有 datasourceId 时,等默认数据源补齐后再静默生成一次。
    // 只对初始草稿生效,避免用户编辑过程中触发额外请求。
    useEffect(() => {
        if (!visible || !datasourceId || compiledSql || sql.trim() !== (initialSourceDraft.sql ?? '').trim()) {
            return;
        }
        const key = `${datasourceId}:${sql}`;
        if (autoCompiledRef.current === key) {
            return;
        }
        autoCompiledRef.current = key;
        void previewQuery(sql, datasourceId, params, { silent: true });
    }, [compiledSql, datasourceId, initialSourceDraft.sql, params, previewQuery, sql, visible]);

    const {
        handleConfigTextChange,
        handleEventTextChange,
        updateMeta,
        handleOk,
        handleRun,
        handlePreview,
    } = useSqlSourceEditorActions({
        apiRoute,
        configText,
        datasourceId,
        description,
        cacheTimeMs,
        editorConfig,
        eventText,
        executeQuery,
        initialSourceDraftId: initialSourceDraft.id,
        isZh,
        mainTable,
        message,
        meta,
        name,
        onSave,
        // 「页面参数」模式的运行底座 = pageParams(与右侧列表同一口径)，「模拟参数」视图同用此底座:
        // drawer 场景必须把宿主自持参数(如 rd 面板四个筛选)一并发出,否则列表可见、运行却 MISSING;
        // /sqls 独立页的 pageParams 天然退化为 shared+local,与 executeQuery 内部底座等价。
        runtimeParams: paramSourceMode === 'mock' ? { ...(params || {}), ...(savedParams || {}) } : pageParams,
        previewQuery,
        revision,
        savedParams,
        setActiveResultTab,
        setConfigError,
        setConfigText,
        setEventError,
        setEventText,
        setIsUsingGeneratedDefaultConfig,
        setMeta,
        setSqlViewMode,
        sql,
        t,
        topicId,
    });

    return {
        isDirty,
        sql,
        setSql,
        datasourceId,
        setDatasourceId,
        cacheTimeMs,
        setCacheTimeMs,
        name,
        setName,
        topicId,
        setTopicId,
        mainTable,
        setMainTable,
        apiRoute,
        setApiRoute,
        description,
        setDescription,
        savedParams,
        setSavedParams,
        paramSourceMode,
        setParamSourceMode,
        boardOnlyParams,
        pageParams,
        missingMockKeys,
        fillMissingMockParams,
        meta,
        configText,
        eventText,
        configError,
        eventError,
        isUsingGeneratedDefaultConfig,
        setConfigText: handleConfigTextChange,
        setEventText: handleEventTextChange,
        updateMeta,
        usedParamKeys,
        activeResultTab,
        setActiveResultTab,
        sqlViewMode,
        setSqlViewMode,
        handleOk,
        handleRun,
        handlePreview,
        // 供「运行选中 / 运行整段」就地执行已经是可执行 SQL 的片段（跳过模板渲染）。
        executeQuery,
        running,
        result,
        columnOrder,
        columns,
        executionTime,
        runError,
        runErrorDetails,
        compiling,
        compiledSql,
        compiledFromSql,
    };
};
