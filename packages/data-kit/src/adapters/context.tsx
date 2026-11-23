import React from 'react';
import type {
    DataSourceAdapterOverrides,
    DataSourceAdapters,
    DataSourceBoardParamExportFieldConfig,
    DataSourceBoardParamProvenance,
    DataSourceShareRestrictions,
    DataSourceSourceOutputVariable,
} from './types';

const missingProviderMessage =
    'DataSource adapter is not configured. Wrap the app with DataSourceAdaptersProvider and inject app, board runtime, and service adapters.';

const throwMissingAdapter = (target: string): never => {
    throw new Error(`${missingProviderMessage} Missing: ${target}.`);
};

const missingAdapters: DataSourceAdapters = {
    app: {
        getMessage: () => throwMissingAdapter('app.getMessage'),
        runSqlSourceEventScript: undefined,
        useMessage: () => throwMissingAdapter('app.useMessage'),
        useModal: () => throwMissingAdapter('app.useModal'),
    },
    boardRuntime: {
        boardApi: {
            getParam: (key: string) => throwMissingAdapter(`boardRuntime.boardApi.getParam(${key})`),
            getParams: () => throwMissingAdapter('boardRuntime.boardApi.getParams'),
            removeParams: () => throwMissingAdapter('boardRuntime.boardApi.removeParams'),
            setParam: (key: string) => throwMissingAdapter(`boardRuntime.boardApi.setParam(${key})`),
            setParams: () => throwMissingAdapter('boardRuntime.boardApi.setParams'),
        },
        syncParamsByExportFields: (_exportFields: DataSourceBoardParamExportFieldConfig[] | undefined) =>
            throwMissingAdapter('boardRuntime.syncParamsByExportFields'),
        useRegisterManagedParams: () => throwMissingAdapter('boardRuntime.useRegisterManagedParams'),
        useResolvedParams: () => throwMissingAdapter('boardRuntime.useResolvedParams'),
        useRuntimeMode: () => throwMissingAdapter('boardRuntime.useRuntimeMode'),
        useSourceConsumptionCycle: () => null,
        useParamProvenance: () => null,
    },
    services: {
        apiBase: '',
        createSQL: () => throwMissingAdapter('services.createSQL'),
        getSQL: () => throwMissingAdapter('services.getSQL'),
        listDatasources: () => throwMissingAdapter('services.listDatasources'),
        listSQLSummaries: () => throwMissingAdapter('services.listSQLSummaries'),
        listTopics: () => throwMissingAdapter('services.listTopics'),
        lookupSQLByRoute: () => throwMissingAdapter('services.lookupSQLByRoute'),
        previewSQL: () => throwMissingAdapter('services.previewSQL'),
        runQuery: () => throwMissingAdapter('services.runQuery'),
        updateSQL: () => throwMissingAdapter('services.updateSQL'),
    },
};

const mergeAdapters = (base: DataSourceAdapters, overrides?: DataSourceAdapterOverrides): DataSourceAdapters => ({
    app: {
        ...base.app,
        ...(overrides?.app || {}),
    },
    boardRuntime: {
        ...base.boardRuntime,
        ...(overrides?.boardRuntime || {}),
        boardApi: {
            ...base.boardRuntime.boardApi,
            ...(overrides?.boardRuntime?.boardApi || {}),
        },
    },
    services: {
        ...base.services,
        ...(overrides?.services || {}),
    },
});

const DataSourceAdaptersContext = React.createContext<DataSourceAdapters | null>(null);

let currentDataSourceAdapters: DataSourceAdapters | null = null;

export const DataSourceAdaptersProvider: React.FC<{
    adapters: DataSourceAdapterOverrides;
    children: React.ReactNode;
    /**
     * 是否维护模块级全局兜底(getDataSourceAdapters)。默认 true。
     * 嵌套的页面级 Provider 必须传 false:全局兜底采用"进入时记录前值、清理时恢复"的
     * 栈式簿记,嵌套 Provider 的 effect 先于外层执行,在 StrictMode/路由切换的
     * 清理-重建窗口期会把全局兜底恢复成 null,导致非 React 调用方
     * (如 sqlSourceReferenceCache)拿到 missingAdapters 而抛错。
     * 页面级 Provider 只需要向下合并 React context,不需要抢占全局兜底。
     */
    trackGlobal?: boolean;
}> = ({ adapters, children, trackGlobal = true }) => {
    const parentAdapters = React.useContext(DataSourceAdaptersContext);
    const mergedAdapters = React.useMemo(
        () => mergeAdapters(parentAdapters || missingAdapters, adapters),
        [adapters, parentAdapters],
    );

    React.useEffect(() => {
        if (!trackGlobal) {
            return;
        }
        const previousAdapters = currentDataSourceAdapters;
        currentDataSourceAdapters = mergedAdapters;
        return () => {
            // 仅当全局兜底仍指向自己时才恢复前值,避免把别人(外层 Provider)的设置覆盖掉
            if (currentDataSourceAdapters === mergedAdapters) {
                currentDataSourceAdapters = previousAdapters;
            }
        };
    }, [mergedAdapters, trackGlobal]);

    return (
        <DataSourceAdaptersContext.Provider value={mergedAdapters}>{children}</DataSourceAdaptersContext.Provider>
    );
};

export const useDataSourceAdapters = () => React.useContext(DataSourceAdaptersContext) || missingAdapters;

export const getDataSourceAdapters = () => currentDataSourceAdapters || missingAdapters;

export const useDataSourceAppMessage = () => {
    const adapters = useDataSourceAdapters();
    const useMessage = adapters.app.useMessage;
    return useMessage();
};

export const useDataSourceAppModal = () => {
    const adapters = useDataSourceAdapters();
    const useModal = adapters.app.useModal;
    return useModal();
};

export const getDataSourceAppMessage = () => getDataSourceAdapters().app.getMessage();

export const useDataSourceBoardRuntimeMode = () => {
    const adapters = useDataSourceAdapters();
    const useRuntimeMode = adapters.boardRuntime.useRuntimeMode;
    return useRuntimeMode();
};

/**
 * 页面作用域（当前面板路由）：宿主未注入时恒返回 undefined，
 * 刷新队列/自动刷新状态退化为全局语义（不影响运行）。
 */
const noopUsePageScope = () => undefined;

export const useDataSourcePageScope = (): string | undefined => {
    const adapters = useDataSourceAdapters();
    const usePageScope = adapters.boardRuntime.usePageScope ?? noopUsePageScope;
    return usePageScope();
};

export const useDataSourceResolvedBoardParams = (
    params: Record<string, any> = {},
    includeManagedParams = false,
    excludedManagedParamKeys: string[] = [],
) => {
    const adapters = useDataSourceAdapters();
    const useResolvedParams = adapters.boardRuntime.useResolvedParams;
    return useResolvedParams(params, includeManagedParams, excludedManagedParamKeys);
};

export const useRegisterDataSourceManagedParams = (ownerKey: string | undefined, keys: string[]) => {
    const adapters = useDataSourceAdapters();
    const useRegisterManagedParams = adapters.boardRuntime.useRegisterManagedParams;
    return useRegisterManagedParams(ownerKey, keys);
};

/**
 * 页面级依赖图：上报本数据源消费的参数键，返回循环依赖路径（无环返回 null）。
 * 宿主未注入实现时恒返回 null（检测关闭，不影响运行）。
 */
const noopUseSourceConsumptionCycle = () => null;

export const useDataSourceSourceConsumptionCycle = (
    sourceId: string | undefined,
    consumedKeys: string[],
    options?: { register?: boolean },
): string[] | null => {
    const adapters = useDataSourceAdapters();
    const useSourceConsumptionCycle =
        adapters.boardRuntime.useSourceConsumptionCycle ?? noopUseSourceConsumptionCycle;
    return useSourceConsumptionCycle(sourceId, consumedKeys, options);
};

/**
 * 页面级导出变量归属查询：返回传入变量名中已被本页面其它数据源注册的
 * 「变量名 → sourceId」映射。宿主未注入实现时恒返回空对象（冲突检测关闭）。
 */
const EMPTY_EXPORT_VARIABLE_OWNERS: Record<string, string> = {};
const noopUseExportVariableOwners = () => EMPTY_EXPORT_VARIABLE_OWNERS;

export const useDataSourceExportVariableOwners = (variableNames: string[]): Record<string, string> => {
    const adapters = useDataSourceAdapters();
    const useExportVariableOwners =
        adapters.boardRuntime.useExportVariableOwners ?? noopUseExportVariableOwners;
    return useExportVariableOwners(variableNames);
};

/**
 * 页面参数来源查询：返回当前页面命名空间中每个变量的 shared/local 作用域与生产方。
 * 宿主未注入实现时恒返回 null（编辑器「页面参数」视图不渲染来源标签）。
 */
const noopUseParamProvenance = () => null;

export const useDataSourceBoardParamProvenance = (): DataSourceBoardParamProvenance | null => {
    const adapters = useDataSourceAdapters();
    const useParamProvenance = adapters.boardRuntime.useParamProvenance ?? noopUseParamProvenance;
    return useParamProvenance();
};

/**
 * 数据源产出变量查询：按 sourceId 返回该组件登记的输出变量。
 * 宿主未注入实现时恒返回空数组（右键菜单不渲染产出变量区）。
 */
const EMPTY_SOURCE_OUTPUT_VARIABLES: DataSourceSourceOutputVariable[] = [];
const noopUseSourceOutputVariables = () => EMPTY_SOURCE_OUTPUT_VARIABLES;

export const useDataSourceSourceOutputVariables = (
    sourceId: string | undefined,
): DataSourceSourceOutputVariable[] => {
    const adapters = useDataSourceAdapters();
    const useSourceOutputVariables =
        adapters.boardRuntime.useSourceOutputVariables ?? noopUseSourceOutputVariables;
    return useSourceOutputVariables(sourceId);
};

/**
 * 分享访客限制开关：宿主未注入/非分享场景恒返回 null，
 * 导出类入口保持原样（被动消费，不硬编码分享业务）。
 */
const noopUseShareRestrictions = (): DataSourceShareRestrictions | null => null;

export const useDataSourceShareRestrictions = (): DataSourceShareRestrictions | null => {
    const adapters = useDataSourceAdapters();
    const useShareRestrictions = adapters.boardRuntime.useShareRestrictions ?? noopUseShareRestrictions;
    return useShareRestrictions();
};

export const syncDataSourceBoardParamsByExportFields = (
    exportFields: DataSourceBoardParamExportFieldConfig[] | undefined,
    payload?: Record<string, unknown>,
    options?: Parameters<DataSourceAdapters['boardRuntime']['syncParamsByExportFields']>[2],
) => {
    getDataSourceAdapters().boardRuntime.syncParamsByExportFields(exportFields, payload, options);
};

export const getDataSourceBoardParams = () => getDataSourceAdapters().boardRuntime.boardApi.getParams();

export const setDataSourceBoardParam = (key: string, value: any) =>
    getDataSourceAdapters().boardRuntime.boardApi.setParam(key, value);

export const setDataSourceBoardParams = (params: Record<string, any>) =>
    getDataSourceAdapters().boardRuntime.boardApi.setParams(params);

export const removeDataSourceBoardParams = (keys: string[] | string) =>
    getDataSourceAdapters().boardRuntime.boardApi.removeParams(keys);

export const getDataSourceServices = () => getDataSourceAdapters().services;

export const useDataSourceServices = () => useDataSourceAdapters().services;
