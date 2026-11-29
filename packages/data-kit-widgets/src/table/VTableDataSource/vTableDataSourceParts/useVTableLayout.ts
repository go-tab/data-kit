import { resolveNumericHeight, toFinitePositiveNumber } from './config';
import type { SqlSourceConfigData } from '@go-table/data-kit';
import React from 'react';

interface UseVTableLayoutArgs {
    config?: SqlSourceConfigData;
    containerStyle?: React.CSSProperties;
    paginationConfig?: Record<string, any>;
    paginationEnabled: boolean;
    visibleRowsCount: number;
}

export const useVTableLayout = ({
    config,
    containerStyle,
    paginationConfig,
    paginationEnabled,
    visibleRowsCount,
}: UseVTableLayoutArgs) => {
    const tableHeight = React.useMemo(() => {
        if (!paginationEnabled) {
            return '100%';
        }
        const styleHeight = containerStyle?.height;
        const controlsHeight = toFinitePositiveNumber(paginationConfig?.controlsHeight) ?? 42;
        const configuredTableHeight =
            resolveNumericHeight(paginationConfig?.maxTableHeight) ??
            resolveNumericHeight(config?.tableHeight) ??
            resolveNumericHeight(config?.sectionHeight);
        const maxTableHeight =
            configuredTableHeight ?? (typeof styleHeight === 'number' ? Math.max(120, styleHeight - controlsHeight) : undefined);
        if (paginationConfig?.autoFitHeight === true) {
            const headerHeight = toFinitePositiveNumber(config?.tableDefaultHeaderRowHeight) ?? 38;
            const rowHeight = toFinitePositiveNumber(config?.tableDefaultRowHeight) ?? 34;
            const heightPadding = toFinitePositiveNumber(paginationConfig.tableHeightPadding) ?? 4;
            const minTableHeight = toFinitePositiveNumber(paginationConfig.minTableHeight) ?? 120;
            const contentHeight = headerHeight + visibleRowsCount * rowHeight + heightPadding;
            const fittedHeight = Math.max(minTableHeight, contentHeight);
            return maxTableHeight ? Math.min(fittedHeight, maxTableHeight) : fittedHeight;
        }
        if (typeof styleHeight === 'number') {
            return Math.max(120, styleHeight - controlsHeight);
        }
        return `calc(100% - ${controlsHeight}px)`;
    }, [
        config?.sectionHeight,
        config?.tableDefaultHeaderRowHeight,
        config?.tableDefaultRowHeight,
        config?.tableHeight,
        containerStyle?.height,
        paginationConfig?.autoFitHeight,
        paginationConfig?.controlsHeight,
        paginationConfig?.maxTableHeight,
        paginationConfig?.minTableHeight,
        paginationConfig?.tableHeightPadding,
        paginationEnabled,
        visibleRowsCount,
    ]);

    const hostStyle = React.useMemo<React.CSSProperties>(() => {
        const nextStyle: React.CSSProperties = { position: 'relative', ...(containerStyle || {}) };
        if (paginationEnabled && paginationConfig?.autoFitHeight === true) {
            const numericTableHeight = resolveNumericHeight(tableHeight);
            const controlsHeight = toFinitePositiveNumber(paginationConfig.controlsHeight) ?? 42;
            if (numericTableHeight) {
                nextStyle.height = numericTableHeight + controlsHeight;
            }
        }
        return nextStyle;
    }, [containerStyle, paginationConfig?.autoFitHeight, paginationConfig?.controlsHeight, paginationEnabled, tableHeight]);

    return { hostStyle, tableHeight };
};
