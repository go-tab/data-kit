import { SqlSourceColumnConfig } from '@gobi/data-kit';
import { CopyOutlined } from '@ant-design/icons';
import { Button, Popover } from 'antd';
import React from 'react';
import {
    TEXT_OVERFLOW_TOOLTIP_ACTION_BACKGROUND,
    TEXT_OVERFLOW_TOOLTIP_ACTION_BORDER,
    TEXT_OVERFLOW_TOOLTIP_ACTION_COLOR,
    TEXT_OVERFLOW_TOOLTIP_BACKGROUND,
    TEXT_OVERFLOW_TOOLTIP_BORDER,
    TEXT_OVERFLOW_TOOLTIP_TEXT,
    normalizeTextOverflowTooltipConfig,
    setTextOverflowTooltipActionHoverStyle,
    stringifyCellValue,
    writeTextToClipboard,
} from '../../textOverflowTooltip';
import { ExtendedSqlSourceColumnConfig } from './types';

export const formatterMap = {
    percent: (value: number) => `${value.toFixed(1)}%`,
    count: (value: number) => value.toLocaleString('zh-CN'),
    count2: (value: number) => value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    day: (value: number) => value.toFixed(1),
    delta: (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`,
    trendArrow: (value: number) => (value > 0 ? `↑${value}` : value < 0 ? `↓${Math.abs(value)}` : `${value}`),
    trendArrowPercent: (value: number) =>
        value > 0 ? `↑${value.toFixed(1)}%` : value < 0 ? `↓${Math.abs(value).toFixed(1)}%` : `${value.toFixed(1)}%`,
} satisfies Record<NonNullable<SqlSourceColumnConfig['formatter']>, (value: number) => string>;

export const buildFieldFormatPreset = (fieldFormat: SqlSourceColumnConfig['fieldFormat']) => {
    if (!fieldFormat) {
        return undefined;
    }
    if (fieldFormat === 'toLocaleString') {
        return (value: number) => value.toLocaleString('zh-CN');
    }
    if (fieldFormat.type === 'toLocaleString') {
        const locale = fieldFormat.locale || 'zh-CN';
        const options: Intl.NumberFormatOptions = {};
        if (fieldFormat.minimumFractionDigits !== undefined)
            options.minimumFractionDigits = fieldFormat.minimumFractionDigits;
        if (fieldFormat.maximumFractionDigits !== undefined)
            options.maximumFractionDigits = fieldFormat.maximumFractionDigits;
        return (value: number) => value.toLocaleString(locale, options);
    }
    return undefined;
};

export const resolveNumericValue = (value: unknown) => {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : undefined;
    }
    if (typeof value !== 'string') {
        return undefined;
    }
    const normalized = value.trim().replace(/,/g, '');
    if (!normalized) {
        return undefined;
    }
    const numericText = normalized.endsWith('%') ? normalized.slice(0, -1) : normalized;
    const numericValue = Number.parseFloat(numericText);
    return Number.isFinite(numericValue) ? numericValue : undefined;
};

export const buildColumnDisplayValue = (config: ExtendedSqlSourceColumnConfig, rawValue: unknown) => {
    if (rawValue === null || rawValue === undefined || (typeof rawValue === 'string' && rawValue.trim() === '')) {
        return config.emptyText ?? '';
    }
    const numericValue = resolveNumericValue(rawValue);
    const fieldFormat = buildFieldFormatPreset(config.fieldFormat);
    let displayValue: unknown = rawValue;
    if (fieldFormat && numericValue !== undefined) {
        displayValue = fieldFormat(numericValue);
    } else if (config.formatter) {
        const formatter = formatterMap[config.formatter];
        if (formatter && numericValue !== undefined) {
            displayValue = formatter(numericValue);
        }
    }
    return `${config.prefix ?? ''}${String(displayValue ?? '')}${config.suffix ?? ''}`;
};

export const buildTextOverflowTooltipCell = (config: ExtendedSqlSourceColumnConfig, rawValue: unknown) => {
    const displayValue = buildColumnDisplayValue(config, rawValue);
    const tooltipConfig = normalizeTextOverflowTooltipConfig(config.textOverflowTooltip);
    if (!tooltipConfig || !displayValue) {
        return displayValue;
    }

    const copyText = tooltipConfig.copyValue === 'raw' ? stringifyCellValue(rawValue) : displayValue;
    const maxWidth = tooltipConfig.maxWidth;
    const content = React.createElement(
        'div',
        {
            style: {
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                maxWidth,
            },
        },
        React.createElement(
            'div',
            {
                style: {
                    flex: 1,
                    minWidth: 0,
                    color: TEXT_OVERFLOW_TOOLTIP_TEXT,
                    fontSize: 14,
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    lineHeight: 1.6,
                },
            },
            displayValue,
        ),
        tooltipConfig.copyable
            ? React.createElement(Button, {
                  type: 'text',
                  size: 'small',
                  icon: React.createElement(CopyOutlined),
                  title: '复制',
                  style: {
                      color: TEXT_OVERFLOW_TOOLTIP_ACTION_COLOR,
                      background: TEXT_OVERFLOW_TOOLTIP_ACTION_BACKGROUND,
                      border: TEXT_OVERFLOW_TOOLTIP_ACTION_BORDER,
                      borderRadius: 5,
                      transition: 'background 140ms ease-out, border-color 140ms ease-out',
                  },
                  onMouseEnter: (event: React.MouseEvent<HTMLElement>) => {
                      setTextOverflowTooltipActionHoverStyle(event.currentTarget as HTMLElement, true);
                  },
                  onMouseLeave: (event: React.MouseEvent<HTMLElement>) => {
                      setTextOverflowTooltipActionHoverStyle(event.currentTarget as HTMLElement, false);
                  },
                  onClick: (event: React.MouseEvent<HTMLElement>) => {
                      event.stopPropagation();
                      void writeTextToClipboard(copyText);
                  },
              })
            : null,
    );

    return React.createElement(
        Popover,
        {
            color: TEXT_OVERFLOW_TOOLTIP_BACKGROUND,
            content,
            mouseEnterDelay: tooltipConfig.showDelay / 1000,
            mouseLeaveDelay: tooltipConfig.hideDelay / 1000,
            overlayInnerStyle: {
                background: TEXT_OVERFLOW_TOOLTIP_BACKGROUND,
                border: TEXT_OVERFLOW_TOOLTIP_BORDER,
                borderRadius: 5,
                boxShadow: '0 12px 32px rgba(15, 23, 42, 0.28)',
            },
            placement: tooltipConfig.placement,
            trigger: 'hover',
        },
        React.createElement(
            'span',
            {
                style: {
                    display: 'inline-block',
                    maxWidth: '100%',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    verticalAlign: 'bottom',
                    whiteSpace: config.ellipsis === false ? undefined : 'nowrap',
                    cursor: 'default',
                },
            },
            displayValue,
        ),
    );
};
