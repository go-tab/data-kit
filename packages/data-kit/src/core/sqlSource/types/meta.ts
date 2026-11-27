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
    /** 公开投影剥离 SQL 正文后，服务端下发的模板参数键集（运行态缺参/依赖检测兜底）。 */
    templateParamKeys?: string[];
    meta: SqlSourceMeta;
    configText?: string;
    cacheTimeMs?: number;
    /** 持久化在 sql_snippets.params 中的管理端模拟参数，不包含页面运行时上下文。 */
    params?: Record<string, any>;
    /** 打开编辑器时的乐观锁版本号。 */
    revision?: number;
    hasPersistedConfig?: boolean;
    /**
     * true = 库里没有对应的 SQL 片段，当前 sql 用的是代码里的默认 SQL。
     *
     * 这不是错误态：组件照样会把默认 SQL 的结果渲染出来。
     * 但那份数据是写在代码里的示例值（过去因此坑过人 —— 例如工厂列表显示成
     * 「天玛智控生产工厂」这类过时名称），所以 UI 必须显式标注「未配置」，
     * 不能让人把它当成业务真实数据读结论。
     */
    usingDefaultSql?: boolean;
}

/** 保存时附加的动作选项；createVersion 表示保存成功后立即生成版本快照。 */
export interface SqlSourceSaveOptions {
    createVersion?: {
        note?: string;
        /** 默认同时创建 sql 与 meta 两个 scope 的快照。 */
        scopes?: Array<'sql' | 'meta'>;
    };
}
