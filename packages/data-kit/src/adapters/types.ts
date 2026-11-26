import type { ReactNode } from 'react';

export interface DataSourceMessageApi {
    error: (...args: any[]) => void;
    info: (...args: any[]) => void;
    success: (...args: any[]) => void;
    warning: (...args: any[]) => void;
}

export interface DataSourceModalApi {
    confirm: (config: {
        title?: ReactNode;
        content?: ReactNode;
        onCancel?: (...args: any[]) => unknown;
        onOk?: (...args: any[]) => unknown;
        [key: string]: any;
    }) => unknown;
}

/** 编辑器「运行 SQL」送出的草稿：sql 已是参数替换后的可执行语句。 */
export interface DataSourceQueryDraftRequest {
    /** 执行时使用的数据源 ID（编辑器当前选中的数据源）。 */
    datasourceID?: number;
    /** selection=只运行选中片段，full=运行整段。 */
    mode: 'selection' | 'full';
    sql: string;
    /** 供工作台标签页展示的标题。 */
    title?: string;
}

export interface DataSourceAppBridgeAdapter {
    getMessage: () => DataSourceMessageApi;
    /**
     * 把一段可执行 SQL 送到宿主的「查询」工作台（新标签页打开并执行）。
     * data-kit 不感知宿主路由，未注入时编辑器不提供「运行 SQL」右键项。
     */
    openQueryDraft?: (draft: DataSourceQueryDraftRequest) => void | Promise<void>;
    /**
     * 读取当前看板页面地址的查询串（含 leading '?'，无参数时为空串）。
     * 供编辑器数据页签右栏「模拟参数」视图展示真实的 URL 接口参数（_url_para 来源）。
     */
    getBoardUrlSearch?: () => string;
    /**
     * 把查询串经路由导航写回看板页面地址（保留路径与 hash），
     * 触发宿主重新收录 _url_para，整板组件随之重取数。
     * data-kit 不感知宿主路由，未注入这对回调时编辑器不提供「模拟参数」视图。
     */
    applyBoardUrlSearch?: (search: string) => void;
    /**
     * 读取当前看板页面已生效的模拟共享参数（非 URL 通道）。
     * 供编辑器「模拟参数」视图的「模拟其他参数」区重建行状态。
     */
    getBoardSimulatedParams?: () => Record<string, any>;
    /**
     * 把一组键值参数写入当前看板页面共享变量池（整组替换，移除的键清场），
     * 供 SQL 用 ${para.键} 消费，整板消费组件随之重取数。
     * 与 applyBoardUrlSearch 并列：URL 参数进 _url_para 命名空间，其它参数直接写池。
     */
    applyBoardSimulatedParams?: (params: Record<string, any>) => void;
    runSqlSourceEventScript?: (request: {
        board: DataSourceBoardApi;
        context: any;
        message: DataSourceMessageApi;
        script: string;
    }) => unknown | Promise<unknown>;
    useMessage: () => DataSourceMessageApi;
    useModal: () => DataSourceModalApi;
}

export interface DataSourceBoardRuntimeMode {
    editingEnabled: boolean;
    mode?: string;
    [key: string]: any;
}

export interface DataSourceBoardParamExportFieldConfig {
    clearOnMissing?: boolean;
    enabled?: boolean;
    field?: string;
    variableName?: string;
}

export interface DataSourceBoardParamSyncOptions {
    clearOnMissing?: boolean;
    ownerKey?: string;
    scope?: 'local' | 'shared';
}

export interface DataSourceBoardApi {
    getParam: (key: string) => any;
    getParams: () => Record<string, any>;
    removeParams: (keys: string[] | string) => void;
    setParam: (key: string, value: any) => void;
    setParams: (params: Record<string, any>) => void;
}

/** 页面参数来源标记：shared=页面级共享命名空间；local=某个组件的局部导出变量。 */
export interface DataSourceBoardParamProvenanceEntry {
    scope: 'shared' | 'local';
    /** 生产方 sourceId（ownerKey 去掉 `::` 实例后缀）；shared 键可能没有登记生产方 */
    owner?: string;
    /**
     * 触发链（页面用 useDeclareBoardParamTriggers 声明）：
     * 说明这个变量是哪个交互产生的、依赖哪些上游变量。
     * 典型场景：section02.selected.* 只有点击 section01 的行之后才产生，
     * 上游查询若消费它会形成「查询结果 → 点击 → 下游变量 → 上游查询」的循环依赖。
     */
    trigger?: DataSourceBoardParamTriggerInfo;
}

/** 变量触发链声明：由页面声明，供编辑器「页面参数」列表标注下游变量与循环风险。 */
export interface DataSourceBoardParamTriggerInfo {
    /** 触发动作的可读说明，如「点击物料一级分类行」 */
    label?: string;
    /** 产生该变量的数据源 sourceId（apiRoute） */
    sourceId?: string;
    /** 上游变量名或前缀（如 ['section01.selected']）；非空表示该变量是下游派生 */
    dependsOn?: string[];
}

export type DataSourceBoardParamProvenance = Record<string, DataSourceBoardParamProvenanceEntry>;

/**
 * 数据源（sourceId）登记的一个产出变量：导出字段映射到页面命名空间后的变量名。
 * 组件右键菜单用它回答「这个组件产出了哪些变量」，避免组件与变量对不上号。
 */
export interface DataSourceSourceOutputVariable {
    /** 变量名，SQL 里以 ${para.<key>} 消费 */
    key: string;
    /** 运行期已产生的当前值；尚未取到数据时为 undefined */
    value?: unknown;
    /** local=组件局部导出（owner 命名空间）；shared=页面级共享导出 */
    scope: 'local' | 'shared';
}

export interface DataSourceBoardRuntimeAdapter {
    boardApi: DataSourceBoardApi;
    syncParamsByExportFields: (
        exportFields: DataSourceBoardParamExportFieldConfig[] | undefined,
        payload?: Record<string, unknown>,
        options?: DataSourceBoardParamSyncOptions,
    ) => void;
    useRegisterManagedParams: (ownerKey: string | undefined, keys: string[]) => string | undefined;
    useResolvedParams: (
        params?: Record<string, any>,
        includeManagedParams?: boolean,
        excludedManagedParamKeys?: string[],
    ) => Record<string, any>;
    useRuntimeMode: () => DataSourceBoardRuntimeMode;
    /**
     * 页面作用域（当前面板路由 pathname）：全页刷新队列与自动刷新状态
     * 按它隔离，多标签保活时不刷到隐藏看板。未注入时返回 undefined，
     * 退化为全局队列语义（独立嵌入壳/非看板页）。
     */
    usePageScope?: () => string | undefined;
    /**
     * 页面级依赖图：上报 sourceId 消费的参数键并检测循环依赖。
     * 返回环路径（如 ['A','B','A']），无环返回 null。
     * options.register=false 时只检测不上报（编辑器预览场景）。
     */
    useSourceConsumptionCycle?: (
        sourceId: string | undefined,
        consumedKeys: string[],
        options?: { register?: boolean },
    ) => string[] | null;
    /**
     * 页面级导出变量归属查询：传入变量名列表，返回其中已被本页面其它数据源
     * 注册为导出变量的「变量名 → sourceId」映射（未注册的变量不出现在结果里）。
     * 用于编辑器配置页签的同名导出冲突提示。未注入时恒返回空对象（检测关闭）。
     */
    useExportVariableOwners?: (variableNames: string[]) => Record<string, string>;
    /**
     * 页面参数来源查询：返回当前页面命名空间中每个变量的作用域（shared/local）与生产方。
     * 供编辑器「页面参数」视图给共享/局部变量打标签。未注入时恒返回 null（标签关闭）。
     */
    useParamProvenance?: () => DataSourceBoardParamProvenance | null;
    /**
     * 数据源产出变量查询：按 sourceId（apiRoute）返回该组件登记的输出变量。
     * 供组件右键菜单展示「产出变量」列表。未注入时恒返回空数组（该区块不渲染）。
     */
    useSourceOutputVariables?: (sourceId: string | undefined) => DataSourceSourceOutputVariable[];
    /**
     * 分享访客限制开关查询：宿主在分享会话建立后返回策略开关（禁导出等），
     * 导出类入口据此隐藏。未注入/非分享场景恒返回 null（入口保持原样）。
     */
    useShareRestrictions?: () => DataSourceShareRestrictions | null;
}

/** 分享策略对访客界面的限制开关（宿主注入，组件被动消费）。 */
export interface DataSourceShareRestrictions {
    disableExport?: boolean;
    readOnly?: boolean;
    disableSqlEditor?: boolean;
    disableNavigationJump?: boolean;
}

export interface DataSourceServicesAdapter {
    apiBase: string;
    createSQL: (payload: any) => Promise<any>;
    getSQL: (id: number | string) => Promise<any>;
    listDatasources: () => Promise<any>;
    listSQLSummaries: () => Promise<any>;
    listTopics: () => Promise<any>;
    lookupSQLByRoute: (route: string) => Promise<any>;
    lookupPublicSQLByRoute?: (route: string) => Promise<any>;
    previewSQL: (payload: any) => Promise<any>;
    runQuery: (payload: any) => Promise<any>;
    runQueryByRoute?: (
        route: string,
        payload?: { para?: Record<string, any>; args?: any[]; force_refresh?: boolean },
    ) => Promise<any>;
    updateSQL: (id: number | string, payload: any) => Promise<any>;
    /** 保存并立即创建版本（同事务；未注入时前端退化为保存后逐 scope 创建）。 */
    saveSQLWithVersion?: (id: number | string, payload: any) => Promise<any>;
    // ===== SQL 版本管理（可选；未注入时版本入口自动隐藏）=====
    listSQLVersions?: (
        id: number | string,
        scope: 'sql' | 'meta',
        page?: number,
        pageSize?: number,
    ) => Promise<any>;
    getSQLVersion?: (id: number | string, version: number, scope?: 'sql' | 'meta') => Promise<any>;
    rollbackSQL?: (
        id: number | string,
        payload: { scope: 'sql' | 'meta'; version: number; note?: string },
    ) => Promise<any>;
    /** 把工作区当前内容显式保存为一个新版本（普通保存不会自动建版本） */
    createSQLVersion?: (
        id: number | string,
        payload: { scope: 'sql' | 'meta'; note?: string },
    ) => Promise<any>;
    /** 修改某个版本的说明文字 */
    updateSQLVersionNote?: (
        id: number | string,
        version: number,
        payload: { scope: 'sql' | 'meta'; note: string },
    ) => Promise<any>;
}

export interface DataSourceAdapters {
    app: DataSourceAppBridgeAdapter;
    boardRuntime: DataSourceBoardRuntimeAdapter;
    services: DataSourceServicesAdapter;
}

export interface DataSourceAdapterOverrides {
    app?: Partial<DataSourceAppBridgeAdapter>;
    boardRuntime?: Partial<DataSourceBoardRuntimeAdapter>;
    services?: Partial<DataSourceServicesAdapter>;
}
