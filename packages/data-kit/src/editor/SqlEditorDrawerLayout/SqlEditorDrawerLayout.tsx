/**
 * SQL 编辑器抽屉布局的主组件，负责组合控制栏、编辑器、拖拽条和结果区域。
 */

import React from 'react';
import { Drawer } from 'antd';
import { useResizableSplit } from './useResizableSplit';
import { ResizeHandle } from './ResizeHandle';

const RESIZE_HANDLE_HEIGHT = 12;

/**
 * 数据源编辑器抽屉的默认宽度（全 kind 统一，不再按 indicator/chart/table 分化，
 * 否则同一页面右键不同组件会看到宽度不一致的抽屉）。
 * 单个组件可通过 editorConfig.drawerWidth 覆盖（CSS 尺寸，如 '1200px'、'92vw'）。
 */
export const SQL_EDITOR_DRAWER_DEFAULT_WIDTH: number | string = '85vw';

export interface SqlEditorDrawerLayoutProps {
    cancelLabel: string;
    controls: React.ReactNode;
    defaultResultHeight?: number;
    editor: React.ReactNode;
    minEditorHeight?: number;
    minResultHeight?: number;
    mode?: 'drawer' | 'page';
    onClose: () => void;
    onSave: () => void;
    open: boolean;
    /** 非空时：抽屉内整体切换为该视图（如"版本对照"），替代 controls+editor+results，避免抽屉套抽屉 */
    overlay?: React.ReactNode;
    /** overlay 模式下用作抽屉标题 */
    overlayTitle?: React.ReactNode;
    /** overlay 自带完整标题栏时，隐藏 Drawer 默认标题栏 */
    overlayOwnChrome?: boolean;
    results?: React.ReactNode;
    saveLabel: string;
    saveShortcutHint?: React.ReactNode;
    title: React.ReactNode;
    width?: number | string;
}

export const SqlEditorDrawerLayout: React.FC<SqlEditorDrawerLayoutProps> = ({
    cancelLabel,
    controls,
    defaultResultHeight = 220,
    editor,
    minEditorHeight = 260,
    minResultHeight = 160,
    mode = 'drawer',
    onClose,
    onSave,
    open,
    overlay,
    overlayTitle,
    overlayOwnChrome = false,
    results,
    saveLabel,
    saveShortcutHint,
    title,
    width = SQL_EDITOR_DRAWER_DEFAULT_WIDTH,
}) => {
    const splitAreaRef = React.useRef<HTMLDivElement | null>(null);
    const hasResults = results !== undefined && results !== null;
    const hideHeader = Boolean(overlay && overlayOwnChrome);

    const {
        dragging,
        resultHeight,
        setResultHeight,
        handleResizeStart,
        handleResizeReset,
        clampResultHeight,
    } = useResizableSplit({
        defaultResultHeight,
        minEditorHeight,
        minResultHeight,
        open,
        splitAreaRef,
        resizeHandleHeight: RESIZE_HANDLE_HEIGHT,
    });

    const handleAfterOpenChange = (nextOpen: boolean) => {
        if (!nextOpen) {
            return;
        }

        window.requestAnimationFrame(() => {
            setResultHeight(clampResultHeight(defaultResultHeight));
        });
    };

    if (!open) {
        return null;
    }

    const body = (
        <div style={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            {overlay ? (
                <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>{overlay}</div>
            ) : (
                <>
                    {controls ? <div style={{ flexShrink: 0 }}>{controls}</div> : null}
                    <div
                        ref={splitAreaRef}
                        style={{
                            flex: 1,
                            display: 'flex',
                            flexDirection: 'column',
                            minHeight: 0,
                            overflow: 'hidden',
                        }}
                    >
                        <div
                            style={{
                                flex: '1 1 auto',
                                minHeight: minEditorHeight,
                                minWidth: 0,
                                overflow: 'hidden',
                            }}
                        >
                            {editor}
                        </div>
                        {hasResults ? (
                            <>
                                <ResizeHandle
                                    dragging={dragging}
                                    height={RESIZE_HANDLE_HEIGHT}
                                    onResizeStart={handleResizeStart}
                                    onResizeReset={handleResizeReset}
                                />
                                <div
                                    style={{
                                        flex: `0 0 ${resultHeight}px`,
                                        minHeight: minResultHeight,
                                        minWidth: 0,
                                        overflow: 'hidden',
                                    }}
                                >
                                    {results}
                                </div>
                            </>
                        ) : null}
                    </div>
                </>
            )}
        </div>
    );

    if (mode === 'page') {
        return (
            <div
                style={{
                    height: '100%',
                    width: '100%',
                    flex: 1,
                    minHeight: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    background: '#fff',
                }}
            >
                {hideHeader ? null : (
                    <div
                        style={{
                            flexShrink: 0,
                            padding: '0 12px',
                            borderBottom: '1px solid #e2e8f0',
                            background: '#fff',
                        }}
                    >
                        {overlay ? overlayTitle : title}
                    </div>
                )}
                <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', background: '#fff' }}>{body}</div>
            </div>
        );
    }

    return (
        <Drawer
            title={hideHeader ? undefined : overlay ? overlayTitle : title}
            open={open}
            onClose={onClose}
            closable={!hideHeader}
            afterOpenChange={handleAfterOpenChange}
            placement="right"
            /* 开合即显：编辑器是高频调试入口，右侧滑入/遮罩渐隐动画只增加等待感。
               motionName 置空 = rc-motion 走无动画分支（afterOpenChange 照常触发）；
               antd Drawer 把 rest 展开在默认 motion 之后，这里传入即覆盖。 */
            motion={{ motionName: '' }}
            maskMotion={{ motionName: '' }}
            size={width as any}
            styles={{
                section: {
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                },
                body: {
                    padding: 0,
                    overflow: 'auto',
                    overscrollBehavior: 'contain',
                    flex: 1,
                    minHeight: 0,
                    display: 'flex',
                    flexDirection: 'column',
                },
                header: hideHeader ? { display: 'none' } : { paddingRight: 16 },
            }}
        >
            {body}
        </Drawer>
    );
};
