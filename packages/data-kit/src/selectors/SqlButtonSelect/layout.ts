import type { SelectControlOption } from '../selectControlRuntime';

// Button width math is isolated so the select runtime file mostly coordinates
// data loading, editor entry and controlled-value behavior.
export const resolveSqlButtonGroupLayout = ({
    buttonMinWidth,
    fullWidth,
    layout,
    options,
}: {
    buttonMinWidth: number;
    fullWidth: boolean;
    layout: 'segmented' | 'pill';
    options: SelectControlOption[];
}) => {
    const longestLabelLength = options.reduce((max, option) => Math.max(max, option.label.length), 0);
    const estimatedButtonWidth = Math.max(buttonMinWidth, Math.min(300, longestLabelLength * 14 + 28));
    const buttonGroupWidth =
        layout === 'pill'
            ? fullWidth
                ? '100%'
                : 'auto'
            : fullWidth
              ? '100%'
              : `${Math.max(options.length, 1) * estimatedButtonWidth}px`;

    return {
        buttonGroupWidth,
        estimatedButtonWidth,
    };
};
