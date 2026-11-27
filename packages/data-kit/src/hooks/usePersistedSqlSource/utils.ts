import {
    buildDefaultSqlSourceMeta,
    mergeSqlSourceMeta,
    normalizeApiRoute,
    parseSqlSourceConfigText,
    parseSqlSourceMeta,
    toNullableNumber,
    toOptionalNumber,
} from '../../core/sqlSource';
import type { SqlSnippetBinding, SqlSnippetRecord, SqlSourceDraft, SqlSourceKind, SqlSourceMeta } from '../../core/sqlSource';

/**
 * 获取默认的数据源 ID
 * @param items 数据源列表
 * @returns 默认的数据源 ID
 */
export const getDefaultDatasourceId = (items: Array<{ id: number; type?: string }>) =>
    items.find((item) => item.type === 'mysql')?.id ?? items[0]?.id;

/**
 * 解析持久化的配置文本
 * @param configText 配置文本
 * @returns 解析后的对象
 */
export const parsePersistedConfigText = (configText?: string | null) => {
    if (!configText?.trim()) {
        return undefined;
    }
    try {
        return parseSqlSourceConfigText(configText);
    } catch {
        return undefined;
    }
};

export const defaultSqlSourceCacheTimeMs = 5 * 60 * 1000;

export const normalizeSqlSourceCacheTimeMs = (value: unknown, fallback = defaultSqlSourceCacheTimeMs) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
        return fallback;
    }
    return Math.max(0, Math.round(parsed));
};

export const parsePersistedSqlSourceParams = (
    params?: SqlSnippetRecord['params'],
): Record<string, any> | undefined => {
    if (params == null) {
        return undefined;
    }
    if (typeof params === 'object') {
        return params;
    }
    if (!params.trim()) {
        return undefined;
    }
    try {
        const parsed = JSON.parse(params);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : undefined;
    } catch {
        return undefined;
    }
};

/**
 * 构建数据源草稿对象
 * @param options 构建选项
 * @returns 草稿对象
 */
export const buildDraft = ({
    binding,
    defaultSql,
    datasourceId,
    snippet,
    defaultMeta,
    kind,
}: {
    binding?: SqlSnippetBinding;
    defaultSql?: string;
    datasourceId?: number;
    snippet?: SqlSnippetRecord;
    defaultMeta?: SqlSourceMeta;
    kind?: SqlSourceKind;
}): SqlSourceDraft => {
    const parsedMeta = parseSqlSourceMeta(snippet?.meta);
    const parsedConfigText = parsePersistedConfigText(snippet?.config_text);
    const persistedConfig =
        typeof snippet?.config_text === 'string'
            ? snippet.config_text.trim().length > 0
            : Boolean(parsedMeta.config && Object.keys(parsedMeta.config).length > 0);
    const mergedMeta = mergeSqlSourceMeta(
        buildDefaultSqlSourceMeta(kind ?? 'indicator'),
        defaultMeta || {},
        parsedMeta,
        parsedConfigText ? { config: parsedConfigText } : undefined,
    );

    return {
        id: toOptionalNumber(snippet?.id),
        name: snippet?.name || binding?.name || '',
        datasourceId: toOptionalNumber(snippet?.datasource_id) ?? datasourceId,
        topicId: toNullableNumber(snippet?.topic_id) ?? binding?.topicId ?? null,
        mainTable: snippet?.main_table || '',
        apiRoute: normalizeApiRoute(snippet?.api_route || binding?.apiRoute),
        description: snippet?.description || binding?.description || '',
        sql: snippet ? snippet.sql_text || '' : defaultSql || '',
        templateParamKeys: snippet?.template_param_keys,
        configText: snippet?.config_text,
        cacheTimeMs: normalizeSqlSourceCacheTimeMs(snippet?.cache_time_ms),
        params: parsePersistedSqlSourceParams(snippet?.params),
        revision: toOptionalNumber(snippet?.revision),
        hasPersistedConfig: persistedConfig,
        // 没有片段却拿到了默认 SQL —— 说明这一槽位还没在库里配置过；
        // 公开投影会剥离 sql_text，片段存在即视为已配置，不能误标「未配置」。
        usingDefaultSql: !snippet && Boolean(defaultSql && defaultSql.trim()),
        meta: mergedMeta,
    };
};

/**
 * 根据绑定信息查找对应的代码片段
 * @param items 代码片段列表
 * @param binding 绑定信息
 * @returns 匹配的代码片段
 */
export const findSnippetForBinding = (items: SqlSnippetRecord[], binding?: SqlSnippetBinding) => {
    const normalizedBindingKey = normalizeApiRoute(binding?.apiRoute);
    if (!normalizedBindingKey) {
        return undefined;
    }

    return items.find(
        (item) =>
            normalizeApiRoute(item.binding_key) === normalizedBindingKey ||
            normalizeApiRoute(item.api_route) === normalizedBindingKey,
    );
};
