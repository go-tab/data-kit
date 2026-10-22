/**
 * 结构与元数据类型定义：包含数据源的元数据结构和草稿结构。
 */

import type { SqlSourceConfigData } from './config';
import type { SqlSourceEventConfig } from './events';

export interface SqlSourceMeta {
    config?: SqlSourceConfigData;
    event?: SqlSourceEventConfig;
}

export interface SqlSourceDraft {
    id?: number;
    name: string;
    datasourceId?: number;
    topicId?: number | null;
    mainTable: string;
    apiRoute: string;
    description: string;
    sql: string;
    meta: SqlSourceMeta;
    configText?: string;
    cacheTimeMs?: number;
    /** 持久化在 sql_snippets.params 中的管理端模拟参数，不包含页面运行时上下文。 */
    params?: Record<string, any>;
    /** 打开编辑器时的乐观锁版本号。 */
    revision?: number;
    hasPersistedConfig?: boolean;
}

/** 保存时附加的动作选项；createVersion 表示保存成功后立即生成版本快照。 */
export interface SqlSourceSaveOptions {
    createVersion?: {
        note?: string;
        /** 默认同时创建 sql 与 meta 两个 scope 的快照。 */
        scopes?: Array<'sql' | 'meta'>;
    };
}
