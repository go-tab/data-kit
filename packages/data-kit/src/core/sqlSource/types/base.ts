/**
 * 基础类型定义：包含数据源种类、对齐方式和数据格式等通用类型。
 */
import type { SqlSourceMeta } from './meta';

export type SqlSourceKind = 'indicator' | 'chart' | 'table' | 'select';
export type SqlSourceAlign = 'left' | 'center' | 'right';
export type SqlSourceSortOrder = 'asc' | 'desc';

export interface SqlSnippetBinding {
    name: string;
    apiRoute: string;
    description?: string;
    topicId?: number | null;
}

export interface SqlSnippetRecord {
    id?: number | string;
    name?: string;
    datasource_id?: number | string | null;
    topic_id?: number | string | null;
    main_table?: string | null;
    binding_key?: string;
    description?: string;
    api_route?: string;
    sql_text?: string;
    config_text?: string;
    cache_time_ms?: number | string | null;
    revision?: number | string | null;
    params?: Record<string, any> | string | null;
    meta?: SqlSourceMeta | string | null;
}

export interface SqlSourceTopicOption {
    label: string;
    value: number;
}
