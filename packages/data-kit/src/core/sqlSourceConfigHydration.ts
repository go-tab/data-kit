import type { SqlSourceConfigData, SqlSourceMeta } from './sqlSource';

const cloneSqlSourceColumnConfig = (column: Record<string, any>) => ({
    ...column,
    fieldFormat:
        column.fieldFormat && typeof column.fieldFormat === 'object'
            ? { ...column.fieldFormat }
            : column.fieldFormat,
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
    columns: Array.isArray(column.columns) ? column.columns.map(cloneSqlSourceColumnConfig) : undefined,
    children: Array.isArray(column.children) ? column.children.map(cloneSqlSourceColumnConfig) : undefined,
});

export const normalizeSqlSourceConfig = (config?: SqlSourceConfigData): SqlSourceConfigData | undefined =>
    config
        ? {
              ...config,
              columns: Array.isArray(config.columns)
                  ? config.columns.map((column) => cloneSqlSourceColumnConfig(column as Record<string, any>))
                  : config.columns,
              compareItemsShape: config.compareItemsShape ? { ...config.compareItemsShape } : undefined,
              compareItemsLayout: config.compareItemsLayout
                  ? {
                        ...config.compareItemsLayout,
                        labelAlign:
                            config.compareItemsLayout.labelAlign === 'left'
                                ? 'right'
                                : config.compareItemsLayout.labelAlign,
                    }
                  : undefined,
              paramAliases: config.paramAliases ? { ...config.paramAliases } : undefined,
              paramDefaults: config.paramDefaults ? { ...config.paramDefaults } : undefined,
          }
        : undefined;

export const normalizeSqlSourceMeta = (meta?: SqlSourceMeta): SqlSourceMeta => ({
    ...meta,
    config: normalizeSqlSourceConfig(meta?.config),
    event: meta?.event ? { ...meta.event } : meta?.event,
});

export const parseSqlSourceConfigText = (configText: string): SqlSourceConfigData => {
    const text = configText.trim();
    if (!text) {
        return {};
    }

    try {
        const parsed = JSON.parse(text);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
            ? normalizeSqlSourceConfig(parsed as SqlSourceConfigData) || {}
            : {};
    } catch {
        try {
            // eslint-disable-next-line no-new-func
            const parsed = new Function(`return ${text}`)();
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
                ? normalizeSqlSourceConfig(parsed as SqlSourceConfigData) || {}
                : {};
        } catch (error) {
            throw new Error('Invalid JSON or JS Object: ' + (error as Error).message);
        }
    }
};
