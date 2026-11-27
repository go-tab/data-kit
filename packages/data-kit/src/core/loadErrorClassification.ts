/**
 * 取数错误分类：把后端错误包络（code/message/meta，经 formatSourceError 拼进
 * loadError 字符串）翻译成面向使用者的明确失败原因，替代笼统的「数据加载失败」爆红。
 *
 * 分类口径（与后端 handlers/dynamicdata/route.go、sqlsnippets/route_access.go 的错误码对齐）：
 *   · ROUTE_ACCESS_DENIED / SCOPE_DENIED → 暂无权限（中性提示，不是故障，不爆红）
 *   · ROUTE_AUTH_REQUIRED / AUTH_REQUIRED → 登录态失效
 *   · ROUTE_DISABLED / ROUTE_NOT_FOUND   → 接口停用 / 接口未配置
 *   · MISSING_QUERY_PARAMS               → 缺少查询参数（附参数名）
 *   · QUERY_EXECUTE_ERROR                → 按驱动错误细分：数据库连接失败 /
 *     数据库账号密码错误 / 查询超时 / 查询执行失败
 *
 * label 是所有人可见的短原因；detail 是补充说明（不含原始连接串/SQL，
 * 完整原始错误仍由编辑态展示，便于开发者定位）。
 */

export type LoadErrorKind =
    | 'denied'
    | 'auth'
    | 'route_disabled'
    | 'route_missing'
    | 'datasource_missing'
    | 'missing_params'
    | 'db_connect'
    | 'db_auth'
    | 'timeout'
    | 'query'
    | 'config'
    | 'unknown';

/** error=故障（红）；warning=配置问题（橙）；neutral=权限/登录/停用等非故障态（灰）。 */
export type LoadErrorTone = 'error' | 'warning' | 'neutral';

export interface LoadErrorClassification {
    kind: LoadErrorKind;
    tone: LoadErrorTone;
    label: string;
    detail: string;
}

export const LOAD_ERROR_TONE_COLORS: Record<LoadErrorTone, string> = {
    error: '#cf1322',
    warning: '#ad6800',
    neutral: '#526173',
};

interface KindText {
    tone: LoadErrorTone;
    zh: { label: string; detail: string };
    en: { label: string; detail: string };
}

const KIND_TEXTS: Record<Exclude<LoadErrorKind, 'missing_params'>, KindText> = {
    denied: {
        tone: 'neutral',
        zh: { label: '暂无权限', detail: '当前账号没有查看该数据的权限，请联系管理员开通' },
        en: { label: 'No permission', detail: 'Your account cannot access this data. Contact the administrator.' },
    },
    auth: {
        tone: 'neutral',
        zh: { label: '登录已失效', detail: '请重新登录后再试' },
        en: { label: 'Session expired', detail: 'Please sign in again.' },
    },
    route_disabled: {
        tone: 'neutral',
        zh: { label: '数据接口已停用', detail: '该数据接口已被管理员停用' },
        en: { label: 'Data API disabled', detail: 'This data API has been disabled by the administrator.' },
    },
    route_missing: {
        tone: 'warning',
        zh: { label: '数据接口未配置', detail: '请联系管理员在 SQL 管理中配置该接口' },
        en: { label: 'Data API not configured', detail: 'Ask the administrator to configure this API in SQL management.' },
    },
    datasource_missing: {
        tone: 'warning',
        zh: { label: '数据源不存在', detail: '数据源未配置或已删除，请联系管理员检查' },
        en: { label: 'Datasource missing', detail: 'The datasource is missing or deleted. Contact the administrator.' },
    },
    db_connect: {
        tone: 'error',
        zh: { label: '数据库连接失败', detail: '无法连接到数据库服务器，请联系管理员检查数据源配置与网络' },
        en: { label: 'Database connection failed', detail: 'Cannot reach the database server. Ask the administrator to check the datasource and network.' },
    },
    db_auth: {
        tone: 'error',
        zh: { label: '数据库连接失败：账号或密码错误', detail: '数据库拒绝了连接凭据，请联系管理员检查数据源账号密码' },
        en: { label: 'Database connection failed: invalid credentials', detail: 'The database rejected the credentials. Ask the administrator to check the datasource account.' },
    },
    timeout: {
        tone: 'error',
        zh: { label: '数据库查询超时', detail: '数据库响应超时，请稍后重试或联系管理员优化查询' },
        en: { label: 'Database query timed out', detail: 'The database did not respond in time. Retry later or ask the administrator to optimize the query.' },
    },
    query: {
        tone: 'error',
        zh: { label: '查询执行失败', detail: 'SQL 执行出错，请联系管理员检查查询语句' },
        en: { label: 'Query execution failed', detail: 'The SQL failed to execute. Ask the administrator to review the query.' },
    },
    config: {
        tone: 'warning',
        zh: { label: '数据源配置错误', detail: '数据源参数存在循环依赖等问题，请联系管理员检查配置' },
        en: { label: 'Datasource configuration error', detail: 'The datasource parameters have issues such as dependency cycles. Contact the administrator.' },
    },
    unknown: {
        tone: 'error',
        zh: { label: '数据加载失败', detail: '请联系管理员排查' },
        en: { label: 'Failed to load data', detail: 'Contact the administrator for troubleshooting.' },
    },
};

const MISSING_PARAMS_TEXT = {
    tone: 'warning' as LoadErrorTone,
    zh: { label: '缺少查询参数', detail: '请先选择或填写必需的查询条件' },
    en: { label: 'Missing query parameters', detail: 'Select or fill in the required query conditions first.' },
};

/** 从 loadError 文本中提取缺参名（后端 meta.missing_params 或前端缺参提示）。 */
const extractMissingParamNames = (loadError: string): string[] => {
    const names = new Set<string>();
    const metaMatch = loadError.match(/"missing_params"\s*:\s*\[([^\]]*)\]/);
    if (metaMatch) {
        for (const item of metaMatch[1].match(/"([^"]+)"/g) || []) {
            names.add(item.replace(/"/g, '').replace(/^para\./, ''));
        }
    }
    for (const pattern of [/缺少参数：para\.([\w.]+)/g, /missing query params: para\.([\w.]+)/g]) {
        let match: RegExpExecArray | null;
        while ((match = pattern.exec(loadError)) !== null) {
            names.add(match[1]);
        }
    }
    return [...names];
};

const extractMissingPermissionCode = (loadError: string): string | undefined =>
    loadError.match(/"missing_permission_code"\s*:\s*"([^"]+)"/)?.[1];

/** 驱动层连接类错误特征（MySQL/PostgreSQL/Oracle/SQL Server/达梦等常见报文）。 */
const DB_AUTH_PATTERN = /access denied for user|login failed|ora-01017|password authentication failed|28p01|18456|login error/i;
const DB_CONNECT_PATTERN =
    /dial tcp|connection refused|no such host|unreachable|connection reset|broken pipe|network|no connection info|unknown database|ora-12\d{3}|could not connect|can't connect|bad connection|tls handshake|server is not available|does not exist or access denied/i;
const TIMEOUT_PATTERN = /timed out|timeout|deadline exceeded|ora-01013/i;

const detectKind = (loadError: string): LoadErrorKind => {
    // 权限/登录/路由态优先：这些是明确的平台错误码，先于驱动报文判定。
    if (loadError.includes('ROUTE_ACCESS_DENIED') || loadError.includes('SCOPE_DENIED') || loadError.includes('ACCESS_DENIED')) return 'denied';
    if (loadError.includes('ROUTE_AUTH_REQUIRED') || loadError.includes('AUTH_REQUIRED')) return 'auth';
    if (loadError.includes('ROUTE_DISABLED')) return 'route_disabled';
    if (loadError.includes('ROUTE_NOT_FOUND')) return 'route_missing';
    if (
        loadError.includes('MISSING_QUERY_PARAMS') ||
        loadError.includes('缺少参数：para.') ||
        loadError.includes('missing query params: para.')
    ) {
        return 'missing_params';
    }
    if (loadError.includes('检测到循环依赖')) return 'config';
    if (loadError.includes('datasource not found')) return 'datasource_missing';
    if (DB_AUTH_PATTERN.test(loadError)) return 'db_auth';
    if (DB_CONNECT_PATTERN.test(loadError)) return 'db_connect';
    if (TIMEOUT_PATTERN.test(loadError)) return 'timeout';
    if (loadError.includes('QUERY_EXECUTE_ERROR') || loadError.includes('QUERY_BIND_ERROR')) return 'query';
    return 'unknown';
};

/**
 * 分类 loadError（useSqlSourceRows/useBoardSource 产出的错误文本）。
 * 无错误返回 undefined；识别不出具体原因时归为 unknown（保留原「数据加载失败」语义）。
 */
export const classifyLoadError = (
    loadError?: string | null,
    language?: string,
): LoadErrorClassification | undefined => {
    if (!loadError) {
        return undefined;
    }
    const isZh = !language || language.startsWith('zh');
    const kind = detectKind(loadError);

    if (kind === 'missing_params') {
        const names = extractMissingParamNames(loadError);
        const text = isZh ? MISSING_PARAMS_TEXT.zh : MISSING_PARAMS_TEXT.en;
        const label = names.length > 0 ? `${text.label}${isZh ? '：' : ': '}${names.join(isZh ? '、' : ', ')}` : text.label;
        return { kind, tone: MISSING_PARAMS_TEXT.tone, label, detail: text.detail };
    }

    const entry = KIND_TEXTS[kind];
    const text = isZh ? entry.zh : entry.en;
    let detail = text.detail;
    if (kind === 'denied') {
        const permissionCode = extractMissingPermissionCode(loadError);
        if (permissionCode) {
            detail = isZh ? `${detail}（权限码：${permissionCode}）` : `${detail} (permission: ${permissionCode})`;
        }
    }
    return { kind, tone: entry.tone, label: text.label, detail };
};