export interface SqlExecutionErrorInfo {
    details: string;
    message: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const pickString = (record: Record<string, unknown>, keys: string[]) => {
    for (const key of keys) {
        const value = record[key];
        if (typeof value === 'string' && value.trim()) {
            return value;
        }
    }
    return '';
};

const stringify = (value: unknown) => {
    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return String(value);
    }
};

export const parseSqlExecutionError = (error: unknown, fallback: string): SqlExecutionErrorInfo => {
    if (!error) {
        return { message: fallback, details: fallback };
    }

    if (typeof error === 'string') {
        return { message: error, details: error };
    }

    if (error instanceof Error) {
        const message = error.message || fallback;
        return {
            message,
            details: error.stack && error.stack !== message ? `${message}\n\n${error.stack}` : message,
        };
    }

    if (!isRecord(error)) {
        return { message: fallback, details: String(error) };
    }

    const message = pickString(error, ['error', 'message']) || fallback;
    const lines = [`错误: ${message}`];
    const stage = pickString(error, ['stage']);
    const renderedSql = pickString(error, ['sql']);
    const templateSql = pickString(error, ['template_sql']);
    const datasourceId = error.datasource_id;
    const params = error.params ?? error.para;

    if (stage) {
        lines.push(`阶段: ${stage}`);
    }
    if (typeof datasourceId === 'number' || typeof datasourceId === 'string') {
        lines.push(`数据源 ID: ${datasourceId}`);
    }
    if (renderedSql) {
        lines.push(`执行 SQL:\n${renderedSql}`);
    }
    if (templateSql && templateSql !== renderedSql) {
        lines.push(`原始 SQL:\n${templateSql}`);
    }
    if (params && isRecord(params) && Object.keys(params).length > 0) {
        lines.push(`参数:\n${stringify(params)}`);
    }

    const extraEntries = Object.entries(error).filter(
        ([key]) => !['error', 'message', 'stage', 'sql', 'template_sql', 'params', 'para', 'datasource_id'].includes(key),
    );
    if (extraEntries.length > 0) {
        lines.push(`详细信息:\n${stringify(Object.fromEntries(extraEntries))}`);
    }

    return {
        message,
        details: lines.join('\n\n'),
    };
};
