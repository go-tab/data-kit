import type { SqlSourceSectionKey } from './tabs/SectionTabs';

const sourceParam = 'source';
const tabParam = 'tab';
const viewParam = 'view';

const sectionKeys = new Set<SqlSourceSectionKey>(['data', 'config', 'event', 'details']);
const viewKeys = new Set<SqlSourceEditorView>(['versions']);

export type SqlSourceEditorView = 'versions';

export interface SqlSourceEditorHashState {
    sourceKey?: string;
    tab?: SqlSourceSectionKey;
    view?: SqlSourceEditorView;
}

const normalizeTab = (value: string | null | undefined): SqlSourceSectionKey | undefined => {
    if (!value) {
        return undefined;
    }
    return sectionKeys.has(value as SqlSourceSectionKey) ? (value as SqlSourceSectionKey) : undefined;
};

const normalizeView = (value: string | null | undefined): SqlSourceEditorView | undefined => {
    if (!value) {
        return undefined;
    }
    return viewKeys.has(value as SqlSourceEditorView) ? (value as SqlSourceEditorView) : undefined;
};

const emitHashChange = () => {
    window.dispatchEvent(new Event('hashchange'));
};

export const readSqlSourceEditorHash = (): SqlSourceEditorHashState => {
    if (typeof window === 'undefined') {
        return {};
    }

    const hash = window.location.hash.replace(/^#/, '');
    if (!hash || !hash.includes('=')) {
        return {};
    }

    const params = new URLSearchParams(hash);
    const sourceKey = params.get(sourceParam)?.trim() || undefined;
    return {
        sourceKey,
        tab: normalizeTab(params.get(tabParam)),
        view: normalizeView(params.get(viewParam)),
    };
};

export const buildSqlSourceEditorHashValue = (
    sourceKey: string,
    tab: SqlSourceSectionKey | undefined = 'data',
    view?: SqlSourceEditorView,
): string => {
    const params = new URLSearchParams();
    params.set(sourceParam, sourceKey);
    params.set(tabParam, tab || 'data');
    if (view) {
        params.set(viewParam, view);
    }
    return `#${params.toString()}`;
};

export const writeSqlSourceEditorHash = (
    sourceKey: string | undefined,
    tab: SqlSourceSectionKey | undefined = 'data',
    view?: SqlSourceEditorView,
) => {
    if (typeof window === 'undefined' || !sourceKey) {
        return;
    }

    const nextUrl = `${window.location.pathname}${window.location.search}${buildSqlSourceEditorHashValue(sourceKey, tab, view)}`;
    window.history.replaceState(window.history.state, '', nextUrl);
    emitHashChange();
};

// 同页面可能有多个 shell 共享同一个 sourceKey(例如 KPI 卡与趋势图使用同一个 apiRoute)。
// 深链广播(hashchange / 挂载时检查)只允许第一个响应者打开编辑器:
// 首个调用者认领当前(或即将写入的)hash 值,后续相同值的认领一律失败。
// hash 值变化(包括关闭编辑器时的清空)后,认领自动重置。
let lastClaimedHashValue: string | null = null;

export const claimSqlSourceEditorHash = (hashValue?: string): boolean => {
    const current =
        hashValue ?? (typeof window === 'undefined' ? '' : window.location.hash);
    if (current === lastClaimedHashValue) {
        return false;
    }
    lastClaimedHashValue = current;
    return true;
};

export const clearSqlSourceEditorHash = (sourceKey: string | undefined) => {
    if (typeof window === 'undefined' || !sourceKey) {
        return;
    }

    const current = readSqlSourceEditorHash();
    if (current.sourceKey !== sourceKey) {
        return;
    }

    const nextUrl = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(window.history.state, '', nextUrl);
    emitHashChange();
};

export const isSqlSourceEditorHashForSource = (sourceKey: string | undefined) =>
    Boolean(sourceKey && readSqlSourceEditorHash().sourceKey === sourceKey);

// 在屏编辑器登记（按 sourceKey 引用计数）：编辑器内部切页签/视图也会广播 hashchange，
// 同页同 source 的其他 shell（如面板外壳 DatasourceFrame 嵌套组件自带编辑器）
// 不能把这种「更新」当成新的深链请求再开一个抽屉——认领机制只对相同 hash 值去重，
// 页签一变 hash 值就变，拦不住。登记后：已有在屏编辑器 → 其他 shell 一律跳过。
const openEditorSourceCounts = new Map<string, number>();

export const markSqlSourceEditorOpen = (sourceKey: string | undefined) => {
    if (!sourceKey) {
        return;
    }
    openEditorSourceCounts.set(sourceKey, (openEditorSourceCounts.get(sourceKey) ?? 0) + 1);
};

export const markSqlSourceEditorClosed = (sourceKey: string | undefined) => {
    if (!sourceKey) {
        return;
    }
    const next = (openEditorSourceCounts.get(sourceKey) ?? 0) - 1;
    if (next > 0) {
        openEditorSourceCounts.set(sourceKey, next);
    } else {
        openEditorSourceCounts.delete(sourceKey);
    }
};

export const isSqlSourceEditorOpen = (sourceKey: string | undefined) =>
    Boolean(sourceKey && (openEditorSourceCounts.get(sourceKey) ?? 0) > 0);
