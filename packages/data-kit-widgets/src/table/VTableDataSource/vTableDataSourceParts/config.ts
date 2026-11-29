import type { SqlSourceConfigData } from '@go-table/data-kit';
import type { PaginationProps } from 'antd';
import type React from 'react';

const hasExplicitTableWidth = (value: SqlSourceConfigData['tableWidth']) =>
    value !== undefined && value !== null && !(typeof value === 'string' && value.trim() === '');

const resolveTableAlign = (config?: SqlSourceConfigData): SqlSourceConfigData['tableAlign'] | undefined => {
    if (config?.tableAlign === 'left' || config?.tableAlign === 'center' || config?.tableAlign === 'right') {
        return config.tableAlign;
    }

    return hasExplicitTableWidth(config?.tableWidth) ? 'center' : undefined;
};

export const resolveTableContainerStyle = (
    config: SqlSourceConfigData | undefined,
    style: React.CSSProperties | undefined,
): React.CSSProperties | undefined => {
    if (!config && !style) {
        return undefined;
    }

    const nextStyle: React.CSSProperties = { ...(style || {}) };
    if (hasExplicitTableWidth(config?.tableWidth)) {
        nextStyle.width = config?.tableWidth as React.CSSProperties['width'];
        if (nextStyle.maxWidth === undefined) {
            nextStyle.maxWidth = '100%';
        }
    }

    const tableAlign = resolveTableAlign(config);
    if (tableAlign === 'center') {
        nextStyle.marginLeft = 'auto';
        nextStyle.marginRight = 'auto';
    } else if (tableAlign === 'right') {
        nextStyle.marginLeft = 'auto';
    }

    return nextStyle;
};

const normalizePageSizeOptions = (value: unknown): string[] | undefined => {
    if (!Array.isArray(value)) {
        return undefined;
    }

    const options = value
        .map((item) => Number(item))
        .filter((item) => Number.isFinite(item) && item > 0)
        .map((item) => String(Math.floor(item)));

    return options.length > 0 ? [...new Set(options)] : undefined;
};

export const serializeChangeValue = (value: unknown) => {
    try {
        return JSON.stringify(value);
    } catch {
        return String(value);
    }
};

export const resolveVTablePagination = (config?: SqlSourceConfigData): PaginationProps | false => {
    const paginationConfig = config?.vtable?.pagination;
    if (!paginationConfig || paginationConfig.enabled === false) {
        return false;
    }

    const pageSize = Number(paginationConfig.pageSize ?? paginationConfig.defaultPageSize);
    const resolvedPageSize = Number.isFinite(pageSize) && pageSize > 0 ? Math.floor(pageSize) : 10;

    return {
        pageSize: resolvedPageSize,
        pageSizeOptions: normalizePageSizeOptions(paginationConfig.pageSizeOptions),
        showSizeChanger: paginationConfig.showSizeChanger ?? true,
        showQuickJumper: paginationConfig.showQuickJumper,
        hideOnSinglePage: paginationConfig.hideOnSinglePage,
        size: paginationConfig.size === 'small' ? 'small' : undefined,
    };
};

export const toFinitePositiveNumber = (value: unknown): number | undefined => {
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
};

export const resolveNumericHeight = (value: unknown): number | undefined => {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        return value;
    }
    if (typeof value !== 'string') {
        return undefined;
    }

    const trimmed = value.trim();
    if (!trimmed) {
        return undefined;
    }

    const pxMatch = trimmed.match(/^(\d+(?:\.\d+)?)px$/i);
    const parsed = Number(pxMatch ? pxMatch[1] : trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
};

export const resolvePaginationConfigObject = (config?: SqlSourceConfigData) => {
    const paginationConfig = config?.vtable?.pagination;
    return paginationConfig && paginationConfig.enabled !== false ? paginationConfig : undefined;
};
