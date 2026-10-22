/**
 * 路由相关的辅助函数：处理 API 路由的标准化和别名映射。
 */

const normalizeApiRouteRaw = (route?: string) => (route || '').replace(/^\s*\/+/, '').trim();

const SQL_ROUTE_PREFIX_ALIASES = [
    {
        canonical: 'boards/quality-v2/qm1/common/',
        legacy: 'boards/quality-v2/qm1/common/',
    },
    {
        canonical: 'boards/quality-v2/qm-common/',
        legacy: 'boards/quality-v2/qm1/',
    },
    {
        canonical: 'boards/quality-v2/qm1_new/filters/',
        legacy: 'boards/quality-v2/qm1/filters/',
    },
    {
        canonical: 'boards/quality/q1_v3/common/',
        legacy: 'q1_v3/common/',
    },
    {
        canonical: 'boards/quality/q1_v3/common/factory_list',
        legacy: 'q1_plus/common/factory_list',
    },
    {
        canonical: 'boards/quality/q2/common/factory_list',
        legacy: 'boards/quality-v2/qm2/common/factory-button-list',
    },
] as const;

const toCanonicalSqlRoute = (route?: string) => {
    const normalizedRoute = normalizeApiRouteRaw(route);
    const matchedAlias = SQL_ROUTE_PREFIX_ALIASES.find((alias) => normalizedRoute.startsWith(alias.legacy));
    if (!matchedAlias) {
        return normalizedRoute;
    }

    return `${matchedAlias.canonical}${normalizedRoute.slice(matchedAlias.legacy.length)}`;
};

/**
 * 标准化 API 路由，将旧版本路由映射到规范化路由
 */
export const normalizeApiRoute = (route?: string) => toCanonicalSqlRoute(route);

/**
 * 获取 API 路由的查找候选列表，用于向下兼容
 */
export const getSqlRouteLookupCandidates = (route?: string) => {
    const canonicalRoute = toCanonicalSqlRoute(route);
    if (!canonicalRoute) {
        return [];
    }

    const candidates = [canonicalRoute];
    SQL_ROUTE_PREFIX_ALIASES.forEach((alias) => {
        if (!canonicalRoute.startsWith(alias.canonical)) {
            return;
        }

        const legacyRoute = `${alias.legacy}${canonicalRoute.slice(alias.canonical.length)}`;
        if (!candidates.includes(legacyRoute)) {
            candidates.push(legacyRoute);
        }
    });

    return candidates;
};
