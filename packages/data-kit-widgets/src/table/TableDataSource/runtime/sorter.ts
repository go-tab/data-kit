import { SqlSourceColumnConfig } from '@go-table/data-kit';
import { getConfigDataIndex } from './types';
import { resolveNumericValue } from './displayValue';

export const normalizeComparableValue = (value: unknown) => {
    if (value === null || value === undefined) {
        return '';
    }
    return String(value).trim();
};

export const compareNumberLike = (left: unknown, right: unknown) => {
    const leftNumber = resolveNumericValue(left);
    const rightNumber = resolveNumericValue(right);
    if (leftNumber !== undefined && rightNumber !== undefined) {
        return leftNumber - rightNumber;
    }
    return normalizeComparableValue(left).localeCompare(normalizeComparableValue(right), 'zh-CN', { numeric: true });
};

export const compareStringLike = (left: unknown, right: unknown) =>
    normalizeComparableValue(left).localeCompare(normalizeComparableValue(right), 'zh-CN', { numeric: true });

export const resolveColumnSorter = (config: SqlSourceColumnConfig) => {
    if (!config.sorter) {
        return undefined;
    }
    if (config.sorter === true) {
        return true;
    }
    const dataIndex = getConfigDataIndex(config);
    const compareMode = typeof config.sorter === 'object' ? config.sorter.compare : config.sorter;
    if (!compareMode) {
        return typeof config.sorter === 'object' && typeof config.sorter.multiple === 'number'
            ? { multiple: config.sorter.multiple }
            : undefined;
    }
    const compare = compareMode === 'string' ? compareStringLike : compareNumberLike;
    const sorter = (left: Record<string, unknown>, right: Record<string, unknown>) =>
        compare(left?.[dataIndex], right?.[dataIndex]);
    if (typeof config.sorter === 'object' && typeof config.sorter.multiple === 'number') {
        return {
            compare: sorter,
            multiple: config.sorter.multiple,
        };
    }
    return sorter;
};
