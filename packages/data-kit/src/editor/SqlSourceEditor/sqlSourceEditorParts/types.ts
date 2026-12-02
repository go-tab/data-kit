import type React from 'react';
import type { SqlSourceKind } from '../../../core/sqlSource';
import type { SqlEditorSnippetOption } from '../../SqlEditorTopControls/types';
import type { SqlSourceSectionKey } from '../tabs/SectionTabs';

// 主编辑区两种视图:模板(带 ${param} 占位,可编辑) / 可执行 SQL(参数已替换,只读)
export type SqlEditorSqlViewMode = 'template' | 'executable';

export interface SqlSourceEditorContentConfig {
    controlKind?: string;
    defaultConfigHint?: React.ReactNode;
    kind: SqlSourceKind;
    lockApiRoute?: boolean;
    /** 与 SqlSourceEditorConfig.valueOrigin 同口径：'builtin-ui' 时导出面板显示实时值 */
    valueOrigin?: 'sql' | 'builtin-ui';
}

export interface SqlSourceEditorContentState {
    apiRoute: string;
    cacheTimeMs?: number;
    datasourceId?: number;
    name: string;
    compiledFromSql: string;
    compiledSql: string;
    compiling: boolean;
    configError: string | null;
    configText: string;
    /** 最近一次查询结果的列键（与结果面板同源）；table 配置页「从查询结果补列」用 */
    columnOrder: string[];
    description: string;
    eventError: string | null;
    eventText: string;
    /**
     * 执行一段已经是可执行形态的 SQL（参数已渲染），结果写入下方结果面板。
     * skipCompileSync=true 时不再请求 previewSQL，避免覆盖「模板 ⇄ 可执行」对照。
     */
    executeQuery: (
        sql: string,
        datasourceId: number | undefined,
        params?: Record<string, any>,
        options?: { skipCompileSync?: boolean },
    ) => Promise<boolean>;
    handlePreview: () => Promise<void>;
    isUsingGeneratedDefaultConfig: boolean;
    mainTable: string;
    /** 结果面板当前页签：就地执行后由编辑区切到「结果表格」或「执行信息」 */
    setActiveResultTab: (value: 'table' | 'json' | 'info') => void;
    setApiRoute: (value: string) => void;
    setCacheTimeMs: (value: number | undefined) => void;
    setConfigText: (value: string) => void;
    setDatasourceId: (value: number | undefined) => void;
    setDescription: (value: string) => void;
    setEventText: (value: string) => void;
    setMainTable: (value: string) => void;
    setName: (value: string) => void;
    setSql: (value: string) => void;
    setSqlViewMode: (value: SqlEditorSqlViewMode) => void;
    setTopicId: (value: number | null | undefined) => void;
    sql: string;
    sqlViewMode: SqlEditorSqlViewMode;
    topicId?: number | null;
    usedParamKeys: string[];
    /** ===== 页面参数 / 参数列表 / 模拟参数（DataTab 右侧面板三视图） ===== */
    /** 页面变量池参数（shared+local，只读展示口径的旧底座） */
    boardOnlyParams: Record<string, any>;
    /**
     * 「页面参数」视图完整口径：页面变量池 + drawer 场景下宿主组件自持状态参数
     * （筛选/选中行等自引用变量），按运行时同序合并（shared ← 宿主 ← local）。
     */
    pageParams: Record<string, any>;
    /** 把 SQL 占位符缺失的键一键补进参数列表 */
    fillMissingMockParams: () => void;
    /** SQL 引用但参数列表未预设的键 */
    missingMockKeys: string[];
    /** mock=参数列表（sql_snippets.params）；page=真实页面参数；simulate=整板 URL 参数模拟（运行底座同 page） */
    paramSourceMode: 'mock' | 'page' | 'simulate';
    savedParams?: Record<string, any>;
    setParamSourceMode: (value: 'mock' | 'page' | 'simulate') => void;
    setSavedParams: (value?: Record<string, any>) => void;
}

export interface SqlSourceEditorResultsState {
    activeResultTab: 'table' | 'json' | 'info';
    columnOrder: string[];
    columns: any[];
    datasourceId?: number;
    executionTime?: number;
    result: any;
    runError?: string | null;
    runErrorDetails?: string | null;
    setActiveResultTab: (value: 'table' | 'json' | 'info') => void;
}

export interface RenderSqlSourceEditorContentArgs {
    activeSection: SqlSourceSectionKey;
    availableTopicOptions: Array<{ label: string; value: number }>;
    datasources: Array<{ id: number; name: string }>;
    editUnlocked: boolean;
    editorConfig?: SqlSourceEditorContentConfig;
    editorState: SqlSourceEditorContentState;
    handleMainTableSelect: (value: string) => Promise<void>;
    kind: SqlSourceKind;
    kindLabel: string;
    isZh: boolean;
    mainTableOptions: SqlEditorSnippetOption[];
    mode?: 'drawer' | 'page';
    onBlockedEdit?: () => void;
    /** 本数据源自己向外导出的变量名（如 dataTable.selected.row_data），参数参考列表中不展示，避免自引用误导 */
    ownExportVariableNames?: string[];
    /** 页面级依赖图检测到的循环依赖路径（如 ['A','B','A']），无环为 null */
    dependencyCyclePath?: string[] | null;
    resolvedParams: Record<string, any>;
    routeHint: string;
    routeOptions: SqlEditorSnippetOption[];
    /** 接口固定前缀（apiBase + /data/）：详情页里与可编辑的路由标识同框展示，但不参与保存 */
    routePrefix: string;
    /** 前缀 + 当前路由标识拼出的完整接口地址（展示 / 复制用） */
    routePreview: string;
    setHasSelection: (value: boolean) => void;
    visible: boolean;
    onRouteSelect: (value: string, option: SqlEditorSnippetOption) => void;
}

export interface RenderSqlSourceEditorResultsArgs {
    activeSection: SqlSourceSectionKey;
    editorState: SqlSourceEditorResultsState;
}
