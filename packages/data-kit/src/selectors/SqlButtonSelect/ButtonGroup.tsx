// This presentational layer only renders the button row; selection state and
// data fetching stay in the parent so theme/layout tweaks stay isolated here.
import { Tag, Tooltip } from 'antd';
import React from 'react';
import { classifyLoadError } from '../../core/loadErrorClassification';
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
    /**
     * 库里没有对应 SQL 片段 —— 这些选项是代码里的内置示例数据。
     * 必须显式标注：否则下拉里的工厂/部门名称会被当成真实主数据去查、去汇报。
     */
    usingDefaultSql?: boolean;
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
    usingDefaultSql = false,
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

        {/*
         * 选项来自代码内置数据而非库里的片段 —— 贴一个可悬停的标记说明来源。
         * 放在按钮条末尾、不参与宽度计算(resolveSqlButtonGroupLayout 只按 options 算宽)，
         * 所以加不加它按钮不会位移。
         */}
        {usingDefaultSql ? (
            <Tooltip
                title={
                    isZh
                        ? '该数据源未在 SQL 片段库里配置，当前显示的是代码内置示例数据，不是真实业务数据'
                        : 'No SQL snippet configured for this binding; showing built-in sample data, not real business data'
                }
            >
                <Tag className="sql-button-select__unconfigured" color="warning">
                    {isZh ? '未配置' : 'Unconfigured'}
                </Tag>
            </Tooltip>
        ) : null}

        {!loading && options.length === 0 ? (
            <div className="sql-button-select__empty">
                {loadError ? classifyLoadError(loadError, isZh ? 'zh' : 'en')?.label : isZh ? '暂无按钮数据' : 'No options'}
            </div>
        ) : null}
    </div>
);
