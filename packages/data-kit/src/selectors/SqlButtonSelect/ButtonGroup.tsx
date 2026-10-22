// This presentational layer only renders the button row; selection state and
// data fetching stay in the parent so theme/layout tweaks stay isolated here.
import React from 'react';
import type { SelectControlOption } from '../selectControlRuntime';

interface SqlButtonSelectButtonGroupProps {
    buttonMinWidth: number;
    disabled?: boolean;
    estimatedButtonWidth: number;
    isZh: boolean;
    layout: 'segmented' | 'pill';
    loadError?: string | null;
    loading: boolean;
    onOptionChange: (option: SelectControlOption) => void;
    options: SelectControlOption[];
    selectedIndex: number;
    selectedValue: unknown;
    style?: React.CSSProperties;
    tone: string;
    width: string;
}

export const SqlButtonSelectButtonGroup: React.FC<SqlButtonSelectButtonGroupProps> = ({
    buttonMinWidth,
    disabled = false,
    estimatedButtonWidth,
    isZh,
    layout,
    loadError,
    loading,
    onOptionChange,
    options,
    selectedIndex,
    selectedValue,
    style,
    tone,
    width,
}) => (
    <div
        className={`sql-button-select sql-button-select--${tone} ${layout === 'pill' ? 'sql-button-select--layout-pill' : ''} ${loading ? 'is-loading' : ''} ${loadError ? 'is-error' : ''}`}
        style={layout === 'pill' ? { ...style, width: undefined } : { ...style, width }}
    >
        {options.map((option) => (
            <button
                key={String(option.value)}
                type="button"
                disabled={disabled}
                className={`sql-button-select__item ${layout === 'pill' ? 'sql-button-select__item--pill' : ''} ${selectedValue === option.value ? 'active' : ''}`}
                onClick={() => onOptionChange(option)}
                title={option.label}
                style={
                    layout === 'pill'
                        ? buttonMinWidth > 0
                            ? { minWidth: `${buttonMinWidth}px` }
                            : undefined
                        : { minWidth: `${estimatedButtonWidth}px` }
                }
            >
                <span className="sql-button-select__label">{option.label}</span>
            </button>
        ))}

        {layout !== 'pill' && options.length > 0 ? (
            <div
                className="sql-button-select__thumb"
                style={{
                    width: `calc((100% - 8px) / ${options.length})`,
                    transform: `translateX(calc(${selectedIndex} * 100%))`,
                }}
            />
        ) : null}

        {!loading && options.length === 0 ? (
            <div className="sql-button-select__empty">
                {loadError ? (isZh ? '数据加载失败' : 'Failed to load data') : isZh ? '暂无按钮数据' : 'No options'}
            </div>
        ) : null}
    </div>
);
