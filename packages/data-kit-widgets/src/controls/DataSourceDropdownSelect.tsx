import React from 'react';
import { SqlSelect, type SqlSnippetBinding, type SqlSourceMeta } from '@go-table/data-kit';

type SqlSelectComponentProps = React.ComponentProps<typeof SqlSelect>;

export interface DataSourceDropdownSelectProps {
    allowedValues?: string[];
    defaultSearchQuery?: string;
    defaultSql?: string;
    defaultValue?: string;
    disabled?: boolean;
    meta?: SqlSourceMeta;
    onChange?: SqlSelectComponentProps['onChange'];
    optionRender?: SqlSelectComponentProps['optionRender'];
    params?: Record<string, any>;
    placeholder?: string;
    popupMatchSelectWidth?: SqlSelectComponentProps['popupMatchSelectWidth'];
    sqlBinding?: SqlSnippetBinding;
    style?: React.CSSProperties;
    syncBoardParams?: boolean;
    value?: SqlSelectComponentProps['value'];
}

export const DataSourceDropdownSelect: React.FC<DataSourceDropdownSelectProps> = ({
    allowedValues,
    defaultSearchQuery,
    defaultSql,
    defaultValue,
    disabled,
    meta,
    onChange,
    optionRender,
    params,
    placeholder,
    popupMatchSelectWidth,
    sqlBinding,
    style,
    syncBoardParams = false,
    value,
}) => {
    const normalizedAllowedValues = React.useMemo(
        () => (Array.isArray(allowedValues) ? new Set(allowedValues.map((item) => String(item))) : undefined),
        [allowedValues],
    );

    const optionFilter = React.useCallback(
        (option: { value: unknown }) =>
            normalizedAllowedValues ? normalizedAllowedValues.has(String(option.value ?? '')) : true,
        [normalizedAllowedValues],
    );

    return (
        <SqlSelect
            defaultMeta={meta}
            defaultSearchQuery={defaultSearchQuery}
            defaultSql={defaultSql}
            defaultValue={defaultValue}
            disabled={disabled}
            onChange={onChange}
            optionFilter={normalizedAllowedValues ? optionFilter : undefined}
            optionRender={optionRender}
            params={params}
            placeholder={placeholder}
            popupMatchSelectWidth={popupMatchSelectWidth}
            sqlBinding={sqlBinding}
            style={style}
            syncBoardParams={syncBoardParams}
            value={value}
        />
    );
};
