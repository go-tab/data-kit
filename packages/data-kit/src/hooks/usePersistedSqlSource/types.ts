import type { SqlSnippetBinding, SqlSourceKind, SqlSourceMeta } from '../../core/sqlSource';

/**
 * 钩子选项
 */
export interface UsePersistedSqlSourceOptions {
    /** 绑定的代码片段信息 */
    binding?: SqlSnippetBinding;
    /** 默认的 SQL 语句 */
    defaultSql?: string;
    /** 默认的元数据 */
    defaultMeta?: SqlSourceMeta;
    /** 是否允许编辑 */
    editingEnabled?: boolean;
    /** 数据源的类型（指标、图表等） */
    kind?: SqlSourceKind;
    /** 附加的参数 */
    params?: Record<string, any>;
    /** 按 SQL snippet ID 精确加载（用于独立的接口详情页）。 */
    snippetId?: number | string;
}
