import { Button, Checkbox, Divider, Input, Space } from 'antd';
import type { FilterDropdownProps } from 'antd/es/table/interface';
import React from 'react';
import { useTranslation } from 'react-i18next';

type TableFilterOption = {
    text?: React.ReactNode;
    value: React.Key;
    children?: TableFilterOption[];
};

const normalizeLabelText = (value: React.ReactNode) =>
    String(value ?? '')
        .trim()
        .toLowerCase();

const flattenOptions = (filters: TableFilterOption[] = [], parentLabel = ''): Array<{ label: string; value: string }> =>
    filters.flatMap((item) => {
        const label = String(item.text ?? item.value);
        const displayLabel = parentLabel ? `${parentLabel} / ${label}` : label;
        if (Array.isArray(item.children) && item.children.length > 0) {
            return flattenOptions(item.children, displayLabel);
        }
        return [{ label: displayLabel, value: String(item.value) }];
    });

const asStringArray = (keys: React.Key[] = []) => keys.map((item) => String(item));

interface ColumnFilterDropdownProps extends Omit<FilterDropdownProps, 'filters'> {
    filters?: TableFilterOption[];
    multiple?: boolean;
}

export const ColumnFilterDropdown: React.FC<ColumnFilterDropdownProps> = ({
    clearFilters,
    close,
    confirm,
    filters,
    multiple = true,
    selectedKeys,
    setSelectedKeys,
}) => {
    const { i18n } = useTranslation();
    const isZh = i18n.resolvedLanguage?.startsWith('zh') ?? true;
    const [keyword, setKeyword] = React.useState('');
    const allOptions = React.useMemo(() => flattenOptions(filters), [filters]);
    const normalizedKeyword = keyword.trim().toLowerCase();
    const visibleOptions = React.useMemo(
        () =>
            normalizedKeyword
                ? allOptions.filter((item) => normalizeLabelText(item.label).includes(normalizedKeyword))
                : allOptions,
        [allOptions, normalizedKeyword],
    );
    const selectedValues = React.useMemo(() => asStringArray(selectedKeys), [selectedKeys]);
    const visibleValues = React.useMemo(() => visibleOptions.map((item) => item.value), [visibleOptions]);

    const setNextSelectedValues = React.useCallback(
        (values: string[]) => {
            setSelectedKeys(multiple ? values : values.slice(-1));
        },
        [multiple, setSelectedKeys],
    );

    const handleSelectAllVisible = React.useCallback(() => {
        setNextSelectedValues(Array.from(new Set([...selectedValues, ...visibleValues])));
    }, [selectedValues, setNextSelectedValues, visibleValues]);

    const handleInvertVisible = React.useCallback(() => {
        const visibleValueSet = new Set(visibleValues);
        const selectedValueSet = new Set(selectedValues);
        const hiddenSelectedValues = selectedValues.filter((value) => !visibleValueSet.has(value));
        const invertedVisibleValues = visibleValues.filter((value) => !selectedValueSet.has(value));
        setNextSelectedValues([...hiddenSelectedValues, ...invertedVisibleValues]);
    }, [selectedValues, setNextSelectedValues, visibleValues]);

    const handleReset = React.useCallback(() => {
        clearFilters?.({ confirm: false });
        setSelectedKeys([]);
    }, [clearFilters, setSelectedKeys]);

    const handleConfirm = React.useCallback(() => {
        confirm();
        close?.();
    }, [close, confirm]);

    return (
        <div className="report-table-filter-dropdown">
            <Input
                allowClear
                className="report-table-filter-dropdown__search"
                placeholder={isZh ? '搜索筛选项' : 'Search filters'}
                size="small"
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
            />
            {multiple ? (
                <Space size={6} className="report-table-filter-dropdown__quick-actions">
                    <Button size="small" onClick={handleSelectAllVisible}>
                        {isZh ? '全选' : 'Select all'}
                    </Button>
                    <Button size="small" onClick={handleInvertVisible}>
                        {isZh ? '反选' : 'Invert'}
                    </Button>
                </Space>
            ) : null}
            <Divider className="report-table-filter-dropdown__divider" />
            <Checkbox.Group
                className="report-table-filter-dropdown__options"
                value={selectedValues}
                options={visibleOptions}
                onChange={(values) => setNextSelectedValues(values.map((value) => String(value)))}
            />
            <Divider className="report-table-filter-dropdown__divider" />
            <Space size={6} className="report-table-filter-dropdown__footer">
                <Button size="small" onClick={handleReset}>
                    {isZh ? '重置' : 'Reset'}
                </Button>
                <Button size="small" type="primary" onClick={handleConfirm}>
                    {isZh ? '确定' : 'OK'}
                </Button>
            </Space>
        </div>
    );
};

export const buildColumnFilterDropdown =
    (filters?: TableFilterOption[], multiple?: boolean) =>
    (dropdownProps: FilterDropdownProps) => (
        <ColumnFilterDropdown {...dropdownProps} filters={filters} multiple={multiple} />
    );
