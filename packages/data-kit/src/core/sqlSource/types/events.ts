/**
 * 交互事件相关的类型定义：包含事件配置、执行上下文以及面板API接口。
 */

import type { SqlSourceKind } from './base';

export interface SqlSourceEventConfig {
    script?: string;
    enabled?: boolean;
    action?: 'none' | 'message';
    message?: string;
}

export interface SqlSourceEventContext {
    kind: SqlSourceKind;
    phase: 'click' | 'dataLoaded' | 'loadError';
    payload?: Record<string, unknown>;
    params?: Record<string, any>;
    error?: unknown;
}

export interface SqlSourceEventBoardApi {
    getParam: (key: string) => unknown;
    getParams: () => Record<string, unknown>;
    removeParams: (keys: string[] | string) => void;
    setParam: (key: string, value: unknown) => void;
    setParams: (params: Record<string, unknown>) => void;
}
