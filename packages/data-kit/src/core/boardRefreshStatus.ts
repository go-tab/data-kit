// 看板自动刷新状态（按页面作用域隔离的外部 store，useSyncExternalStore 消费）：
// 定时器运行时（宿主 BoardAutoRefreshRuntime）写入配置/倒计时/轮次结果，
// 取数 hook（useSqlSourceRows）上报每个数据源的新鲜度，
// 顶栏状态 chip、编辑器新鲜度块、发布面时间戳只读消费。
//
// 不用 zustand：data-kit 不引入额外状态库依赖；快照按作用域整体替换，
// selector 返回 store 内稳定引用，避免 Object.is 比较触发重渲染循环。
import { useSyncExternalStore } from 'react';

/** 看板自动刷新配置（持久化在 board_pages.config.autoRefresh，配置通道约定） */
export interface BoardAutoRefreshConfig {
    enabled: boolean;
    /** 轮询间隔（秒）；最小 10s 护栏，防止打爆后端 */
    intervalSeconds: number;
    /** 发布面（pure/大屏）是否显示「数据更新于」时间戳 */
    showUpdatedAt?: boolean;
}

export const BOARD_AUTO_REFRESH_MIN_SECONDS = 10;
export const BOARD_AUTO_REFRESH_MAX_SECONDS = 3600;

export const normalizeBoardAutoRefreshConfig = (raw: unknown): BoardAutoRefreshConfig | null => {
    if (!raw || typeof raw !== 'object') {
        return null;
    }
    const record = raw as Record<string, unknown>;
    const interval = Number(record.intervalSeconds);
    return {
        enabled: record.enabled === true,
        intervalSeconds: Number.isFinite(interval)
            ? Math.min(BOARD_AUTO_REFRESH_MAX_SECONDS, Math.max(BOARD_AUTO_REFRESH_MIN_SECONDS, Math.round(interval)))
            : 60,
        showUpdatedAt: record.showUpdatedAt === true,
    };
};

/** 单个数据源的新鲜度（取数 hook 上报；同一 apiRoute 多实例合并为最新一条） */
export interface BoardSourceRefreshStatus {
    label: string;
    /** 最近一次取数成功时间（前端 TanStack dataUpdatedAt；非数据生成时间） */
    lastSuccessAt?: number;
    lastErrorAt?: number;
    lastErrorMessage?: string;
    consecutiveFailures: number;
    fetching: boolean;
    /** 服务端缓存 TTL（ms），来自片段 cache_time_ms */
    cacheTimeMs?: number;
    /** 是否走发布态路由绑定通道 */
    routeBound?: boolean;
}

export interface BoardRefreshRoundResult {
    succeeded: number;
    total: number;
    failed: number;
}

export interface BoardRefreshScopeState {
    config: BoardAutoRefreshConfig | null;
    configLoaded: boolean;
    /** 下次轮询触发时间戳；暂停/未启用时为 undefined */
    nextRefreshAt?: number;
    /** 工作区面板隐藏或浏览器后台导致的暂停（发布面恒 false） */
    paused: boolean;
    running: boolean;
    progress?: { index: number; total: number; label: string };
    lastRoundAt?: number;
    lastRound?: BoardRefreshRoundResult;
    /** 连续失败轮次：用于指数退避与滞后标记 */
    consecutiveFailedRounds: number;
    sources: Record<string, BoardSourceRefreshStatus>;
}

const EMPTY_SCOPE_STATE: BoardRefreshScopeState = {
    config: null,
    configLoaded: false,
    paused: false,
    running: false,
    consecutiveFailedRounds: 0,
    sources: {},
};

type Listener = () => void;
const listeners = new Set<Listener>();
let scopeStates: Record<string, BoardRefreshScopeState> = {};

const emit = () => listeners.forEach((listener) => listener());

const ensureScope = (scope: string): BoardRefreshScopeState => scopeStates[scope] || EMPTY_SCOPE_STATE;

export const patchBoardRefreshScope = (scope: string, patch: Partial<BoardRefreshScopeState>) => {
    if (!scope) {
        return;
    }
    scopeStates = { ...scopeStates, [scope]: { ...ensureScope(scope), ...patch } };
    emit();
};

export const getBoardRefreshScopeState = (scope: string): BoardRefreshScopeState | undefined => scopeStates[scope];

/** 数据源新鲜度上报：成功/失败翻转由 store 判定，hook 只交当前快照 */
export const reportBoardSourceStatus = (
    scope: string,
    sourceId: string,
    snapshot: {
        label: string;
        dataUpdatedAt?: number;
        errorMessage?: string;
        fetching: boolean;
        cacheTimeMs?: number;
        routeBound?: boolean;
    },
) => {
    if (!scope || !sourceId) {
        return;
    }
    const scopeState = ensureScope(scope);
    const previous = scopeState.sources[sourceId];
    const next: BoardSourceRefreshStatus = {
        label: snapshot.label,
        lastSuccessAt: snapshot.dataUpdatedAt || previous?.lastSuccessAt,
        lastErrorAt: previous?.lastErrorAt,
        lastErrorMessage: previous?.lastErrorMessage,
        consecutiveFailures: previous?.consecutiveFailures ?? 0,
        fetching: snapshot.fetching,
        cacheTimeMs: snapshot.cacheTimeMs,
        routeBound: snapshot.routeBound,
    };
    if (snapshot.dataUpdatedAt && snapshot.dataUpdatedAt !== previous?.lastSuccessAt) {
        next.lastSuccessAt = snapshot.dataUpdatedAt;
        next.consecutiveFailures = 0;
        next.lastErrorMessage = undefined;
    }
    if (snapshot.errorMessage && snapshot.errorMessage !== previous?.lastErrorMessage) {
        next.lastErrorAt = Date.now();
        next.lastErrorMessage = snapshot.errorMessage;
        next.consecutiveFailures = (previous?.consecutiveFailures ?? 0) + 1;
    }
    scopeStates = {
        ...scopeStates,
        [scope]: { ...scopeState, sources: { ...scopeState.sources, [sourceId]: next } },
    };
    emit();
};

export const removeBoardSourceStatus = (scope: string, sourceId: string) => {
    const scopeState = scopeStates[scope];
    if (!scopeState || !scopeState.sources[sourceId]) {
        return;
    }
    const sources = { ...scopeState.sources };
    delete sources[sourceId];
    scopeStates = { ...scopeStates, [scope]: { ...scopeState, sources } };
    emit();
};

const subscribe = (listener: Listener) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};

/** 订阅整个作用域状态（chip / 运行时用）；scope 为空返回 undefined */
export const useBoardRefreshScopeState = (scope?: string): BoardRefreshScopeState | undefined =>
    useSyncExternalStore(subscribe, () => (scope ? scopeStates[scope] : undefined));

/** 订阅单个数据源新鲜度（编辑器新鲜度块用） */
export const useBoardSourceRefreshStatus = (
    scope: string | undefined,
    sourceId: string | undefined,
): BoardSourceRefreshStatus | undefined =>
    useSyncExternalStore(subscribe, () => (scope && sourceId ? scopeStates[scope]?.sources[sourceId] : undefined));

/** 看板内最近一次取数成功时间（发布面时间戳用） */
export const getBoardLastSuccessAt = (scope: string): number | undefined => {
    const sources = scopeStates[scope]?.sources;
    if (!sources) {
        return undefined;
    }
    let latest: number | undefined;
    Object.values(sources).forEach((status) => {
        if (status.lastSuccessAt && (!latest || status.lastSuccessAt > latest)) {
            latest = status.lastSuccessAt;
        }
    });
    return latest;
};

// ===== 手动触发控制：定时器运行时按作用域注册控制器，chip「立即刷新」调用 =====
interface BoardRefreshController {
    refreshNow: () => void;
}
const controllers = new Map<string, BoardRefreshController>();

export const registerBoardRefreshController = (scope: string, controller: BoardRefreshController) => {
    controllers.set(scope, controller);
    return () => {
        if (controllers.get(scope) === controller) {
            controllers.delete(scope);
        }
    };
};

/** 立即刷新一轮并重置倒计时；定时器未运行（未启用/已睡眠）时返回 false */
export const requestBoardRefresh = (scope: string): boolean => {
    const controller = controllers.get(scope);
    if (!controller) {
        return false;
    }
    controller.refreshNow();
    return true;
};