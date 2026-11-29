import type { SqlSourceColumnConfig, SqlSourceColumnTextOverflowTooltipConfig } from '@go-table/data-kit';
import { resolveColumnChildren } from '@go-table/data-kit';

export const DEFAULT_TEXT_OVERFLOW_TOOLTIP_SHOW_DELAY = 180;
export const DEFAULT_TEXT_OVERFLOW_TOOLTIP_HIDE_DELAY = 90;
export const DEFAULT_TEXT_OVERFLOW_TOOLTIP_FADE_DURATION = 160;
export const TEXT_OVERFLOW_TOOLTIP_BACKGROUND = '#111827';
export const TEXT_OVERFLOW_TOOLTIP_BORDER = '1px solid rgba(255, 255, 255, 0.14)';
export const TEXT_OVERFLOW_TOOLTIP_TEXT = '#f9fafb';
export const TEXT_OVERFLOW_TOOLTIP_ACTION_COLOR = '#eff6ff';
export const TEXT_OVERFLOW_TOOLTIP_ACTION_BACKGROUND = 'transparent';
export const TEXT_OVERFLOW_TOOLTIP_ACTION_BORDER = '1px solid transparent';
export const TEXT_OVERFLOW_TOOLTIP_ACTION_HOVER_BACKGROUND = 'rgba(191, 219, 254, 0.18)';
export const TEXT_OVERFLOW_TOOLTIP_ACTION_HOVER_BORDER = '1px solid rgba(219, 234, 254, 0.34)';

export type ResolvedTextOverflowTooltipConfig = Required<
    Pick<
        SqlSourceColumnTextOverflowTooltipConfig,
        'copyable' | 'copyValue' | 'fadeDuration' | 'hideDelay' | 'placement' | 'showDelay'
    >
> &
    Pick<SqlSourceColumnTextOverflowTooltipConfig, 'maxWidth'>;

export const normalizeTextOverflowTooltipConfig = (
    value: SqlSourceColumnConfig['textOverflowTooltip'],
): ResolvedTextOverflowTooltipConfig | undefined => {
    if (!value) {
        return undefined;
    }
    if (value === true) {
        return {
            copyable: true,
            copyValue: 'display',
            fadeDuration: DEFAULT_TEXT_OVERFLOW_TOOLTIP_FADE_DURATION,
            hideDelay: DEFAULT_TEXT_OVERFLOW_TOOLTIP_HIDE_DELAY,
            placement: 'top',
            maxWidth: 520,
            showDelay: DEFAULT_TEXT_OVERFLOW_TOOLTIP_SHOW_DELAY,
        };
    }
    if (value.enabled === false) {
        return undefined;
    }
    return {
        copyable: value.copyable !== false,
        copyValue: value.copyValue === 'raw' ? 'raw' : 'display',
        fadeDuration: value.fadeDuration ?? DEFAULT_TEXT_OVERFLOW_TOOLTIP_FADE_DURATION,
        hideDelay: value.hideDelay ?? DEFAULT_TEXT_OVERFLOW_TOOLTIP_HIDE_DELAY,
        placement: value.placement || 'top',
        maxWidth: value.maxWidth ?? 520,
        showDelay: value.showDelay ?? DEFAULT_TEXT_OVERFLOW_TOOLTIP_SHOW_DELAY,
    };
};

export const getColumnDataField = (column: SqlSourceColumnConfig) => column.dataIndex || column.key;

export const findTextOverflowTooltipColumn = (
    columns: SqlSourceColumnConfig[] | undefined,
    field: string,
): SqlSourceColumnConfig | undefined => {
    if (!columns?.length) {
        return undefined;
    }
    for (const column of columns) {
        if (getColumnDataField(column) === field && normalizeTextOverflowTooltipConfig(column.textOverflowTooltip)) {
            return column;
        }
        const childColumn = findTextOverflowTooltipColumn(resolveColumnChildren(column), field);
        if (childColumn) {
            return childColumn;
        }
    }
    return undefined;
};

export const stringifyCellValue = (value: unknown) => {
    if (value === null || value === undefined) {
        return '';
    }
    return String(value);
};

export const writeTextToClipboard = async (text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
};

export const setTextOverflowTooltipActionHoverStyle = (element: HTMLElement, hovered: boolean) => {
    element.style.background = hovered ? TEXT_OVERFLOW_TOOLTIP_ACTION_HOVER_BACKGROUND : TEXT_OVERFLOW_TOOLTIP_ACTION_BACKGROUND;
    element.style.border = hovered ? TEXT_OVERFLOW_TOOLTIP_ACTION_HOVER_BORDER : TEXT_OVERFLOW_TOOLTIP_ACTION_BORDER;
};
