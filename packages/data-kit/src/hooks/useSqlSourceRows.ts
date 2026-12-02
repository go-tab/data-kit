import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
    useDataSourceBoardRuntimeMode,
    useDataSourcePageScope,
    useDataSourceResolvedBoardParams,
    useDataSourceServices,
    useDataSourceSourceConsumptionCycle,
} from '../adapters';
import { registerPageRefreshTarget, unregisterPageRefreshTarget, type PageRefreshTarget } from '../core/pageRefreshQueue';
import { removeBoardSourceStatus, reportBoardSourceStatus } from '../core/boardRefreshStatus';
import { SqlSnippetBinding, SqlSourceDraft, SqlSourceKind, SqlSourceMeta } from '../core/sqlSource';
import { usePersistedSqlSource } from './usePersistedSqlSource';
import { defaultSqlSourceCacheTimeMs, normalizeSqlSourceCacheTimeMs } from './usePersistedSqlSource/utils';

interface UseSqlSourceRowsOptions<Row extends Record<string, any>> {
    binding?: SqlSnippetBinding;
    defaultSql?: string;
    kind: SqlSourceKind;
    defaultMeta?: SqlSourceMeta;
    params?: Record<string, any>;
    preserveManagedParamKeys?: string[];
    normalizeRows?: (value: unknown) => Row[];
    resolveManagedParamKeys?: (draft: SqlSourceDraft) => string[];
    /**
     * 是否执行查询（默认 true）。false = 只加载片段草稿与配置、不取数，
     * 供「外部行集」消费方（板内自行取数/加工行集，组件只消费配置与编辑壳）使用；
     * 此时不登记全页刷新队列与新鲜度上报，避免覆盖同路由板级取数 hook 的登记。
     */
    fetchEnabled?: boolean;
}

const defaultNormalizeRows = <Row extends Record<string, any>>(value: unknown): Row[] =>
    Array.isArray(value) ? (value as Row[]) : [];
const EMPTY_ROWS: never[] = [];
const normalizeManagedParamKeys = (keys: string[] = []) =>
    [...new Set(keys.map((key) => String(key || '').trim()).filter(Boolean))].sort();
const PARA_TEMPLATE_PATTERN = /\$\{\s*para\.([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\}/g;

const stripSqlComments = (sql: string) => {
    let result = '';
    let index = 0;
    let quote: "'" | '"' | '`' | null = null;

    while (index < sql.length) {
        const current = sql[index];
        const next = sql[index + 1];

        if (quote) {
            result += current;

            if (current === quote) {
                if (quote === "'" && next === "'") {
                    result += next;
                    index += 2;
                    continue;
                }
                quote = null;
            }

            index += 1;
            continue;
        }

        if (current === "'" || current === '"' || current === '`') {
            quote = current;
            result += current;
            index += 1;
            continue;
        }

        if (current === '-' && next === '-') {
            index += 2;
            while (index < sql.length && sql[index] !== '\n' && sql[index] !== '\r') {
                index += 1;
            }
            continue;
        }

        if (current === '#') {
            index += 1;
            while (index < sql.length && sql[index] !== '\n' && sql[index] !== '\r') {
                index += 1;
            }
            continue;
        }

        if (current === '/' && next === '*') {
            index += 2;
            while (index < sql.length && !(sql[index] === '*' && sql[index + 1] === '/')) {
                if (sql[index] === '\n' || sql[index] === '\r') {
                    result += sql[index];
                }
                index += 1;
            }
            index = Math.min(index + 2, sql.length);
            continue;
        }

        result += current;
        index += 1;
    }

    return result;
};

const resolveTemplateParamValue = (params: Record<string, any>, key: string) => {
    if (!params) {
        return undefined;
    }
    if (Object.prototype.hasOwnProperty.call(params, key)) {
        return params[key];
    }

    const parts = key.split('.');
    if (parts.length <= 1) {
        return undefined;
    }

    let current: any = params;
    for (const part of parts) {
        if (!current || typeof current !== 'object' || !Object.prototype.hasOwnProperty.call(current, part)) {
            return undefined;
        }
        current = current[part];
    }
    return current;
};

/** 提取 SQL 模板中引用的全部 ${para.*} 键（去掉注释后），供缺参检测与依赖图上报共用。 */
const extractUsedTemplateParamKeys = (sql: string): string[] => {
    if (!sql) {
        return [];
    }

    const sqlWithoutComments = stripSqlComments(sql);
    const paramKeys = new Set<string>();
    let match: RegExpExecArray | null;
    PARA_TEMPLATE_PATTERN.lastIndex = 0;
    while ((match = PARA_TEMPLATE_PATTERN.exec(sqlWithoutComments)) !== null) {
        paramKeys.add(match[1]);
    }
    return Array.from(paramKeys).sort();
};

const resolveMissingTemplateParamKeys = (sql: string, params: Record<string, any>, fallbackKeys: string[] = []) =>
    (sql ? extractUsedTemplateParamKeys(sql) : fallbackKeys).filter((key) => {
        const value = resolveTemplateParamValue(params, key);
        return value === undefined || value === null;
    });

const formatMissingTemplateParamMessage = (keys: string[]) =>
    keys.length > 0 ? `缺少参数：${keys.map((key) => `para.${key}`).join(', ')}` : '';

const resolveConfiguredParams = (params: Record<string, any>, config?: Record<string, any>) => {
    const nextParams = { ...(params || {}) };
    const defaults = config?.paramDefaults;
    const aliases = config?.paramAliases;

    if (defaults && typeof defaults === 'object' && !Array.isArray(defaults)) {
        Object.entries(defaults).forEach(([key, value]) => {
            if (nextParams[key] === undefined || nextParams[key] === null) {
                nextParams[key] = value;
            }
        });
    }

    if (aliases && typeof aliases === 'object' && !Array.isArray(aliases)) {
        Object.entries(aliases).forEach(([aliasKey, sourceKey]) => {
            if (nextParams[aliasKey] !== undefined && nextParams[aliasKey] !== null) {
                return;
            }
            const sourceValue = nextParams[String(sourceKey)];
            if (sourceValue !== undefined && sourceValue !== null) {
                nextParams[aliasKey] = sourceValue;
            }
        });
    }

    return nextParams;
};

const formatSourceError = (error: unknown) => {
    if (!error) {
        return 'Unknown error';
    }

    if (typeof error === 'string') {
        return error;
    }

    if (error instanceof Error) {
        return error.message;
    }

    if (typeof error === 'object') {
        const record = error as Record<string, unknown>;
        const primary = typeof record.error === 'string' ? record.error : undefined;
        const details = Object.entries(record).filter((entry) => entry[0] !== 'error' && entry[1] !== undefined);

        if (primary && details.length === 0) {
            return primary;
        }

        if (primary) {
            return `${primary}\n${JSON.stringify(Object.fromEntries(details), null, 2)}`;
        }

        return JSON.stringify(record, null, 2);
    }

    return String(error);
};

export const useSqlSourceRows = <Row extends Record<string, any>>({
    binding,
    defaultSql,
    kind,
    defaultMeta,
    params = {},
    preserveManagedParamKeys = [],
    normalizeRows = defaultNormalizeRows,
    resolveManagedParamKeys,
    fetchEnabled = true,
}: UseSqlSourceRowsOptions<Row>) => {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const { editingEnabled } = useDataSourceBoardRuntimeMode();
    const { runQuery, runQueryByRoute } = useDataSourceServices();
    const forceRefreshRef = useRef(false);
    const pendingForceFetchRef = useRef(false);
    const [forceFetchTick, setForceFetchTick] = useState(0);

    const { draft, isInitializing, initializationError, datasources, topicOptions, saveDraft, reloadReferenceData } = usePersistedSqlSource({
        binding,
        defaultSql,
        defaultMeta,
        editingEnabled,
        kind,
        params,
    });

    const selfManagedParamKeys = useMemo(
        () => normalizeManagedParamKeys(resolveManagedParamKeys?.(draft) || []),
        [draft, resolveManagedParamKeys],
    );
    const boardResolvedParams = useDataSourceResolvedBoardParams(params, false, selfManagedParamKeys);
    const resolvedParams = useMemo(() => {
        let nextParams = boardResolvedParams;
        if (Array.isArray(preserveManagedParamKeys) && preserveManagedParamKeys.length > 0) {
            nextParams = { ...boardResolvedParams };
            preserveManagedParamKeys.forEach((key) => {
                if (Object.prototype.hasOwnProperty.call(params, key) && params[key] !== undefined) {
                    nextParams[key] = params[key];
                }
            });
        }

        return resolveConfiguredParams(nextParams, draft.meta?.config);
    }, [boardResolvedParams, draft.meta?.config, params, preserveManagedParamKeys]);

    const sql = draft.sql;
    const datasourceId = draft.datasourceId;
    const resolvedCacheTime = useMemo(
        () => normalizeSqlSourceCacheTimeMs(draft.cacheTimeMs, defaultSqlSourceCacheTimeMs),
        [draft.cacheTimeMs],
    );
    const missingTemplateParamKeys = useMemo(
        () => resolveMissingTemplateParamKeys(sql, resolvedParams, draft.templateParamKeys),
        [draft.templateParamKeys, resolvedParams, sql],
    );
    const hasMissingTemplateParams = missingTemplateParamKeys.length > 0;
    const normalizedApiRoute = binding?.apiRoute || '';
    // 页面级依赖图：上报本数据源消费的参数键，检测是否形成循环依赖（含传递依赖，如 A→B→C→A）。
    // 一旦成环，停止本数据源查询，避免参数互相触发导致的无限 refetch。
    // 公开投影不下发 SQL 正文时，用服务端预提取的键集兜底。
    const usedTemplateParamKeys = useMemo(
        () => (sql ? extractUsedTemplateParamKeys(sql) : draft.templateParamKeys ?? []),
        [draft.templateParamKeys, sql],
    );
    const dependencySourceId = normalizedApiRoute || draft.apiRoute || draft.name || undefined;
    const dependencyCyclePath = useDataSourceSourceConsumptionCycle(dependencySourceId, usedTemplateParamKeys);
    const hasDependencyCycle = Boolean(dependencyCyclePath && dependencyCyclePath.length > 0);
    const useRouteBoundQuery = !editingEnabled && Boolean(normalizedApiRoute) && typeof runQueryByRoute === 'function';
    const draftSignature = useMemo(
        () =>
            JSON.stringify({
                id: draft.id ?? null,
                apiRoute: draft.apiRoute || '',
                sql: draft.sql || '',
                configText: draft.configText || '',
                meta: draft.meta || {},
                cacheTimeMs: resolvedCacheTime,
                hasPersistedConfig: draft.hasPersistedConfig ?? false,
            }),
        [draft.apiRoute, draft.configText, draft.hasPersistedConfig, draft.id, draft.meta, draft.sql, resolvedCacheTime],
    );

    // Construct a stable query key
    const queryKey = useMemo(
        () =>
            useRouteBoundQuery
                ? ['sqlSourceRoute', { apiRoute: normalizedApiRoute, draftSignature, params: resolvedParams }]
                : ['sqlSource', { apiRoute: normalizedApiRoute, datasourceId, draftSignature, sql, params: resolvedParams }],
        [datasourceId, draftSignature, normalizedApiRoute, resolvedParams, sql, useRouteBoundQuery],
    );

    const {
        data,
        dataUpdatedAt,
        isLoading: loading,
        isFetching,
        error: queryError,
        refetch,
    } = useQuery({
        queryKey,
        queryFn: async () => {
            const forceRefresh = forceRefreshRef.current;
            forceRefreshRef.current = false;

            /*
             * 缺参**不再**直接返回空数组。
             *
             * 数据源的 `params` 里可能配了默认值（服务端会在请求时补齐），
             * 前端看不到那份默认值 —— 一旦在这里拦死，就等于把「本该能出数」的卡片
             * 判成「配错了」，满屏「缺少参数」。让请求发出去，由服务端决定：
             *   · 有默认值 → 正常返回数据
             *   · 确实没有 → 返回缺参错误（提示反而更准确）
             */
            if (hasDependencyCycle) {
                return [];
            }

            if (useRouteBoundQuery) {
                const result = await runQueryByRoute!(normalizedApiRoute, {
                    args: [],
                    force_refresh: forceRefresh,
                    para: resolvedParams,
                });
                return normalizeRows(result);
            }

            if (!datasourceId) {
                console.warn(`[useSqlSourceRows] Skipping fetch: No datasourceId. API Route: ${binding?.apiRoute}`);
                return [];
            }

            const payload = {
                sql,
                datasource_id: datasourceId,
                para: resolvedParams,
                api_route: binding?.apiRoute,
                cache_time_ms: resolvedCacheTime,
                force_refresh: forceRefresh,
            };

            const result = await runQuery(payload);
            return normalizeRows(result);
        },
        enabled:
            fetchEnabled &&
            (useRouteBoundQuery ? Boolean(normalizedApiRoute) : !!datasourceId) &&
            !isInitializing &&
            // 注意不加 `!hasMissingTemplateParams`：前端不知道数据源默认值，不能替服务端下结论
            !hasDependencyCycle &&
            !initializationError,
        placeholderData: (previousData) => previousData,
        staleTime: resolvedCacheTime > 0 ? resolvedCacheTime : 0,
        gcTime: resolvedCacheTime > 0 ? resolvedCacheTime : 0,
        retry: false,
    });
    const rows = useMemo(
        // 缺参时不再强行清空：服务端兜底后拿到的数据要正常显示
        () => (hasDependencyCycle ? EMPTY_ROWS : data ?? EMPTY_ROWS),
        [data, hasDependencyCycle],
    );
    const missingTemplateParamMessage = formatMissingTemplateParamMessage(missingTemplateParamKeys);
    const dependencyCycleMessage =
        hasDependencyCycle && dependencyCyclePath
            ? `检测到循环依赖（已停止查询）：${dependencyCyclePath.join(' → ')}`
            : '';

    const initializationErrorMessage = initializationError ? formatSourceError(initializationError) : null;
    const loadError =
        initializationErrorMessage ||
        dependencyCycleMessage ||
        (queryError
            ? [missingTemplateParamMessage, formatSourceError(queryError)].filter(Boolean).join('\n')
            : missingTemplateParamMessage && !loading && !isFetching && rows.length === 0
              ? missingTemplateParamMessage
              : null);

    const handleSaveSource = useCallback(
        async (newDraft: SqlSourceDraft) => {
            const success = await saveDraft(newDraft);
            if (success) {
                // Invalidate query to refetch with new draft
                queryClient.invalidateQueries({ queryKey });
            }
            return success;
        },
        [saveDraft, queryClient, queryKey],
    );

    const reloadDatasources = useCallback(
        (force = false) => {
            return reloadReferenceData(force);
        },
        [reloadReferenceData],
    );

    const fetchRows = useCallback(
        async (force = false) => {
            if (!fetchEnabled) {
                return;
            }
            if (!force) {
                await refetch({
                    cancelRefetch: true,
                    throwOnError: false,
                });
                return;
            }

            forceRefreshRef.current = true;
            pendingForceFetchRef.current = true;
            await reloadReferenceData(true);
            if (!editingEnabled) {
                pendingForceFetchRef.current = false;
                await refetch({
                    cancelRefetch: true,
                    throwOnError: false,
                });
                return;
            }
            setForceFetchTick((value) => value + 1);
        },
        [editingEnabled, fetchEnabled, refetch, reloadReferenceData],
    );

    useEffect(() => {
        if (!pendingForceFetchRef.current || isInitializing) {
            return;
        }
        pendingForceFetchRef.current = false;
        refetch({
            cancelRefetch: true,
            throwOnError: false,
        });
    }, [forceFetchTick, isInitializing, refetch]);

    // 全页刷新队列:强制刷新(跳过服务端缓存);查询失败时抛错,由队列按失败语义处置
    const refreshForPageQueue = useCallback(async () => {
        forceRefreshRef.current = true;
        const result = await refetch({
            cancelRefetch: true,
            throwOnError: false,
        });
        if (result.status === 'error') {
            throw result.error ?? new Error('query failed');
        }
    }, [refetch]);
    const pageRefreshTargetRef = useRef<PageRefreshTarget>({ label: '', refresh: refreshForPageQueue });
    pageRefreshTargetRef.current = {
        label: draft.name || binding?.name || normalizedApiRoute || kind,
        refresh: refreshForPageQueue,
    };
    // 页面作用域：多标签保活时刷新只命中本面板；无作用域（独立嵌入壳）退化为全局登记
    const pageScope = useDataSourcePageScope();
    useEffect(() => {
        if (!fetchEnabled) {
            return;
        }
        const registrationId = registerPageRefreshTarget(() => pageRefreshTargetRef.current, pageScope);
        return () => unregisterPageRefreshTarget(registrationId);
    }, [fetchEnabled, pageScope]);

    // 新鲜度上报：供顶栏刷新状态/编辑器新鲜度块/发布面时间戳只读消费。
    // 同一 apiRoute 多实例合并为一条（最新胜出）；无页面作用域不登记。
    const sourceStatusId = normalizedApiRoute || draft.apiRoute || draft.name || kind;
    const sourceStatusLabel = draft.name || binding?.name || normalizedApiRoute || kind;
    const sourceErrorMessage = queryError ? formatSourceError(queryError) : undefined;
    useEffect(() => {
        if (!pageScope || !fetchEnabled) {
            return;
        }
        reportBoardSourceStatus(pageScope, sourceStatusId, {
            label: sourceStatusLabel,
            dataUpdatedAt: dataUpdatedAt || undefined,
            errorMessage: sourceErrorMessage,
            fetching: isFetching,
            cacheTimeMs: resolvedCacheTime,
            routeBound: useRouteBoundQuery,
        });
    }, [fetchEnabled, pageScope, sourceStatusId, sourceStatusLabel, dataUpdatedAt, sourceErrorMessage, isFetching, resolvedCacheTime, useRouteBoundQuery]);
    useEffect(() => {
        if (!pageScope || !fetchEnabled) {
            return;
        }
        return () => removeBoardSourceStatus(pageScope, sourceStatusId);
    }, [fetchEnabled, pageScope, sourceStatusId]);

    return {
        rows,
        isInitializing,
        loading: isInitializing || loading,
        loadError,
        sql,
        datasourceId,
        datasources,
        topicOptions,
        sourceDraft: draft,
        // 无对应片段、正在用代码里的默认 SQL —— 消费方据此提示「未配置」
        usingDefaultSql: draft.usingDefaultSql ?? false,
        // 新鲜度观测：最近取数成功时间戳（0=尚未成功）/是否正在取数/服务端缓存 TTL
        dataUpdatedAt,
        isFetching,
        cacheTimeMs: resolvedCacheTime,
        fetchRows,
        handleSaveSource,
        reloadDatasources,
    };
};
