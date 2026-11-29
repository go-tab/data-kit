import { runSqlSourceEvent, DataSourceAdapters, SqlSourceConfigData, SqlSourceEventConfig, SqlSourceTableRowStyleRule } from '@go-table/data-kit';
import React from 'react';

export const normalizeRuleValue = (value: unknown) => String(value ?? '').trim();

export const matchRowStyleRule = (rule: SqlSourceTableRowStyleRule, record: Record<string, unknown>) => {
    const currentValue = normalizeRuleValue(record?.[rule.field]);
    const targetValue = normalizeRuleValue(rule.value);

    switch (rule.operator) {
        case 'eq':
            return currentValue === targetValue;
        case 'neq':
            return currentValue !== targetValue;
        case 'includes':
            return currentValue.includes(targetValue);
        case 'startsWith':
            return currentValue.startsWith(targetValue);
        case 'endsWith':
            return currentValue.endsWith(targetValue);
        default:
            return false;
    }
};

export const resolveAntdTableRowStyle = (
    record: Record<string, unknown>,
    tableConfig?: SqlSourceConfigData,
): React.CSSProperties | undefined => {
    const rowStyleRules = Array.isArray(tableConfig?.rowStyleRulesOverride)
        ? tableConfig.rowStyleRulesOverride
        : tableConfig?.rowStyleRules;
    if (!Array.isArray(rowStyleRules) || rowStyleRules.length === 0) {
        return undefined;
    }

    for (const rule of rowStyleRules) {
        if (!rule?.field || !rule?.operator || !matchRowStyleRule(rule, record)) {
            continue;
        }

        const style = rule.style || {};
        return {
            ...(style.bgColor ? { background: style.bgColor } : {}),
            ...(style.color ? { color: style.color } : {}),
            ...(style.fontSize ? { fontSize: style.fontSize } : {}),
            ...(style.fontWeight ? { fontWeight: style.fontWeight } : {}),
        };
    }

    return undefined;
};

export const triggerTableRowEvent = (
    event: SqlSourceEventConfig | undefined,
    record: Record<string, unknown>,
    params: Record<string, any>,
    adapters: DataSourceAdapters,
) => runSqlSourceEvent(event, { kind: 'table', phase: 'click', payload: record, params }, adapters);
