// 全页刷新队列:页面上所有取数组件(useSqlSourceRows 实例)挂载时登记到这里,
// 触发「全页刷新」时按登记顺序逐个执行——不并发、前一个查询成功之后
// 间隔 PAGE_REFRESH_INTERVAL_MS 再启动下一个。
//
// 作用域(scopeKey):多标签工作区同屏保活多个看板,登记时带上页面路径,
// 刷新只命中本面板的查询,不会刷到隐藏看板。不带 scopeKey 的登记/触发
// 保持旧语义(全局队列),兼容无页面作用域的场景(如独立嵌入壳)。
//
// 失败语义两种:默认任一查询失败即中断(手动全页刷新);tolerateErrors=true
// 时失败继续执行后续查询并汇总失败清单(看板自动刷新轮询,无人值守不能因
// 单个数据源故障停摆整板)。

export interface PageRefreshTarget {
    // 展示用名称:组件数据源名 / 绑定名 / api_route
    label: string;
    // 执行一次强制刷新;成功 resolve,失败 reject
    refresh: () => Promise<void>;
}

export interface PageRefreshQueueResult {
    alreadyRunning: boolean;
    total: number;
    succeeded: number;
    failedLabel?: string;
    failedLabels?: string[];
    error?: unknown;
}

export const PAGE_REFRESH_INTERVAL_MS = 500;

interface PageRefreshEntry {
    id: number;
    getTarget: () => PageRefreshTarget;
    scopeKey?: string;
}

const entries = new Map<number, PageRefreshEntry>();
let nextEntryId = 0;
// 按作用域记录运行中的队列:不同看板可各自串行刷新,同一看板防重入
const runningScopes = new Set<string>();
const GLOBAL_SCOPE_KEY = '*';

export const registerPageRefreshTarget = (getTarget: () => PageRefreshTarget, scopeKey?: string): number => {
    nextEntryId += 1;
    const id = nextEntryId;
    entries.set(id, { getTarget, id, scopeKey: scopeKey || undefined });
    return id;
};

export const unregisterPageRefreshTarget = (id: number | null | undefined) => {
    if (id == null) {
        return;
    }
    entries.delete(id);
};

const selectEntries = (scopeKey?: string) =>
    scopeKey ? [...entries.values()].filter((entry) => entry.scopeKey === scopeKey) : [...entries.values()];

export const getPageRefreshTargetCount = (scopeKey?: string) => selectEntries(scopeKey).length;

export const isPageRefreshRunning = (scopeKey?: string) =>
    scopeKey ? runningScopes.has(scopeKey) : runningScopes.size > 0;

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const runPageRefreshQueue = async (options?: {
    intervalMs?: number;
    onProgress?: (startedIndex: number, total: number, label: string) => void;
    scopeKey?: string;
    tolerateErrors?: boolean;
}): Promise<PageRefreshQueueResult> => {
    const scopeKey = options?.scopeKey;
    const runningKey = scopeKey || GLOBAL_SCOPE_KEY;
    if (runningScopes.has(runningKey)) {
        return { alreadyRunning: true, succeeded: 0, total: 0 };
    }

    // 以触发时刻的快照执行,刷新过程中新挂载的组件不进入本轮队列
    const snapshot = selectEntries(scopeKey);
    const intervalMs = options?.intervalMs ?? PAGE_REFRESH_INTERVAL_MS;
    const tolerateErrors = options?.tolerateErrors === true;
    runningScopes.add(runningKey);
    let succeeded = 0;
    const failedLabels: string[] = [];
    let firstError: unknown;

    try {
        for (const entry of snapshot) {
            const target = entry.getTarget();
            options?.onProgress?.(succeeded + failedLabels.length, snapshot.length, target.label);
            try {
                await target.refresh();
            } catch (error) {
                if (!tolerateErrors) {
                    return {
                        alreadyRunning: false,
                        error,
                        failedLabel: target.label,
                        succeeded,
                        total: snapshot.length,
                    };
                }
                failedLabels.push(target.label);
                if (firstError === undefined) {
                    firstError = error;
                }
            }
            succeeded += 1;
            if (succeeded + failedLabels.length < snapshot.length && intervalMs > 0) {
                await delay(intervalMs);
            }
        }

        return {
            alreadyRunning: false,
            ...(failedLabels.length > 0 ? { error: firstError, failedLabel: failedLabels[0], failedLabels } : {}),
            succeeded: succeeded - failedLabels.length,
            total: snapshot.length,
        };
    } finally {
        runningScopes.delete(runningKey);
    }
};