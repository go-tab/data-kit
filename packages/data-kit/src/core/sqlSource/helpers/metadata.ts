/**
 * 元数据与配置合并的辅助函数：处理 SqlSourceMeta 和 SqlSourceConfigData 的解析与深度合并。
 */

import { normalizeSqlSourceConfig, normalizeSqlSourceMeta } from '../../sqlSourceConfigHydration';
import { SqlSourceColumnConfig, SqlSourceConfigData, SqlSourceKind, SqlSourceMeta } from '../types';

const cloneTableColumnMeta = (column: Record<string, any>): Record<string, any> => ({
    ...column,
    fieldFormat:
        column.fieldFormat && typeof column.fieldFormat === 'object' ? { ...column.fieldFormat } : column.fieldFormat,
    sparklineSpec: column.sparklineSpec ? { ...column.sparklineSpec } : undefined,
    selectedStyle: column.selectedStyle ? { ...column.selectedStyle } : undefined,
    style: column.style ? { ...column.style } : undefined,
    headerStyle: column.headerStyle ? { ...column.headerStyle } : undefined,
    filter:
        column.filter && typeof column.filter === 'object'
            ? {
                  ...column.filter,
                  options: Array.isArray(column.filter.options)
                      ? column.filter.options.map((option: Record<string, any>) => ({ ...option }))
                      : undefined,
              }
            : column.filter,
    filters: Array.isArray(column.filters)
        ? column.filters.map((option: Record<string, any>) => ({
              ...option,
              children: Array.isArray(option.children)
                  ? option.children.map((child: Record<string, any>) => ({ ...child }))
                  : undefined,
          }))
        : undefined,
    defaultFilteredValue: Array.isArray(column.defaultFilteredValue) ? [...column.defaultFilteredValue] : undefined,
    filteredValue: Array.isArray(column.filteredValue) ? [...column.filteredValue] : column.filteredValue,
    sortDirections: Array.isArray(column.sortDirections) ? [...column.sortDirections] : undefined,
    cellStyleRules: Array.isArray(column.cellStyleRules)
        ? column.cellStyleRules.map((rule: Record<string, any>) => ({
              ...rule,
              style: rule.style ? { ...rule.style } : undefined,
          }))
        : undefined,
    columns: Array.isArray(column.columns) ? column.columns.map(cloneTableColumnMeta) : undefined,
    children: Array.isArray(column.children) ? column.children.map(cloneTableColumnMeta) : undefined,
});

export const parseSqlSourceMeta = (meta?: SqlSourceMeta | string | null): SqlSourceMeta => {
    if (!meta) {
        return {};
    }
    if (typeof meta === 'string') {
        try {
            const parsed = JSON.parse(meta);
            return parsed && typeof parsed === 'object' ? normalizeSqlSourceMeta(parsed as SqlSourceMeta) : {};
        } catch {
            return {};
        }
    }
    return normalizeSqlSourceMeta(meta);
};

const mergeShape = <T extends Record<string, any>>(left?: T, right?: T) => {
    if (!left && !right) {
        return undefined;
    }
    return {
        ...(left || {}),
        ...(right || {}),
    } as T;
};

const isPlainObject = (value: unknown): value is Record<string, any> =>
    Boolean(value) && typeof value === 'object' && !Array.isArray(value);

// Keep default axis behavior when a datasource only overrides a few properties.
// Axis arrays retain replacement semantics for multi-axis charts.
const mergeAxisConfig = (
    left?: SqlSourceConfigData['xAxis'] | SqlSourceConfigData['yAxis'],
    right?: SqlSourceConfigData['xAxis'] | SqlSourceConfigData['yAxis'],
) => {
    if (right === undefined) {
        return left;
    }
    if (left === undefined || !isPlainObject(left) || !isPlainObject(right)) {
        return right;
    }
    return {
        ...left,
        ...right,
    };
};

export const mergeSqlSourceConfig = (...configs: Array<SqlSourceConfigData | undefined>): SqlSourceConfigData => {
    return (
        normalizeSqlSourceConfig(
            configs.reduce<SqlSourceConfigData>((current, config) => {
                if (!config) {
                    return current;
                }

                const result: SqlSourceConfigData = {
                    ...current,
                    ...config,
                    // 渲染器命名空间逐键深合并：在线空对象/部分键不得吞掉默认侧其余键（同 vtable 语义）
                    antdTable: mergeShape(current.antdTable, config.antdTable),
                    compareItemsShape: mergeShape(current.compareItemsShape, config.compareItemsShape),
                    compareItemsLayout: mergeShape(current.compareItemsLayout, config.compareItemsLayout),
                    exportConfig: mergeShape(current.exportConfig, config.exportConfig),
                    paramAliases: mergeShape(current.paramAliases, config.paramAliases),
                    paramDefaults: mergeShape(current.paramDefaults, config.paramDefaults),
                    selectedRowStyle: mergeShape(current.selectedRowStyle, config.selectedRowStyle),
                    vtable: mergeShape(current.vtable, config.vtable),
                    xAxis: mergeAxisConfig(current.xAxis, config.xAxis),
                    yAxis: mergeAxisConfig(current.yAxis, config.yAxis),
                };

                if (typeof config.instanceKey === 'string' && config.instanceKey.trim() === '' && current.instanceKey) {
                    result.instanceKey = current.instanceKey;
                }

                // 如果当前配置里有 series，完全替换之前的，而不是合并
                if (config.series !== undefined) {
                    result.series = config.series;
                }

                return result;
            }, {}),
        ) || {}
    );
};

export const mergeSqlSourceMeta = (...metas: Array<SqlSourceMeta | undefined>): SqlSourceMeta => {
    return normalizeSqlSourceMeta(
        metas.reduce<SqlSourceMeta>(
            (current, meta) => ({
                ...current,
                ...meta,
                config: mergeSqlSourceConfig(current.config, meta?.config),
                event: {
                    ...(current.event || {}),
                    ...(meta?.event || {}),
                },
            }),
            {},
        ),
    );
};

export const buildDefaultSqlSourceMeta = (
    kind: SqlSourceKind,
    tableColumns?: SqlSourceColumnConfig[],
): SqlSourceMeta => ({
    config:
        kind === 'table'
            ? {
                  columns: tableColumns?.map((config, index) => ({
                      ...cloneTableColumnMeta(config as Record<string, any>),
                      key: config.key ?? config.dataIndex ?? index.toString(),
                  })),
              }
            : {},
    event: {
        script: '',
    },
});
