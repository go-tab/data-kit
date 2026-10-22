import { getDataSourceServices } from '../../../adapters';
import {
    buildDefaultSqlSourceMeta,
    mergeSqlSourceMeta,
    normalizeApiRoute,
    toNullableNumber,
    toOptionalNumber,
    type SqlSnippetBinding,
    type SqlSnippetRecord,
    type SqlSourceSaveOptions,
    type SqlSourceDraft,
    type SqlSourceKind,
} from '../../../core/sqlSource';
import {
    invalidateSqlSnippetRouteCache,
    loadSqlSnippetById,
    loadSqlSnippetSummaries,
    upsertSqlSnippetCache,
} from '../../sqlSourceReferenceCache';
import {
    buildDraft,
    findSnippetForBinding,
    normalizeSqlSourceCacheTimeMs,
    parsePersistedSqlSourceParams,
} from '../utils';

interface SavePersistedSqlSourceDraftOptions {
    binding?: SqlSnippetBinding;
    defaultMeta?: SqlSourceDraft['meta'];
    draft: SqlSourceDraft;
    invalidateQueries?: (route: string) => void;
    isZh: boolean;
    kind?: SqlSourceKind;
    message: {
        error: (...args: any[]) => void;
        info: (...args: any[]) => void;
        success: (...args: any[]) => void;
        warning: (...args: any[]) => void;
    };
    saveOptions?: SqlSourceSaveOptions;
    setDraft: (value: SqlSourceDraft) => void;
    t: (key: string) => string;
}

export const savePersistedSqlSourceDraft = async ({
    binding,
    defaultMeta,
    draft: nextDraft,
    invalidateQueries,
    isZh,
    kind,
    message,
    saveOptions,
    setDraft,
    t,
}: SavePersistedSqlSourceDraftOptions) => {
    const { createSQL, createSQLVersion, saveSQLWithVersion, updateSQL } = getDataSourceServices();
    const createVersionRequest = saveOptions?.createVersion;
    const normalizedDraft: SqlSourceDraft = {
        ...nextDraft,
        name: nextDraft.name.trim(),
        apiRoute: normalizeApiRoute(nextDraft.apiRoute),
        description: nextDraft.description.trim(),
        datasourceId: toOptionalNumber(nextDraft.datasourceId),
        topicId: toNullableNumber(nextDraft.topicId),
        mainTable: (nextDraft.mainTable || '').trim(),
        sql: nextDraft.sql,
        cacheTimeMs: normalizeSqlSourceCacheTimeMs(nextDraft.cacheTimeMs),
        meta: mergeSqlSourceMeta(
            buildDefaultSqlSourceMeta(kind ?? 'indicator'),
            defaultMeta,
            nextDraft.meta,
        ),
    };

    if (!normalizedDraft.datasourceId) {
        message.error(t('indicator.select_datasource'));
        return false;
    }

    if (!normalizedDraft.name || !normalizedDraft.apiRoute) {
        message.error(isZh ? '名称和数据路由不能为空' : 'Name and data route are required');
        return false;
    }

    try {
        let persistedId = normalizedDraft.id;
        let existingSnippet: SqlSnippetRecord | undefined;

        const sqlSnippets = await loadSqlSnippetSummaries(true);

        if (!persistedId) {
            const byBinding = findSnippetForBinding(sqlSnippets, binding);
            if (byBinding) {
                persistedId = toOptionalNumber(byBinding.id);
                existingSnippet = byBinding;
            }
        }

        const selectedRouteSnippet = sqlSnippets.find(
            (item) => normalizeApiRoute(item.api_route) === normalizedDraft.apiRoute,
        );
        const selectedRouteSnippetId = toOptionalNumber(selectedRouteSnippet?.id);
        const persistedIdNumber = toOptionalNumber(persistedId);

        if (selectedRouteSnippet && selectedRouteSnippetId && selectedRouteSnippetId !== persistedIdNumber) {
            const selectedSnippetDetail =
                (await loadSqlSnippetById(selectedRouteSnippetId, true)) || selectedRouteSnippet;
            const selectedRoute = normalizeApiRoute(
                selectedSnippetDetail.api_route || selectedSnippetDetail.binding_key || normalizedDraft.apiRoute,
            );
            const cachedRecord: SqlSnippetRecord = {
                ...selectedSnippetDetail,
                id: selectedRouteSnippetId,
                api_route: selectedRoute,
            };

            upsertSqlSnippetCache(cachedRecord);
            invalidateSqlSnippetRouteCache(selectedRoute);
            invalidateQueries?.(selectedRoute);
            setDraft(
                buildDraft({
                    binding,
                    defaultSql: normalizedDraft.sql,
                    snippet: cachedRecord,
                    defaultMeta,
                    kind,
                    datasourceId: toOptionalNumber(cachedRecord.datasource_id) ?? normalizedDraft.datasourceId,
                }),
            );
            return true;
        }

        if (!persistedId || (existingSnippet && normalizeApiRoute(existingSnippet.api_route) !== normalizedDraft.apiRoute)) {
            const conflictSnippet = sqlSnippets.find(
                (item) => normalizeApiRoute(item.api_route) === normalizedDraft.apiRoute,
            );
            if (conflictSnippet) {
                persistedId = toOptionalNumber(conflictSnippet.id);
            }
        }

        let persistedSnippet: SqlSnippetRecord | undefined;
        if (persistedId) {
            persistedSnippet = await loadSqlSnippetById(persistedId, true);
        }

        const persistedParams = parsePersistedSqlSourceParams(persistedSnippet?.params);
        const paramsToPersist = normalizedDraft.params ?? persistedParams ?? {};
        const baseRevision = normalizedDraft.revision ?? toOptionalNumber(persistedSnippet?.revision);
        // 有编辑上下文时沿用上下文的绑定路由；独立详情页没有 binding 时保留原 binding_key，
        // 避免把历史页面依赖的别名静默改写成 api_route。
        const bindingKey = normalizeApiRoute(
            binding?.apiRoute || persistedSnippet?.binding_key || normalizedDraft.apiRoute,
        );

        const payload = {
            name: normalizedDraft.name,
            datasource_id: normalizedDraft.datasourceId,
            topic_id: normalizedDraft.topicId,
            main_table: normalizedDraft.mainTable,
            binding_key: bindingKey,
            description: normalizedDraft.description,
            api_route: normalizedDraft.apiRoute,
            sql_text: normalizedDraft.sql,
            params: paramsToPersist,
            meta: normalizedDraft.meta || {},
            config_text: normalizedDraft.configText,
            cache_time_ms: normalizedDraft.cacheTimeMs,
            ...(persistedId && baseRevision != null ? { base_revision: baseRevision } : {}),
        };

        let savedSnippet: SqlSnippetRecord | undefined;
        let savedRevisionFromResponse: number | undefined;
        let versionOutcomes: Array<{ created?: boolean; version?: number }> = [];
        let createdNewSnippet = false;
        if (persistedId) {
            if (createVersionRequest && typeof saveSQLWithVersion === 'function') {
                const scopes = createVersionRequest.scopes?.length
                    ? createVersionRequest.scopes
                    : (['sql', 'meta'] as const);
                const scope = scopes.length > 1 ? 'all' : scopes[0];
                const result = await saveSQLWithVersion(persistedId, {
                    ...payload,
                    note: createVersionRequest.note ?? '',
                    scope,
                });
                savedRevisionFromResponse = toOptionalNumber(result?.revision);
                versionOutcomes = scopes
                    .map((scope) => result?.versions?.[scope])
                    .filter(Boolean);
            } else {
                await updateSQL(persistedId, payload);
                if (createVersionRequest && typeof createSQLVersion === 'function') {
                    const scopes = createVersionRequest.scopes?.length
                        ? createVersionRequest.scopes
                        : (['sql', 'meta'] as const);
                    for (const scope of scopes) {
                        const result = await createSQLVersion(persistedId, { scope, note: createVersionRequest.note });
                        versionOutcomes.push(result);
                    }
                } else if (createVersionRequest) {
                    message.warning(isZh ? '保存成功，但当前环境不支持创建版本' : 'Saved, but versioning is not available');
                }
            }
            savedSnippet = await loadSqlSnippetById(persistedId, true);
        } else {
            const created = await createSQL(payload);
            persistedId = toOptionalNumber(created?.id);
            savedSnippet = created as SqlSnippetRecord | undefined;
            createdNewSnippet = Boolean(persistedId && createVersionRequest);
            // 回读一次，拿到服务端归一化后的 cache_time_ms / params / revision。
            if (persistedId) {
                savedSnippet = (await loadSqlSnippetById(persistedId, true)) ?? savedSnippet;
            }
        }

        const savedRevision =
            toOptionalNumber(savedSnippet?.revision) ??
            savedRevisionFromResponse ??
            (persistedId && baseRevision != null ? baseRevision + 1 : undefined);
        const savedCacheTimeMs = savedSnippet?.cache_time_ms != null
            ? normalizeSqlSourceCacheTimeMs(savedSnippet.cache_time_ms)
            : normalizedDraft.cacheTimeMs;
        const savedParamsValue = parsePersistedSqlSourceParams(savedSnippet?.params) ?? paramsToPersist;

        const cachedRecord: SqlSnippetRecord = {
            id: persistedId,
            name: normalizedDraft.name,
            datasource_id: normalizedDraft.datasourceId,
            topic_id: normalizedDraft.topicId,
            main_table: normalizedDraft.mainTable,
            binding_key: bindingKey,
            description: normalizedDraft.description,
            api_route: normalizedDraft.apiRoute,
            sql_text: normalizedDraft.sql,
            params: savedParamsValue,
            meta: normalizedDraft.meta,
            config_text: normalizedDraft.configText,
            cache_time_ms: savedCacheTimeMs,
            revision: savedRevision,
        };

        upsertSqlSnippetCache(cachedRecord);
        invalidateSqlSnippetRouteCache(normalizedDraft.apiRoute);
        invalidateQueries?.(normalizedDraft.apiRoute);
        setDraft({
            ...normalizedDraft,
            id: persistedId,
            configText: normalizedDraft.configText,
            cacheTimeMs: savedCacheTimeMs,
            params: savedParamsValue,
            revision: savedRevision,
            hasPersistedConfig: true,
        });
        if (createVersionRequest) {
            if (createdNewSnippet) {
                message.success(isZh ? '已保存，并生成初始版本 v1' : 'Saved with initial version v1');
            } else if (versionOutcomes.some((item) => item?.created)) {
                message.success(isZh ? '保存成功，版本已更新' : 'Saved and version updated');
            } else if (versionOutcomes.length > 0) {
                message.info(isZh ? '保存成功，内容与最新版本一致，未新建版本' : 'Saved; content matches the latest version');
            }
        }
        return true;
    } catch (error: any) {
        console.error('Failed to persist SQL snippet:', error);
        if (error?.code === 'SQL_SNIPPET_VERSION_CONFLICT') {
            const who = error?.data?.updated_by_name;
            message.error(
                who
                    ? (isZh ? `保存失败：该数据源已被 ${who} 修改，请刷新后重试` : `Save failed: modified by ${who}`)
                    : (isZh ? '保存失败：该数据源已被他人修改，请刷新后重试' : 'Save failed: the data source was modified'),
            );
            return false;
        }
        if (error?.code === 'SQL_SNIPPET_ROUTE_IMMUTABLE') {
            message.error(isZh ? '接口地址不可修改' : 'API route is immutable');
            return false;
        }
        if (error?.code === 'SQL_VERSIONING_DISABLED') {
            message.error(isZh ? '版本表尚未启用，请先执行数据库迁移' : 'Versioning is not enabled; run the schema migration first');
            return false;
        }
        message.error(error?.error || 'Save failed');
        return false;
    }
};
