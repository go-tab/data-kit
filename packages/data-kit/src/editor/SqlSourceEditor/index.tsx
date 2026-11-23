import React from 'react';
import { Tooltip } from 'antd';
import { useTranslation } from 'react-i18next';
import {
    useDataSourceAppMessage,
    useDataSourceAppModal,
    useDataSourceResolvedBoardParams,
    useDataSourceServices,
    useDataSourceSourceConsumptionCycle,
} from '../../adapters';
import { extractTemplateParamKeys } from '../../core/sqlSource';
import { useSqlSourceEditGuard } from '../SqlSourceEditGuard';
import type { SqlSourceSectionKey } from './tabs/SectionTabs';
import { SourceFreshnessStrip } from './tabs/SourceFreshnessStrip';
import { SQL_EDITOR_DRAWER_DEFAULT_WIDTH } from '../SqlEditorDrawerLayout';
import { SqlSourceEditorLayout } from './SqlSourceEditorLayout';
import {
    renderSqlSourceEditorContent,
    renderSqlSourceEditorResults,
} from './sqlSourceEditorParts/content';
import { useEditorShortcuts } from './sqlSourceEditorParts/useEditorShortcuts';
import { useSqlEditorTopControlsState } from '../SqlEditorTopControls/useSqlEditorTopControlsState';
import {
    clearSqlSourceEditorHash,
    markSqlSourceEditorClosed,
    markSqlSourceEditorOpen,
    readSqlSourceEditorHash,
    writeSqlSourceEditorHash,
} from './deepLink';
import { useApplySqlSourceSnippetSelection } from './state/useApplySqlSourceSnippetSelection';
import { useSqlSourceEditor } from './state/useSqlSourceEditor';
import { useSqlSourceEditorHeaderState } from './state/useSqlSourceEditorHeaderState';
import { useSqlSourceSnippetSelection } from './state/useSqlSourceSnippetSelection';
import { SqlVersionView } from '../SqlVersionDrawer';
import type { SqlSourceEditorMode, SqlSourceEditorProps } from './types';

export type { SqlSourceEditorConfig, SqlSourceEditorProps } from './types';

// The editor body is shared by the board drawer host and the full-page host.
const SqlSourceEditorBody: React.FC<SqlSourceEditorProps & { mode: SqlSourceEditorMode }> = ({
    mode,
    visible,
    onClose,
    onSave,
    datasources,
    topicOptions,
    initialSourceDraft,
    params,
    editorConfig,
    sourceKey: deepLinkSourceKey,
}) => {
    const { t, i18n } = useTranslation();
    const isZh = i18n.resolvedLanguage?.startsWith('zh') ?? true;
    const { blockedEditTick, editUnlocked, notifyBlockedEdit, toggleEditing, relock } = useSqlSourceEditGuard();
    const modal = useDataSourceAppModal();
    const message = useDataSourceAppMessage();
    const { apiBase } = useDataSourceServices();
    // 内置 UI 值来源的控件（日期/时间类屏级参数控件）：SQL 不参与运行时，
    // 封闭「数据」页签与运行/预览入口。只有宿主显式声明 valueOrigin='builtin-ui'
    // （或历史 controlKind 口径）才生效，其余 SQL 驱动组件不受影响。
    const builtinValueUi =
        editorConfig?.valueOrigin === 'builtin-ui' ||
        editorConfig?.controlKind === 'month_picker' ||
        editorConfig?.controlKind === 'week_picker';
    const [activeSection, setActiveSection] = React.useState<SqlSourceSectionKey>(builtinValueUi ? 'config' : 'data');
    const [hasSelection, setHasSelection] = React.useState(false);
    const [versionsOpen, setVersionsOpen] = React.useState(false);
    const kind = editorConfig?.kind ?? 'indicator';
    const sourceKey = deepLinkSourceKey || initialSourceDraft.apiRoute || undefined;
    const resolvedParams = useDataSourceResolvedBoardParams(params || {}, true);
    const editorState = useSqlSourceEditor({ visible, initialSourceDraft, datasources, params, onSave, editorConfig, mode });
    // 页面级依赖图检测（register:false 只查不报，避免覆盖运行中 widget 的上报）：
    // 编辑 SQL 时若引用的参数会形成循环依赖，提前在数据页签给出警示。
    const editorDependencySourceId = editorState.apiRoute || editorState.name || undefined;
    const editorUsedTemplateKeys = React.useMemo(
        () => extractTemplateParamKeys(editorState.sql || ''),
        [editorState.sql],
    );
    const dependencyCyclePath = useDataSourceSourceConsumptionCycle(
        editorDependencySourceId,
        editorUsedTemplateKeys,
        { register: false },
    );
    const resolveInitialSection = React.useCallback(
        (requested?: SqlSourceSectionKey): SqlSourceSectionKey => {
            // 深链 #tab=data 对内置 UI 控件同样重定向：数据页签已封闭，不允许绕路进入
            if (builtinValueUi && requested === 'data') {
                return 'config';
            }
            return requested || (builtinValueUi ? 'config' : 'data');
        },
        [builtinValueUi],
    );

    React.useEffect(() => {
        if (!visible) {
            setVersionsOpen(false);
            return;
        }

        const hashState = readSqlSourceEditorHash();
        const matchesSource = Boolean(sourceKey && hashState.sourceKey === sourceKey);
        const requestedSection = matchesSource ? hashState.tab : undefined;
        const nextSection = resolveInitialSection(requestedSection);
        setActiveSection(nextSection);
        setVersionsOpen(matchesSource && hashState.view === 'versions');
        if (sourceKey) {
            writeSqlSourceEditorHash(sourceKey, nextSection, matchesSource ? hashState.view : undefined);
        }
        setHasSelection(false);
        relock();
    }, [relock, resolveInitialSection, sourceKey, visible]);

    // 在屏登记：同页同 sourceKey 可能嵌套多层编辑器壳(面板外壳 + 组件自带),
    // 本编辑器切页签会广播新 hash 值,其他壳的深链监听靠这份登记识别
    // 「更新广播」与「新打开请求」,避免重复弹出第二个抽屉。
    React.useEffect(() => {
        if (!visible || !sourceKey) {
            return;
        }
        markSqlSourceEditorOpen(sourceKey);
        return () => markSqlSourceEditorClosed(sourceKey);
    }, [sourceKey, visible]);

    React.useEffect(() => {
        if (!visible || !sourceKey) {
            return;
        }

        const handleHashChange = () => {
            const hashState = readSqlSourceEditorHash();
            if (hashState.sourceKey !== sourceKey) {
                return;
            }
            if (hashState.tab) {
                setActiveSection(resolveInitialSection(hashState.tab));
            }
            setVersionsOpen(hashState.view === 'versions');
        };

        window.addEventListener('hashchange', handleHashChange);
        return () => window.removeEventListener('hashchange', handleHashChange);
    }, [resolveInitialSection, sourceKey, visible]);

    React.useEffect(() => {
        setHasSelection(false);
    }, [activeSection]);

    // 可执行 SQL 视图永远只读:切入时自动收回「编辑」解锁,避免回到模板视图时仍处于编辑态
    React.useEffect(() => {
        if (editorState.sqlViewMode === 'executable') {
            relock();
        }
    }, [editorState.sqlViewMode, relock]);

    const handleSectionChange = React.useCallback(
        (section: SqlSourceSectionKey) => {
            setActiveSection(section);
            if (visible && sourceKey) {
                writeSqlSourceEditorHash(sourceKey, section, versionsOpen ? 'versions' : undefined);
            }
        },
        [sourceKey, versionsOpen, visible],
    );

    const handleOpenVersions = React.useCallback(() => {
        setVersionsOpen(true);
        if (visible && sourceKey) {
            writeSqlSourceEditorHash(sourceKey, activeSection, 'versions');
        }
    }, [activeSection, sourceKey, visible]);

    const handleCloseVersions = React.useCallback(() => {
        setVersionsOpen(false);
        if (visible && sourceKey) {
            writeSqlSourceEditorHash(sourceKey, activeSection);
        }
    }, [activeSection, sourceKey, visible]);

    const handleClose = React.useCallback(() => {
        clearSqlSourceEditorHash(sourceKey);
        onClose();
    }, [onClose, sourceKey]);

    // 可执行视图永远只读：用户在该视图点「编辑」等于要改内容，
    // 直接把他带回可编辑的模板视图并给一句提示，避免「解锁了却仍改不动」的困惑。
    const handleToggleEdit = React.useCallback(() => {
        if (!editUnlocked && editorState.sqlViewMode === 'executable') {
            editorState.setSqlViewMode('template');
            message.info(isZh ? '切换至编辑模式' : 'Switched to edit mode');
        }
        toggleEditing();
    }, [editUnlocked, editorState, isZh, message, toggleEditing]);

    useEditorShortcuts({
        editUnlocked,
        handleSave: () => {
            void editorState.handleOk();
        },
        toggleEditing: handleToggleEdit,
        visible,
    });

    const applySnippetSelection = useApplySqlSourceSnippetSelection({
        setApiRoute: editorState.setApiRoute,
        setDatasourceId: editorState.setDatasourceId,
        setDescription: editorState.setDescription,
        setMainTable: editorState.setMainTable,
        setName: editorState.setName,
        setSql: editorState.setSql,
        setTopicId: (value) => editorState.setTopicId(value),
        updateMeta: editorState.updateMeta,
    });
    const { snippets, createRouteSelectHandler } = useSqlSourceSnippetSelection({
        isZh,
        modal,
        onApplySnippetDraft: applySnippetSelection,
        onRouteChange: editorState.setApiRoute,
    });
    const { editShortcut, headerMeta, routeHint, routeOptions, routePrefix, routePreview, saveShortcut } =
        useSqlSourceEditorHeaderState({
        apiBase,
        apiRoute: editorState.apiRoute,
        datasourceId: editorState.datasourceId,
        isZh,
        kind,
        mainTable: editorState.mainTable,
        metaConfig: editorState.meta?.config,
        name: editorState.name,
        snippets,
        topicId: editorState.topicId,
        topicOptions,
    });
    const handleRouteSelect = React.useMemo(
        () => createRouteSelectHandler(),
        [createRouteSelectHandler],
    );
    const { availableTopicOptions, handleMainTableSelect, mainTableOptions } = useSqlEditorTopControlsState({
        apiRoute: editorState.apiRoute,
        datasourceId: editorState.datasourceId,
        isZh,
        mainTable: editorState.mainTable,
        name: editorState.name,
        setApiRoute: editorState.setApiRoute,
        setDatasourceId: editorState.setDatasourceId,
        setDescription: editorState.setDescription,
        setMainTable: editorState.setMainTable,
        setMeta: editorState.updateMeta,
        setName: editorState.setName,
        setSql: editorState.setSql,
        setTopicId: editorState.setTopicId,
        topicId: editorState.topicId,
        topicOptions,
    });

    const content = renderSqlSourceEditorContent({
        activeSection,
        availableTopicOptions,
        datasources,
        editUnlocked,
        editorConfig,
        editorState,
        handleMainTableSelect,
        kind,
        kindLabel: editorConfig?.kindLabel ?? headerMeta.kindLabel,
        isZh,
        mainTableOptions,
        mode,
        onBlockedEdit: notifyBlockedEdit,
        onRouteSelect: handleRouteSelect,
        ownExportVariableNames: headerMeta.exportVariableNames,
        dependencyCyclePath,
        resolvedParams,
        routeHint,
        routeOptions,
        routePrefix,
        routePreview,
        setHasSelection,
        visible,
    });

    const results = renderSqlSourceEditorResults({
        activeSection,
        editorState,
    });

    // 标题取数据集的对外身份：名字 + apiRoute（深链 #source= 用的就是 apiRoute，
    // 同一 section 内多个数据集靠它区分）。宿主传了 title 时仍以宿主为准。
    // hover 提示里带上 sql_snippets 主键 id：apiRoute 只能定位到「哪条取数」，
    // id 才能直接对应数据库里的片段记录（/sqls 管理、核对清单、SQL 检索都按 id 查）。
    const datasetTitle = React.useMemo(() => {
        const datasetName = editorState.name?.trim();
        const datasetRoute = editorState.apiRoute?.trim();
        const snippetId = initialSourceDraft.id;
        const heading = editorConfig?.title ?? (datasetName || datasetRoute);
        if (!heading && !datasetRoute) {
            return '';
        }
        const routeHint = snippetId ? `${datasetRoute} · sql_snippets #${snippetId}` : datasetRoute;
        return (
            <>
                {heading}
                {datasetRoute && datasetRoute !== heading ? (
                    <Tooltip placement="bottomLeft" title={routeHint}>
                        <span
                            style={{
                                marginInlineStart: 8,
                                fontSize: 12,
                                fontWeight: 400,
                                color: '#94a3b8',
                            }}
                        >
                            {datasetRoute}
                        </span>
                    </Tooltip>
                ) : null}
            </>
        );
    }, [editorConfig?.title, editorState.apiRoute, editorState.name, initialSourceDraft.id]);

    return (
        <SqlSourceEditorLayout
            activeSection={activeSection}
            blockedEditTick={blockedEditTick}
            cancelLabel={t('indicator.cancel')}
            content={content}
            defaultResultHeight={editorConfig?.defaultResultHeight ?? (kind === 'table' ? 260 : 220)}
            editShortcutHint={isZh ? `${editShortcut} 切换编辑状态` : `${editShortcut} to toggle edit mode`}
            editUnlocked={editUnlocked}
            editorConfig={editorConfig}
            editorState={editorState}
            hasSelection={hasSelection}
            builtinValueUi={builtinValueUi}
            mode={mode}
            onClose={handleClose}
            onSave={() => {
                if (editUnlocked) {
                    void editorState.handleOk();
                }
            }}
            onSaveAsVersion={(note) => editorState.handleOk({ createVersion: { note } })}
            onSectionChange={handleSectionChange}
            onToggleEdit={handleToggleEdit}
            open={visible}
            results={results}
            saveLabel={isZh ? '保存' : 'Save'}
            saveShortcutHint={isZh ? `${saveShortcut} 保存` : `${saveShortcut} to save`}
            title={datasetTitle}
            freshness={<SourceFreshnessStrip compact isZh={isZh} sourceRoute={editorState.apiRoute} />}
            width={editorConfig?.drawerWidth ?? SQL_EDITOR_DRAWER_DEFAULT_WIDTH}
            onOpenVersions={handleOpenVersions}
            overlayOwnChrome={versionsOpen}
            showVersions={Boolean(initialSourceDraft.id)}
            overlay={
                versionsOpen ? (
                    <SqlVersionView
                        dirty={editorState.isDirty}
                        sqlId={initialSourceDraft.id}
                        sqlName={editorState.name}
                        onBack={handleCloseVersions}
                        onClose={handleClose}
                    />
                ) : undefined
            }
        />
    );
};

export const SqlSourceEditor: React.FC<SqlSourceEditorProps> = (props) => (
    <SqlSourceEditorBody {...props} mode="drawer" />
);

export const SqlSourceEditorPage: React.FC<SqlSourceEditorProps> = (props) => (
    <SqlSourceEditorBody {...props} mode="page" />
);
