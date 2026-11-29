import React from 'react';
import { SqlButtonSelect, type SqlSnippetBinding, type SqlSourceMeta } from '@go-table/data-kit';

type SqlButtonSelectComponentProps = React.ComponentProps<typeof SqlButtonSelect>;

export interface DataSourceButtonSelectProps {
    autoSelectFirst?: boolean;
    allowedValues?: string[];
    binding: SqlSnippetBinding;
    buttonMinWidth?: number;
    defaultValue?: string;
    disabled?: boolean;
    fullWidth?: boolean;
    layout?: SqlButtonSelectComponentProps['layout'];
    meta: SqlSourceMeta;
    onChange: (value: string) => void;
    params?: Record<string, any>;
    sql?: string;
    style?: React.CSSProperties;
    syncBoardParams?: boolean;
    tone?: SqlButtonSelectComponentProps['tone'];
    value?: string;
}

export const DataSourceButtonSelect: React.FC<DataSourceButtonSelectProps> = ({
    autoSelectFirst,
    allowedValues,
    binding,
    buttonMinWidth,
    defaultValue,
    disabled,
    fullWidth,
    layout,
    meta,
    onChange,
    params,
    sql,
    style,
    syncBoardParams = false,
    tone,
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
        <SqlButtonSelect
            autoSelectFirst={autoSelectFirst}
            buttonMinWidth={buttonMinWidth}
            defaultMeta={meta}
            defaultSql={sql}
            defaultValue={defaultValue}
            disabled={disabled}
            fullWidth={fullWidth}
            layout={layout}
            onChange={(nextValue) => onChange(nextValue)}
            optionFilter={normalizedAllowedValues ? optionFilter : undefined}
            params={params}
            sqlBinding={binding}
            style={style}
            syncBoardParams={syncBoardParams}
            tone={tone}
            value={value}
        />
    );
};
