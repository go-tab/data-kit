/**
 * 拖拽调节条组件，提供可视化的水平分割线，支持鼠标拖拽改变上下区域高度。
 */

import React from 'react';

interface ResizeHandleProps {
    dragging: boolean;
    height: number;
    onResizeStart: (event: React.PointerEvent<HTMLDivElement>) => void;
    onResizeReset: () => void;
}

export const ResizeHandle: React.FC<ResizeHandleProps> = ({ dragging, height, onResizeStart, onResizeReset }) => {
    return (
        <div
            role="separator"
            aria-orientation="horizontal"
            onPointerDown={onResizeStart}
            onDoubleClick={onResizeReset}
            style={{
                height,
                flexShrink: 0,
                cursor: 'row-resize',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: dragging ? '#f0f5ff' : '#fafafa',
                borderTop: '1px solid #f0f0f0',
                borderBottom: '1px solid #f0f0f0',
            }}
        >
            <div
                style={{
                    width: 48,
                    height: 4,
                    borderRadius: 999,
                    background: dragging ? '#1677ff' : '#d9d9d9',
                }}
            />
        </div>
    );
};
