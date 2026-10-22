import { normalizeTextOverflowTooltipConfig } from '../../textOverflowTooltip';
import type React from 'react';

export type VTableTextTooltipState = {
    copyable: boolean;
    copyText: string;
    fadeDuration: number;
    hideDelay: number;
    maxWidth?: number | string;
    placement: NonNullable<ReturnType<typeof normalizeTextOverflowTooltipConfig>>['placement'];
    text: string;
    visible: boolean;
    x: number;
    y: number;
};

const toFiniteNumber = (value: unknown): number | undefined => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
};

export const resolveVTableTooltipPlacementStyle = (
    placement: VTableTextTooltipState['placement'],
    visible: boolean,
): Pick<React.CSSProperties, 'transform'> => {
    if (placement.startsWith('bottom')) {
        return { transform: visible ? 'translate(-50%, 12px)' : 'translate(-50%, 16px)' };
    }
    if (placement === 'left') {
        return { transform: visible ? 'translate(calc(-100% - 12px), -50%)' : 'translate(calc(-100% - 8px), -50%)' };
    }
    if (placement === 'right') {
        return { transform: visible ? 'translate(12px, -50%)' : 'translate(8px, -50%)' };
    }
    return { transform: visible ? 'translate(-50%, calc(-100% - 14px))' : 'translate(-50%, calc(-100% - 8px))' };
};

export const resolveVTableTooltipAnchor = ({
    args,
    containerRect,
    fallbackX,
    fallbackY,
}: {
    args: any;
    containerRect: DOMRect;
    fallbackX: number;
    fallbackY: number;
}) => {
    const rawLeft = toFiniteNumber(args?.cellRange?.left ?? args?.left ?? args?.rect?.left);
    const rawTop = toFiniteNumber(args?.cellRange?.top ?? args?.top ?? args?.rect?.top);
    const rawRight = toFiniteNumber(args?.cellRange?.right ?? args?.rect?.right);
    const rawWidth =
        toFiniteNumber(args?.cellRange?.width ?? args?.width ?? args?.rect?.width) ??
        (rawLeft != null && rawRight != null ? rawRight - rawLeft : undefined);

    const normalizedLeft =
        rawLeft == null ? undefined : rawLeft > containerRect.width + 24 ? rawLeft - containerRect.left : rawLeft;
    const normalizedRight =
        rawRight == null ? undefined : rawRight > containerRect.width + 24 ? rawRight - containerRect.left : rawRight;
    const normalizedTop = rawTop == null ? undefined : rawTop > containerRect.height + 24 ? rawTop - containerRect.top : rawTop;
    const resolvedWidth =
        rawWidth ?? (normalizedLeft != null && normalizedRight != null ? normalizedRight - normalizedLeft : undefined);

    return {
        x:
            normalizedLeft == null
                ? fallbackX
                : Math.min(
                      Math.max(normalizedLeft + (resolvedWidth ?? 0) / 2, 12),
                      Math.max(12, containerRect.width - 12),
                  ),
        y: normalizedTop == null ? fallbackY : Math.max(normalizedTop, 12),
    };
};
