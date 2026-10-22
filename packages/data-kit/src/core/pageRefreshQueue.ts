// 全页刷新队列:页面上所有取数组件(useSqlSourceRows 实例)挂载时登记到这里,
// 触发「全页刷新」时按登记顺序逐个执行——不并发、前一个查询成功之后
// 间隔 PAGE_REFRESH_INTERVAL_MS 再启动下一个;任一查询失败则中断队列。

export interface PageRefreshTarget {
    // 展示用名称:组件数据源名 / 绑定名 / api_route
    label: string;
    // 执行一次强制刷新;成功 resolve,失败 reject(中断队列)
    refresh: () => Promise<void>;
}

export interface PageRefreshQueueResult {
    alreadyRunning: boolean;
    total: number;
    succeeded: number;
    failedLabel?: string;
    error?: unknown;
}

export const PAGE_REFRESH_INTERVAL_MS = 500;

interface PageRefreshEntry {
    id: number;
    getTarget: () => PageRefreshTarget;
}

const entries = new Map<number, PageRefreshEntry>();
let nextEntryId = 0;
let running = false;

export const registerPageRefreshTarget = (getTarget: () => PageRefreshTarget): number => {
    nextEntryId += 1;
    const id = nextEntryId;
    entries.set(id, { getTarget, id });
    return id;
};

export const unregisterPageRefreshTarget = (id: number | null | undefined) => {
    if (id == null) {
        return;
    }
    entries.delete(id);
};

export const getPageRefreshTargetCount = () => entries.size;

export const isPageRefreshRunning = () => running;

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const runPageRefreshQueue = async (options?: {
    intervalMs?: number;
    onProgress?: (startedIndex: number, total: number, label: string) => void;
}): Promise<PageRefreshQueueResult> => {
    if (running) {
        return { alreadyRunning: true, succeeded: 0, total: 0 };
    }

    // 以触发时刻的快照执行,刷新过程中新挂载的组件不进入本轮队列
    const snapshot = [...entries.values()];
    const intervalMs = options?.intervalMs ?? PAGE_REFRESH_INTERVAL_MS;
    running = true;
    let succeeded = 0;

    try {
        for (const entry of snapshot) {
            const target = entry.getTarget();
            options?.onProgress?.(succeeded, snapshot.length, target.label);
            try {
                await target.refresh();
            } catch (error) {
                return {
                    alreadyRunning: false,
                    error,
                    failedLabel: target.label,
                    succeeded,
                    total: snapshot.length,
                };
            }
            succeeded += 1;
            if (succeeded < snapshot.length && intervalMs > 0) {
                await delay(intervalMs);
            }
        }

        return { alreadyRunning: false, succeeded, total: snapshot.length };
    } finally {
        running = false;
    }
};
