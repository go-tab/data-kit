import { getDataSourceServices } from '../adapters';
import {
    getSqlRouteLookupCandidates,
    type SqlSnippetRecord,
} from '../core/sqlSource';
import {
    normalizeDatasources,
    normalizeRoute,
    normalizeTopics,
    type BasicReferenceData,
    type ReferenceData,
    toSummaryRecord,
} from './sqlSourceReferenceCacheParts/normalizers';
import { sqlSourceReferenceCacheState as cacheState } from './sqlSourceReferenceCacheParts/state';

export const invalidateSqlSourceReferenceCache = () => {
    cacheState.referenceDataCache = null;
    cacheState.referenceDataPromise = null;
    cacheState.basicReferenceDataCache = null;
    cacheState.basicReferenceDataPromise = null;
    cacheState.sqlSnippetSummaryCache = null;
    cacheState.sqlSnippetSummaryPromise = null;
    cacheState.sqlSnippetDetailByIdCache.clear();
    cacheState.sqlSnippetDetailByRouteCache.clear();
    cacheState.publicSqlSnippetByRouteCache.clear();
    cacheState.publicSqlSnippetByRoutePromise.clear();
};

export const invalidateSqlSnippetRouteCache = (route?: string) => {
    const routeCandidates = getSqlRouteLookupCandidates(route);
    if (routeCandidates.length === 0) {
        return;
    }

    routeCandidates.forEach((routeKey) => {
        cacheState.sqlSnippetDetailByRouteCache.delete(routeKey);
        cacheState.publicSqlSnippetByRouteCache.delete(routeKey);
        cacheState.publicSqlSnippetByRoutePromise.delete(routeKey);
    });

    cacheState.referenceDataCache = null;
    cacheState.referenceDataPromise = null;
};

const isRouteMissingError = (error: unknown) =>
    Boolean(error && typeof error === 'object' && (error as Record<string, unknown>).code === 'ROUTE_NOT_FOUND');

export const loadSqlSourceBasicReferenceData = async (force = false): Promise<BasicReferenceData> => {
    const { listDatasources, listTopics } = getDataSourceServices();

    if (!force && cacheState.basicReferenceDataCache) {
        return cacheState.basicReferenceDataCache;
    }
    if (!force && cacheState.basicReferenceDataPromise) {
        return cacheState.basicReferenceDataPromise;
    }

    const request = Promise.all([listDatasources(), listTopics()]).then(([datasourceItems, topicItems]) => {
        const value = {
            datasources: normalizeDatasources(datasourceItems || []),
            topicOptions: normalizeTopics(topicItems || []),
        };
        cacheState.basicReferenceDataCache = value;
        return value;
    });
    cacheState.basicReferenceDataPromise = request.finally(() => {
        cacheState.basicReferenceDataPromise = null;
    });

    return cacheState.basicReferenceDataPromise;
};

export const loadSqlSourceReferenceData = async (force = false): Promise<ReferenceData> => {
    const { listSQLSummaries } = getDataSourceServices();

    if (!force && cacheState.referenceDataCache) {
        return cacheState.referenceDataCache;
    }
    if (!force && cacheState.referenceDataPromise) {
        return cacheState.referenceDataPromise;
    }

    cacheState.referenceDataPromise = Promise.all([
        loadSqlSourceBasicReferenceData(force),
        listSQLSummaries(),
    ]).then(([basicReferenceData, snippetItems]) => {
        cacheState.sqlSnippetSummaryCache = (snippetItems || []) as SqlSnippetRecord[];
        const value = {
            datasources: basicReferenceData.datasources,
            topicOptions: basicReferenceData.topicOptions,
            snippetSummaries: cacheState.sqlSnippetSummaryCache,
        };
        cacheState.referenceDataCache = value;
        return value;
    }).finally(() => {
        cacheState.referenceDataPromise = null;
    });

    return cacheState.referenceDataPromise;
};

export const loadSqlSnippetSummaries = async (force = false): Promise<SqlSnippetRecord[]> => {
    const { listSQLSummaries } = getDataSourceServices();

    if (!force && cacheState.sqlSnippetSummaryCache) {
        return cacheState.sqlSnippetSummaryCache;
    }
    if (!force && cacheState.sqlSnippetSummaryPromise) {
        return cacheState.sqlSnippetSummaryPromise;
    }

    cacheState.sqlSnippetSummaryPromise = listSQLSummaries()
        .then((items) => {
            cacheState.sqlSnippetSummaryCache = (items || []) as SqlSnippetRecord[];
            if (cacheState.referenceDataCache) {
                cacheState.referenceDataCache = {
                    ...cacheState.referenceDataCache,
                    snippetSummaries: cacheState.sqlSnippetSummaryCache,
                };
            }
            return cacheState.sqlSnippetSummaryCache;
        })
        .finally(() => {
            cacheState.sqlSnippetSummaryPromise = null;
        });

    return cacheState.sqlSnippetSummaryPromise;
};

export const loadSqlSnippetById = async (id: number | string, force = false): Promise<SqlSnippetRecord | undefined> => {
    const { getSQL } = getDataSourceServices();
    const cacheKey = String(id);
    if (!force && cacheState.sqlSnippetDetailByIdCache.has(cacheKey)) {
        return cacheState.sqlSnippetDetailByIdCache.get(cacheKey);
    }

    const record = (await getSQL(id)) as SqlSnippetRecord;
    if (!record) {
        return undefined;
    }
    cacheState.sqlSnippetDetailByIdCache.set(cacheKey, record);
    const routeKey = normalizeRoute(record.api_route || record.binding_key);
    if (routeKey) {
        cacheState.sqlSnippetDetailByRouteCache.set(routeKey, record);
    }
    upsertSqlSnippetCache(record);
    return record;
};

export const loadSqlSnippetByRoute = async (route?: string, force = false): Promise<SqlSnippetRecord | undefined> => {
    const { lookupSQLByRoute } = getDataSourceServices();
    const routeCandidates = getSqlRouteLookupCandidates(route);
    if (routeCandidates.length === 0) {
        return undefined;
    }

    if (!force) {
        const cachedSnippet = routeCandidates
            .map((routeKey) => cacheState.sqlSnippetDetailByRouteCache.get(routeKey))
            .find((record) => record !== undefined);
        if (cachedSnippet) {
            return cachedSnippet;
        }
    }

    for (const routeKey of routeCandidates) {
        try {
            const record = (await lookupSQLByRoute(routeKey)) as SqlSnippetRecord;
            if (!record) {
                continue;
            }
            const idKey = record.id == null ? '' : String(record.id);
            if (idKey) {
                cacheState.sqlSnippetDetailByIdCache.set(idKey, record);
            }
            getSqlRouteLookupCandidates(record.api_route || record.binding_key).forEach((candidate) => {
                cacheState.sqlSnippetDetailByRouteCache.set(candidate, record);
            });
            upsertSqlSnippetCache(record);
            return record;
        } catch (error) {
            if (!isRouteMissingError(error)) {
                throw error;
            }
        }
    }

    return undefined;
};

export const loadPublicSqlSnippetByRoute = async (route?: string, force = false): Promise<SqlSnippetRecord | undefined> => {
    const { lookupPublicSQLByRoute } = getDataSourceServices();
    const routeCandidates = getSqlRouteLookupCandidates(route);
    if (!lookupPublicSQLByRoute || routeCandidates.length === 0) {
        return undefined;
    }

    if (!force) {
        const cachedPublicSnippet = routeCandidates
            .map((routeKey) => cacheState.publicSqlSnippetByRouteCache.get(routeKey))
            .find((record) => record !== undefined);
        if (cachedPublicSnippet) {
            return cachedPublicSnippet;
        }
    }

    for (const routeKey of routeCandidates) {
        if (!force && cacheState.publicSqlSnippetByRoutePromise.has(routeKey)) {
            const inflight = cacheState.publicSqlSnippetByRoutePromise.get(routeKey);
            if (inflight) {
                const inflightRecord = await inflight;
                if (inflightRecord) {
                    return inflightRecord;
                }
            }
        }

        const inflight = Promise.resolve()
            .then(() => lookupPublicSQLByRoute(routeKey))
            .then((value) => {
                const record = value as SqlSnippetRecord | undefined;
                if (!record) {
                    return undefined;
                }

                getSqlRouteLookupCandidates(record.api_route || record.binding_key || routeKey).forEach((candidate) => {
                    cacheState.publicSqlSnippetByRouteCache.set(candidate, record);
                });
                return record;
            })
            .catch((error: unknown) => {
                // 未配置持久化片段是合法默认态；权限/登录/网络错误必须向上传递，不能伪装成未配置。
                if (isRouteMissingError(error)) {
                    return undefined;
                }
                throw error;
            })
            .finally(() => {
                cacheState.publicSqlSnippetByRoutePromise.delete(routeKey);
            });

        cacheState.publicSqlSnippetByRoutePromise.set(routeKey, inflight);
        const record = await inflight;
        if (record) {
            return record;
        }
    }

    return undefined;
};

export const upsertSqlSnippetCache = (record: SqlSnippetRecord) => {
    const id = record.id == null ? undefined : String(record.id);
    const routeKey = normalizeRoute(record.api_route || record.binding_key);
    const summaryRecord = toSummaryRecord(record);

    if (id) {
        cacheState.sqlSnippetDetailByIdCache.set(id, {
            ...(cacheState.sqlSnippetDetailByIdCache.get(id) || {}),
            ...record,
        });
    }
    if (routeKey) {
        cacheState.sqlSnippetDetailByRouteCache.set(routeKey, {
            ...(cacheState.sqlSnippetDetailByRouteCache.get(routeKey) || {}),
            ...record,
        });
        getSqlRouteLookupCandidates(routeKey).forEach((candidate) => {
            cacheState.sqlSnippetDetailByRouteCache.set(candidate, {
                ...(cacheState.sqlSnippetDetailByRouteCache.get(candidate) || {}),
                ...record,
            });
        });
    }

    if (!cacheState.sqlSnippetSummaryCache) {
        cacheState.sqlSnippetSummaryCache = [summaryRecord];
    } else {
        const index = cacheState.sqlSnippetSummaryCache.findIndex((item) => String(item.id) === id);
        if (index >= 0) {
            cacheState.sqlSnippetSummaryCache[index] = { ...cacheState.sqlSnippetSummaryCache[index], ...summaryRecord };
        } else {
            cacheState.sqlSnippetSummaryCache = [summaryRecord, ...cacheState.sqlSnippetSummaryCache];
        }
    }

    if (cacheState.referenceDataCache) {
        cacheState.referenceDataCache = {
            ...cacheState.referenceDataCache,
            snippetSummaries: cacheState.sqlSnippetSummaryCache,
        };
    }
};
