/**
 * 基础工具函数：包含数值转换和参数提取等。
 */

const SQL_PARAM_PATTERN = /\$\{para\.([a-zA-Z0-9_]+)\}/g;
// 支持点号路径的模板参数（如 ${para.dataTable.selected.row_data}），用于页面级依赖图
const SQL_TEMPLATE_PARAM_PATTERN = /\$\{\s*para\.([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)\s*\}/g;

/**
 * 将任意值转换为可选的数字，如果不是合法数字则返回 undefined
 */
export const toOptionalNumber = (value: unknown): number | undefined => {
    if (value === null || value === undefined || value === '') {
        return undefined;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
};

/**
 * 将任意值转换为数字或 null
 */
export const toNullableNumber = (value: unknown): number | null => {
    const parsed = toOptionalNumber(value);
    return parsed ?? null;
};

/**
 * 从 SQL 字符串中提取出所有使用 ${para.xxx} 语法的参数键名
 */
export const extractSqlParamKeys = (sql: string) => {
    const keys = new Set<string>();
    for (const match of sql.matchAll(SQL_PARAM_PATTERN)) {
        if (match[1]) {
            keys.add(match[1]);
        }
    }
    return [...keys];
};

/**
 * 从 SQL 字符串中提取所有 ${para.xxx} 参数键名（支持点号路径，
 * 如 ${para.dataTable.selected.row_data}）。依赖图用它来识别数据源之间的消费边。
 */
export const extractTemplateParamKeys = (sql: string) => {
    const keys = new Set<string>();
    for (const match of (sql || '').matchAll(SQL_TEMPLATE_PARAM_PATTERN)) {
        if (match[1]) {
            keys.add(match[1]);
        }
    }
    return [...keys].sort();
};
