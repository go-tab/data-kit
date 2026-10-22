import type { ThemeConfig } from 'antd';
import type { SqlResultsPanelTabKey } from './types';

export const SQL_RESULTS_THEME: ThemeConfig = {
    components: {
        Button: {
            borderRadius: 5,
            contentFontSizeSM: 12,
            defaultActiveBg: 'var(--app-ui-accent-surface, #eef8f7)',
            defaultActiveBorderColor: 'var(--app-ui-accent-border, #8fcfc8)',
            defaultActiveColor: 'var(--app-ui-accent, #0e837a)',
            defaultBg: '#fff',
            defaultBorderColor: '#d5dfec',
            defaultColor: '#334155',
            defaultHoverBg: 'var(--app-ui-accent-surface, #eef8f7)',
            defaultHoverBorderColor: 'var(--app-ui-accent-border, #8fcfc8)',
            defaultHoverColor: 'var(--app-ui-accent, #0e837a)',
            defaultShadow: '0 1px 2px rgba(15, 23, 42, 0.03)',
        },
        Tabs: {
            horizontalItemMargin: '0 4px 0 0',
            horizontalItemMarginRTL: '0 0 0 4px',
            horizontalItemPaddingSM: '0 0 12px',
            horizontalMargin: '0',
            inkBarColor: 'var(--app-ui-accent, #0e837a)',
            itemActiveColor: 'var(--app-ui-accent, #0e837a)',
            itemColor: '#617287',
            itemHoverColor: '#10243e',
            itemSelectedColor: 'var(--app-ui-accent, #0e837a)',
            titleFontSizeSM: 13,
        },
    },
};

export const selectNodeContents = (node: HTMLElement) => {
    const selection = window.getSelection();
    if (!selection) {
        return;
    }

    const range = document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
};

const stringifyValue = (value: unknown) => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
};

export const buildTableCopyText = (columns: any[], result: any[]) => {
    const copyColumns = columns.filter((column) => String(column.dataIndex || column.key || '') !== '__sqlRowKey');
    if (copyColumns.length === 0) {
        return '';
    }

    const headerLine = copyColumns
        .map((column) => (typeof column.title === 'string' ? column.title : String(column.dataIndex || column.key || '')))
        .join('\t');
    const rowLines = result.map((row) =>
        copyColumns
            .map((column) => stringifyValue(row?.[String(column.dataIndex || column.key || '')]))
            .join('\t'),
    );

    return [headerLine, ...rowLines].filter(Boolean).join('\n');
};

export const getCopyPayloadByTab = (
    activeTab: SqlResultsPanelTabKey,
    values: { tableCopyText: string; jsonCopyText: string },
) => {
    if (activeTab === 'table') return values.tableCopyText;
    if (activeTab === 'json') return values.jsonCopyText;
    return '';
};

const copyTextWithExecCommand = (text: string) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    textarea.style.width = '1px';
    textarea.style.height = '1px';
    textarea.style.padding = '0';
    textarea.style.border = '0';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);

    const activeElement = document.activeElement as HTMLElement | null;
    try {
        textarea.focus({ preventScroll: true });
        textarea.select();
        textarea.setSelectionRange(0, textarea.value.length);

        if (!document.execCommand('copy')) {
            throw new Error('The browser rejected the copy command.');
        }
    } finally {
        document.body.removeChild(textarea);
        activeElement?.focus?.({ preventScroll: true });
    }
};

export const copyTextToClipboard = async (text: string) => {
    // This path must run while the button click still has user activation.
    // On HTTP deployments, Clipboard API is usually unavailable and waiting
    // for it to reject before falling back causes browsers to reject copy.
    try {
        copyTextWithExecCommand(text);
        return;
    } catch {
        // Secure contexts can still use the modern Clipboard API below.
    }

    if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
    }

    throw new Error('Clipboard access is unavailable.');
};
