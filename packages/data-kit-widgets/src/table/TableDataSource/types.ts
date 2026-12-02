import type { ColumnsType } from 'antd/es/table';
import type { TableProps } from 'antd/es/table';
import type { SqlSnippetBinding, SqlSourceMeta } from '@go-tab/data-kit';

export interface TableDataSourceProps<Row extends Record<string, unknown>> {
    binding: SqlSnippetBinding;
    columns: ColumnsType<Row>;
    defaultMeta?: SqlSourceMeta;
    defaultSql?: string;
    /**
     * 外部行集模式：行集由板内取数/加工（过滤、分组、视图模型映射）后传入，
     * 组件不再执行查询，只消费片段配置（在线列覆盖/编辑壳/导出）。
     * 不传 = 内部取数模式（历史行为不变）。配置列 key 作用于传入行集的键。
     */
    rows?: Row[];
    /** 外部行集模式的加载态（板内取数 hook 的 loading）；内部取数模式忽略。 */
    loading?: boolean;
    /** 外部行集模式：编辑保存成功/点刷新后回调，由板级重取数；内部取数模式忽略。 */
    onRefresh?: () => void;
    /** rows 变化时透传给板级（KPI 聚合 / 联动参数用），对齐 VTable 壳既有能力 */
    onRowsChange?: (rows: Row[]) => void;
    /** 行点击回调（选中同步/参数导出之后触发），对齐 VTable 壳 onRecordClick 语义 */
    onRowClick?: (record: Row, rowIndex?: number) => void;
    pagination?: TableProps<Row>['pagination'];
    params: Record<string, any>;
    scroll: { x?: number | string; y?: number | string };
    /** 板级外部选中态：命中行输出 qm-row-selected 类（mergeCell 合并组整组扩展），着色由板内 CSS 负责 */
    selectedRowMatch?: (record: Row) => boolean;
}
