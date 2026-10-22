export const buildSqlTableData = (result: any[]) =>
    result.map((item, index) => ({
        __sqlRowKey: `row-${index}`,
        ...item,
    }));

export const buildOrderedJsonData = (result: any[], columnOrder: string[]) => {
    if (!Array.isArray(result) || result.length === 0 || columnOrder.length === 0) {
        return result;
    }

    return result.map((item) => {
        if (!item || typeof item !== 'object' || Array.isArray(item)) {
            return item;
        }

        const row = item as Record<string, unknown>;
        const orderedEntries = columnOrder
            .filter((key) => Object.prototype.hasOwnProperty.call(row, key))
            .map((key) => [key, row[key]] as const);
        const trailingEntries = Object.entries(row).filter(([key]) => !columnOrder.includes(key));

        return Object.fromEntries([...orderedEntries, ...trailingEntries]);
    });
};
