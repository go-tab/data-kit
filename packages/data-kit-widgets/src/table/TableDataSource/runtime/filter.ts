import React from 'react';
import { buildColumnFilterDropdown } from '../ColumnFilterDropdown';
import { ExtendedSqlSourceColumnConfig, getConfigDataIndex } from './types';
import { buildColumnDisplayValue } from './displayValue';
import { normalizeComparableValue } from './sorter';

export const buildFilterText = (config: ExtendedSqlSourceColumnConfig, value: unknown) => {
    const displayValue = buildColumnDisplayValue(config, value);
    return String(displayValue || config.emptyText || '');
};

export const resolveColumnFilters = (config: ExtendedSqlSourceColumnConfig, rows: Array<Record<string, unknown>>) => {
    if (Array.isArray(config.filters)) {
        return config.filters.map((option) => ({
            ...option,
            text: String(option.text),
            value: String(option.value),
            children: Array.isArray(option.children)
                ? option.children.map((child) => ({ ...child, text: String(child.text), value: String(child.value) }))
                : undefined,
        }));
    }

    const filterConfig = config.filter;
    if (!filterConfig) {
        return undefined;
    }
    if (typeof filterConfig === 'object' && filterConfig.enabled === false) {
        return undefined;
    }
    if (typeof filterConfig === 'object' && filterConfig.mode === 'manual' && Array.isArray(filterConfig.options)) {
        return filterConfig.options.map((option) => ({ text: String(option.text), value: String(option.value) }));
    }

    const dataIndex = getConfigDataIndex(config);
    const values = new Map<string, string>();
    for (const row of rows) {
        const rawValue = row?.[dataIndex];
        const value = normalizeComparableValue(rawValue);
        if (!value || values.has(value)) {
            continue;
        }
        values.set(value, buildFilterText(config, rawValue));
    }

    return Array.from(values.entries())
        .sort((left, right) => left[1].localeCompare(right[1], 'zh-CN', { numeric: true }))
        .map(([value, text]) => ({ text, value }));
};

export const resolveFilterSearch = (config: ExtendedSqlSourceColumnConfig) =>
    typeof config.filterSearch === 'boolean'
        ? config.filterSearch
        : typeof config.filter === 'object'
          ? config.filter.search !== false
          : undefined;

export const resolveFilterMultiple = (config: ExtendedSqlSourceColumnConfig) =>
    typeof config.filterMultiple === 'boolean'
        ? config.filterMultiple
        : typeof config.filter === 'object'
          ? config.filter.multiple !== false
          : undefined;

export const buildFilterPredicate = (config: ExtendedSqlSourceColumnConfig) => {
    if (!config.filter && !Array.isArray(config.filters)) {
        return undefined;
    }
    const dataIndex = getConfigDataIndex(config);
    return (value: boolean | React.Key, record: Record<string, unknown>) =>
        normalizeComparableValue(record?.[dataIndex]) === normalizeComparableValue(value);
};

export const buildTableFilterDropdown = (
    config: ExtendedSqlSourceColumnConfig,
    filters?: ReturnType<typeof resolveColumnFilters>,
) => {
    if (!filters?.length) {
        return undefined;
    }
    const filterConfig = typeof config.filter === 'object' ? (config.filter as Record<string, unknown>) : undefined;
    if ((config as unknown as Record<string, unknown>).filterDropdown === false || filterConfig?.dropdown === false) {
        return undefined;
    }
    return buildColumnFilterDropdown(filters, resolveFilterMultiple(config) !== false);
};
