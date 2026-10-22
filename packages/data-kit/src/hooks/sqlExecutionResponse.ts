interface QueryResultPayload {
    columns?: string[];
    rows?: any[];
}

export const normalizeQueryResponse = (response: unknown): { columnOrder: string[]; rows: any[] } => {
    if (Array.isArray(response)) {
        return {
            columnOrder: response.length > 0 ? Object.keys(response[0] ?? {}) : [],
            rows: response,
        };
    }

    if (response && typeof response === 'object') {
        const payload = response as QueryResultPayload;
        if (Array.isArray(payload.rows)) {
            return {
                columnOrder: Array.isArray(payload.columns) ? payload.columns : payload.rows.length > 0 ? Object.keys(payload.rows[0] ?? {}) : [],
                rows: payload.rows,
            };
        }
    }

    return { columnOrder: [], rows: [] };
};
