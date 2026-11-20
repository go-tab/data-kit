import type { SqlSourceColumnConfig, SqlSourceConfigData } from '../../../core/sqlSource';

export const DOC_LINKS = {
    echartsAxis: 'https://echarts.apache.org/handbook/zh/concepts/axis/',
    echartsLegend: 'https://echarts.apache.org/handbook/zh/concepts/legend/',
    echartsOption: 'https://echarts.apache.org/zh/option.html',
    select: 'https://ant.design/components/select-cn/',
    table: 'https://ant.design/components/table-cn/',
} as const;

export const hasOwnValue = (value: unknown) => value !== undefined && value !== null;

export const buildCommentBlock = (lines: string[]) => lines.map((line) => `  // ${line}`).join('\n');

export const formatJsonValue = (value: unknown, indent = 2) => {
    const text = JSON.stringify(value, null, 2);
    return text.replace(/\n/g, `\n${' '.repeat(indent)}`);
};

export const hasMeaningfulConfig = (config?: SqlSourceConfigData) =>
    Boolean(config) &&
    Object.entries(config).some(([, value]) => {
        if (!hasOwnValue(value)) {
            return false;
        }
        if (Array.isArray(value)) {
            return value.length > 0;
        }
        if (typeof value === 'object') {
            return Object.keys(value as Record<string, unknown>).length > 0;
        }
        return true;
    });

const cloneColumnForConfigText = (column: Record<string, any>) => ({
    key: column.key,
    dataIndex: column.dataIndex,
    title: column.title,
    width: column.width,
    minWidth: column.minWidth,
    maxWidth: column.maxWidth,
    align: column.align,
    visible: column.visible ?? true,
    exportField: column.exportField ?? false,
    formatter: column.formatter,
    fieldFormat: column.fieldFormat,
    prefix: column.prefix,
    suffix: column.suffix,
    emptyText: column.emptyText,
    cellType: column.cellType,
    subField: column.subField,
    sparklineSpec: column.sparklineSpec,
    selectedStyle: column.selectedStyle,
    style: column.style,
    headerStyle: column.headerStyle,
    cellStyleRules: column.cellStyleRules,
    mergeCell: column.mergeCell,
    hideColumnsSubHeader: column.hideColumnsSubHeader,
    columns: Array.isArray(column.columns) ? column.columns.map(cloneColumnForConfigText) : undefined,
    children: Array.isArray(column.children) ? column.children.map(cloneColumnForConfigText) : undefined,
});

/** 把任意标识片段清洗成合法的变量名段（非法字符 → `_`，去首尾 `_`）。 */
export const sanitizeVariableSegment = (segment: string): string =>
    String(segment || '')
        .replace(/[^A-Za-z0-9_$]+/g, '_')
        .replace(/^_+|_+$/g, '');

/**
 * 从数据源标识（apiRoute 优先，name 兜底）推导导出变量的数据集前缀。
 *
 * 背景：默认模板曾用裸名 `selected_row_id`，同一页面多个表格数据源会生成同名导出变量，
 * 运行时"先到先得"，后注册方整组导出被拒绝。带数据集前缀后天然不冲突，
 * 且用户在页面变量池里一眼能看出变量来自哪个数据集。
 *
 * 规则：
 * - 取路由最后一段：`boards/quality-v2/qm2/top-supplier-table` → `top_supplier_table`
 * - 倒数第二段是 section* 时一并纳入（不同 section 下的同名 table 不撞车）：
 *   `boards/quality-v2/qm3/section01/linked-table` → `section01_linked_table`
 * - 无法推导时返回 undefined，调用方回退旧默认名，保持兼容。
 */
export const deriveExportVariablePrefix = (sourceKey?: string): string | undefined => {
    const segments = String(sourceKey || '')
        .split('/')
        .map((segment) => segment.trim())
        .filter(Boolean);
    if (segments.length === 0) {
        return undefined;
    }
    const last = segments[segments.length - 1];
    const parent = segments.length >= 2 ? segments[segments.length - 2] : '';
    const picked = /^section/i.test(parent) ? [parent, last] : [last];
    const prefix = picked
        .map(sanitizeVariableSegment)
        .filter(Boolean)
        .join('_');
    if (!prefix) {
        return undefined;
    }
    return /^\d/.test(prefix) ? `_${prefix}` : prefix;
};

export const buildFallbackColumns = (tableColumns?: SqlSourceColumnConfig[]) => {
    if (Array.isArray(tableColumns) && tableColumns.length > 0) {
        return tableColumns.map((column) => cloneColumnForConfigText(column as Record<string, any>));
    }

    return [
        {
            key: 'id',
            dataIndex: 'id',
            title: 'ID',
            width: 120,
            align: 'left',
            visible: true,
            exportField: false,
        },
        {
            key: 'name',
            dataIndex: 'name',
            title: '名称',
            width: 180,
            align: 'left',
            visible: true,
            exportField: false,
        },
    ];
};
