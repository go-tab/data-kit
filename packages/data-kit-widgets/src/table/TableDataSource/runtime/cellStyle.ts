import { SqlSourceColumnConfig, SqlSourceColumnCellStyleRule } from '@go-table/data-kit';
import type { ColumnsType } from 'antd/es/table';
import React from 'react';
import { ExtendedSqlSourceColumnConfig, getConfigDataIndex } from './types';
import { resolveNumericValue } from './displayValue';
import { normalizeComparableValue } from './sorter';

export const buildCssStyle = (
    style?: SqlSourceColumnConfig['style'] | SqlSourceColumnCellStyleRule['style'],
): React.CSSProperties | undefined => {
    if (!style) {
        return undefined;
    }
    const resolvedStyle: React.CSSProperties = {
        ...(style.bgColor ? { background: style.bgColor } : {}),
        ...(style.color ? { color: style.color } : {}),
        ...(style.fontSize ? { fontSize: style.fontSize } : {}),
        ...(style.fontWeight ? { fontWeight: style.fontWeight } : {}),
    };
    return Object.keys(resolvedStyle).length ? resolvedStyle : undefined;
};

export const compareCellRuleValue = (left: unknown, right: unknown) => {
    const leftNumber = resolveNumericValue(left);
    const rightNumber = resolveNumericValue(right);
    if (leftNumber !== undefined && rightNumber !== undefined) {
        return leftNumber - rightNumber;
    }
    return normalizeComparableValue(left).localeCompare(normalizeComparableValue(right), 'zh-CN', { numeric: true });
};

export const isEqualCellRuleValue = (left: unknown, right: unknown) => {
    const leftNumber = resolveNumericValue(left);
    const rightNumber = resolveNumericValue(right);
    if (leftNumber !== undefined && rightNumber !== undefined) {
        return leftNumber === rightNumber;
    }
    return normalizeComparableValue(left) === normalizeComparableValue(right);
};

export const matchCellStyleRule = (rule: SqlSourceColumnCellStyleRule, value: unknown) => {
    switch (rule.operator) {
        case 'eq':
            return isEqualCellRuleValue(value, rule.value);
        case 'neq':
            return !isEqualCellRuleValue(value, rule.value);
        case 'gt':
            return compareCellRuleValue(value, rule.value) > 0;
        case 'lt':
            return compareCellRuleValue(value, rule.value) < 0;
        case 'gte':
            return compareCellRuleValue(value, rule.value) >= 0;
        case 'lte':
            return compareCellRuleValue(value, rule.value) <= 0;
        default:
            return false;
    }
};

export const resolveColumnCellStyle = (
    config: ExtendedSqlSourceColumnConfig,
    value: unknown,
): React.CSSProperties | undefined => {
    const baseStyle = buildCssStyle(config.style);
    const matchedRule = Array.isArray(config.cellStyleRules)
        ? config.cellStyleRules.find((rule) => rule?.operator && matchCellStyleRule(rule, value))
        : undefined;
    const ruleStyle = buildCssStyle(matchedRule?.style);

    if (!baseStyle && !ruleStyle) {
        return undefined;
    }
    return {
        ...baseStyle,
        ...ruleStyle,
    };
};

export const buildColumnOnCell = (config: ExtendedSqlSourceColumnConfig, baseColumn?: ColumnsType<any>[number]) => {
    const baseOnCell = baseColumn && 'onCell' in baseColumn ? (baseColumn as any).onCell : undefined;
    const hasCellStyle =
        Boolean(config.style) || (Array.isArray(config.cellStyleRules) && config.cellStyleRules.length > 0);

    if (!baseOnCell && !hasCellStyle) {
        return undefined;
    }

    const dataIndex = getConfigDataIndex(config);
    return (record: Record<string, unknown>, rowIndex?: number) => {
        const baseProps = baseOnCell ? baseOnCell(record, rowIndex) || {} : {};
        const style = resolveColumnCellStyle(config, record?.[dataIndex]);
        if (!style) {
            return baseProps;
        }
        return {
            ...baseProps,
            style: {
                ...baseProps.style,
                ...style,
            },
        };
    };
};
