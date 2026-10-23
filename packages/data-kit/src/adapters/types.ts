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
}

export type DataSourceBoardParamProvenance = Record<string, DataSourceBoardParamProvenanceEntry>;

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
