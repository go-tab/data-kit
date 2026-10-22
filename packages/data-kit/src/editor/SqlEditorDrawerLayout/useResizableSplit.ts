/**
 * 拖拽调节高度逻辑的 Hook，负责处理鼠标拖拽事件，计算并限制面板高度。
 */

import React from 'react';

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const toFiniteHeight = (value: number, fallback: number) => (Number.isFinite(value) ? Math.round(value) : fallback);

interface UseResizableSplitProps {
    defaultResultHeight: number;
    minEditorHeight: number;
    minResultHeight: number;
    open: boolean;
    splitAreaRef: React.RefObject<HTMLDivElement>;
    resizeHandleHeight: number;
}

export const useResizableSplit = ({
    defaultResultHeight,
    minEditorHeight,
    minResultHeight,
    open,
    splitAreaRef,
    resizeHandleHeight,
}: UseResizableSplitProps) => {
    const dragStateRef = React.useRef<{ startHeight: number; startY: number } | null>(null);
    const previousCursorRef = React.useRef('');
    const previousUserSelectRef = React.useRef('');
    const [dragging, setDragging] = React.useState(false);
    const [resultHeight, setResultHeight] = React.useState(defaultResultHeight);

    const clampResultHeight = React.useCallback(
        (nextHeight: number) => {
            const safeNextHeight = toFiniteHeight(nextHeight, defaultResultHeight);
            const containerHeight = splitAreaRef.current?.getBoundingClientRect().height ?? 0;

            if (!Number.isFinite(containerHeight) || containerHeight <= 0) {
                return Math.max(safeNextHeight, minResultHeight);
            }

            const maxHeight = Math.max(
                minResultHeight,
                Math.floor(containerHeight) - minEditorHeight - resizeHandleHeight,
            );

            return clamp(safeNextHeight, minResultHeight, maxHeight);
        },
        [defaultResultHeight, minEditorHeight, minResultHeight, resizeHandleHeight, splitAreaRef],
    );

    // 监听窗口大小改变，重新计算高度限制
    React.useEffect(() => {
        if (!open) {
            return;
        }

        const handleWindowResize = () => {
            setResultHeight((currentHeight) => {
                const nextHeight = clampResultHeight(currentHeight);
                return nextHeight === currentHeight ? currentHeight : nextHeight;
            });
        };

        window.addEventListener('resize', handleWindowResize);
        return () => {
            window.removeEventListener('resize', handleWindowResize);
        };
    }, [clampResultHeight, open]);

    // 监听全局鼠标拖拽事件，动态更新高度
    React.useEffect(() => {
        if (!dragging) {
            return;
        }

        previousCursorRef.current = document.body.style.cursor;
        previousUserSelectRef.current = document.body.style.userSelect;
        document.body.style.cursor = 'row-resize';
        document.body.style.userSelect = 'none';

        const handlePointerMove = (event: PointerEvent) => {
            const dragState = dragStateRef.current;
            if (!dragState) {
                return;
            }

            const deltaY = event.clientY - dragState.startY;
            const nextHeight = dragState.startHeight - deltaY;
            setResultHeight(clampResultHeight(nextHeight));
        };

        const stopDragging = () => {
            dragStateRef.current = null;
            setDragging(false);
            document.body.style.cursor = previousCursorRef.current;
            document.body.style.userSelect = previousUserSelectRef.current;
        };

        window.addEventListener('pointermove', handlePointerMove as any);
        window.addEventListener('pointerup', stopDragging);

        return () => {
            window.removeEventListener('pointermove', handlePointerMove as any);
            window.removeEventListener('pointerup', stopDragging);
            document.body.style.cursor = previousCursorRef.current;
            document.body.style.userSelect = previousUserSelectRef.current;
        };
    }, [clampResultHeight, dragging]);

    const handleResizeStart = (event: React.PointerEvent<HTMLDivElement>) => {
        event.preventDefault();

        dragStateRef.current = {
            startHeight: resultHeight,
            startY: event.clientY,
        };
        setDragging(true);
    };

    const handleResizeReset = () => {
        setResultHeight(clampResultHeight(defaultResultHeight));
    };

    return {
        dragging,
        resultHeight,
        setResultHeight,
        handleResizeStart,
        handleResizeReset,
        clampResultHeight,
    };
};
