import { resolveVTableTooltipPlacementStyle, type VTableTextTooltipState } from './tooltip';
import { CopyOutlined } from '@ant-design/icons';
import { Button, Pagination, Spin, type PaginationProps } from 'antd';
import React from 'react';
import {
    setTextOverflowTooltipActionHoverStyle,
    TEXT_OVERFLOW_TOOLTIP_ACTION_BACKGROUND,
    TEXT_OVERFLOW_TOOLTIP_ACTION_BORDER,
    TEXT_OVERFLOW_TOOLTIP_ACTION_COLOR,
    TEXT_OVERFLOW_TOOLTIP_BACKGROUND,
    TEXT_OVERFLOW_TOOLTIP_BORDER,
    TEXT_OVERFLOW_TOOLTIP_TEXT,
    writeTextToClipboard,
} from '../../textOverflowTooltip';

interface VTableDataSourceSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
    clearTextTooltipHideTimer: () => void;
    containerRef: React.RefObject<HTMLDivElement | null>;
    handlePaginationChange: (nextPage: number, nextPageSize: number) => void;
    hideTextTooltip: () => void;
    hostStyle: React.CSSProperties;
    loadError: string | null;
    loading: boolean;
    loadingOverlayText?: React.ReactNode;
    page: number;
    pageSize: number;
    pagination: PaginationProps | false;
    paginationEnabled: boolean;
    resolvedEmptyText: React.ReactNode;
    rowsCount: number;
    tableHeight: React.CSSProperties['height'];
    textTooltip: VTableTextTooltipState | null;
}

export const VTableDataSourceSurface: React.FC<VTableDataSourceSurfaceProps> = ({
    clearTextTooltipHideTimer,
    containerRef,
    handlePaginationChange,
    hideTextTooltip,
    hostStyle,
    loadError,
    loading,
    loadingOverlayText,
    page,
    pageSize,
    pagination,
    paginationEnabled,
    resolvedEmptyText,
    rowsCount,
    tableHeight,
    textTooltip,
    ...restDivProps
}) => (
    // restDivProps 承接 DatasourceEditorShell / antd Dropdown 注入的 DOM 事件
    // (onContextMenu、onContextMenuCapture、tabIndex 等),必须落到真实节点上,
    // 否则右键菜单不会绑定 —— 此前 VTable 表格右键无菜单就是这个原因。
    <div {...restDivProps} style={hostStyle}>
        <div ref={containerRef} style={{ height: tableHeight, width: '100%' }} />
        {textTooltip ? (
            <div
                onMouseEnter={clearTextTooltipHideTimer}
                onMouseLeave={hideTextTooltip}
                style={{
                    position: 'absolute',
                    left: textTooltip.x,
                    top: textTooltip.y,
                    ...resolveVTableTooltipPlacementStyle(textTooltip.placement, textTooltip.visible),
                    zIndex: 4,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    maxWidth: textTooltip.maxWidth,
                    padding: '10px 12px',
                    color: TEXT_OVERFLOW_TOOLTIP_TEXT,
                    background: TEXT_OVERFLOW_TOOLTIP_BACKGROUND,
                    border: TEXT_OVERFLOW_TOOLTIP_BORDER,
                    borderRadius: 5,
                    boxShadow: '0 14px 36px rgba(15, 23, 42, 0.30)',
                    opacity: textTooltip.visible ? 1 : 0,
                    pointerEvents: textTooltip.visible ? 'auto' : 'none',
                    transition: `opacity ${textTooltip.fadeDuration}ms ease-out, transform ${textTooltip.fadeDuration}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                }}
            >
                <div
                    style={{
                        flex: 1,
                        minWidth: 0,
                        color: TEXT_OVERFLOW_TOOLTIP_TEXT,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                        lineHeight: 1.6,
                        fontSize: 14,
                    }}
                >
                    {textTooltip.text}
                </div>
                {textTooltip.copyable ? (
                    <Button
                        type="text"
                        size="small"
                        icon={<CopyOutlined />}
                        title="复制"
                        style={{
                            color: TEXT_OVERFLOW_TOOLTIP_ACTION_COLOR,
                            background: TEXT_OVERFLOW_TOOLTIP_ACTION_BACKGROUND,
                            border: TEXT_OVERFLOW_TOOLTIP_ACTION_BORDER,
                            borderRadius: 5,
                            transition: 'background 140ms ease-out, border-color 140ms ease-out',
                        }}
                        onMouseEnter={(event) => {
                            setTextOverflowTooltipActionHoverStyle(event.currentTarget as HTMLElement, true);
                        }}
                        onMouseLeave={(event) => {
                            setTextOverflowTooltipActionHoverStyle(event.currentTarget as HTMLElement, false);
                        }}
                        onClick={(event) => {
                            event.stopPropagation();
                            void writeTextToClipboard(textTooltip.copyText);
                        }}
                    />
                ) : null}
            </div>
        ) : null}
        {paginationEnabled ? (
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    paddingTop: 8,
                }}
            >
                <Pagination
                    {...pagination}
                    current={page}
                    pageSize={pageSize}
                    total={rowsCount}
                    onChange={handlePaginationChange}
                    onShowSizeChange={handlePaginationChange}
                />
            </div>
        ) : null}
        {loading && loadingOverlayText ? (
            <div
                style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'rgba(255, 255, 255, 0.68)',
                    backdropFilter: 'blur(1px)',
                    WebkitBackdropFilter: 'blur(1px)',
                    zIndex: 1,
                }}
            >
                <Spin size="large" description={loadingOverlayText} />
            </div>
        ) : null}
        {loadError ? (
            <div style={{ display: 'none' }} aria-hidden="true">
                {loadError}
            </div>
        ) : null}
        {loading ? (
            <div style={{ display: 'none' }} aria-hidden="true">
                loading
            </div>
        ) : null}
        {!loading && !loadError && rowsCount === 0 ? (
            <div
                style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#111827',
                    fontWeight: 600,
                    fontSize: 13,
                    pointerEvents: 'none',
                    background: 'transparent',
                }}
            >
                {resolvedEmptyText}
            </div>
        ) : null}
    </div>
);
