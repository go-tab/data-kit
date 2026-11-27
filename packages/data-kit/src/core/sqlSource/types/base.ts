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
    /** 公开投影不下发 SQL 正文时，服务端预提取的模板参数键集（缺参/依赖检测用）。 */
    template_param_keys?: string[];
    /** 私有编辑态为原始配置文本；发布态公开投影仅返回净化后的 config JSON。 */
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
