import { buildColumnDisplayValue } from '@go-table/data-kit';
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

// 列显示管线（数值解析 / 格式键注册表 / fieldFormat 预设 / 展示值拼装）唯一实现在
// data-kit，antd 表格与 VTable / RD 看板表格共享；此处保留历史导出名供既有消费方引用。
export {
    buildColumnDisplayValue,
    buildColumnFieldFormatPreset as buildFieldFormatPreset,
    columnFormatterMap as formatterMap,
    parseColumnNumeric as resolveNumericValue,
} from '@go-table/data-kit';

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
            /* antd6 语义化样式：overlayInnerStyle 已弃用，内层容器样式走 styles.container */
            styles: {
                container: {
                    background: TEXT_OVERFLOW_TOOLTIP_BACKGROUND,
                    border: TEXT_OVERFLOW_TOOLTIP_BORDER,
                    borderRadius: 5,
                    boxShadow: '0 12px 32px rgba(15, 23, 42, 0.28)',
                },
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
