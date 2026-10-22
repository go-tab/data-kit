import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DataSourceAdapters, DataSourceBoardParamSyncOptions } from '../adapters';

export type SelectControlOption = Record<string, any> & {
    data: Record<string, any> & {
        label: string;
        value: any;
    };
    label: string;
    value: any;
};

const FALLBACK_LABEL_FIELDS = ['label', 'name', 'title'];
const FALLBACK_VALUE_FIELDS = ['value', 'code', 'id'];

const toCompareValue = (value: unknown) => String(value ?? '');

export const resolveFieldValue = (row: Record<string, any>, preferredField: string | undefined, fallbacks: string[]) => {
    if (preferredField && row[preferredField] !== undefined) {
        return row[preferredField];
    }

    const fallbackField = fallbacks.find((field) => row[field] !== undefined);
    return fallbackField ? row[fallbackField] : undefined;
};

export const buildSelectControlOptions = (
    rows: Record<string, any>[],
    labelField: string | undefined,
    valueField: string | undefined,
) =>
    rows
        .map((row) => {
            const label = resolveFieldValue(row, labelField, FALLBACK_LABEL_FIELDS);
            const value = resolveFieldValue(row, valueField, FALLBACK_VALUE_FIELDS);

            if (label === undefined || value === undefined) {
                return null;
            }

            return {
                ...row,
                data: {
                    ...row,
                    label: String(label),
                    value,
                },
                label: String(label),
                value,
            } satisfies SelectControlOption;
        })
        .filter((item): item is SelectControlOption => item !== null);

export const applyExportFields = (
    exportFields: Array<{ clearOnMissing?: boolean; enabled?: boolean; field?: string; variableName?: string }> | undefined,
    option: SelectControlOption | undefined,
    adapters?: DataSourceAdapters,
    syncOptions?: DataSourceBoardParamSyncOptions,
) => {
    if (!Array.isArray(exportFields)) {
        return;
    }
    adapters?.boardRuntime.syncParamsByExportFields(exportFields, option?.data, syncOptions);
};

const findOptionByValue = (options: SelectControlOption[], value: unknown) =>
    options.find((option) => toCompareValue(option.value) === toCompareValue(value));

interface UseConfiguredSelectValueOptions {
    autoSelectFirst?: boolean;
    configDefaultValue?: unknown;
    controlledValue?: unknown;
    explicitDefaultValue?: unknown;
    options: SelectControlOption[];
    syncExportFieldsByAdapter?: (
        exportFields: Array<{ clearOnMissing?: boolean; enabled?: boolean; field?: string; variableName?: string }> | undefined,
        option: SelectControlOption | undefined,
    ) => void;
}

export const useConfiguredSelectValue = ({
    autoSelectFirst = false,
    configDefaultValue,
    controlledValue,
    explicitDefaultValue,
    options,
    syncExportFieldsByAdapter,
}: UseConfiguredSelectValueOptions) => {
    const controlled = controlledValue !== undefined;
    const preferredDefaultValue = explicitDefaultValue ?? configDefaultValue;
    const [internalValue, setInternalValue] = useState<unknown>(preferredDefaultValue);
    const [hasResolvedInitialValue, setHasResolvedInitialValue] = useState(false);
    const selectedValue = controlled ? controlledValue : internalValue;

    useEffect(() => {
        if (!controlled && !hasResolvedInitialValue && preferredDefaultValue !== undefined) {
            setInternalValue(preferredDefaultValue);
        }
    }, [controlled, hasResolvedInitialValue, preferredDefaultValue]);

    const selectedOption = useMemo(() => findOptionByValue(options, selectedValue), [options, selectedValue]);

    useEffect(() => {
        if (!controlled || hasResolvedInitialValue) {
            return;
        }

        if (options.length === 0) {
            return;
        }

        setHasResolvedInitialValue(true);
    }, [controlled, hasResolvedInitialValue, options.length]);

    useEffect(() => {
        if (controlled || hasResolvedInitialValue || options.length === 0) {
            return;
        }

        const preferredOption = preferredDefaultValue !== undefined ? findOptionByValue(options, preferredDefaultValue) : undefined;
        if (preferredOption) {
            setInternalValue(preferredOption.value);
            setHasResolvedInitialValue(true);
            return;
        }

        if (autoSelectFirst) {
            setInternalValue(options[0].value);
        }

        setHasResolvedInitialValue(true);
    }, [autoSelectFirst, controlled, hasResolvedInitialValue, options, preferredDefaultValue]);

    const handleValueChange = useCallback(
        (nextValue: unknown) => {
            if (!controlled) {
                setInternalValue(nextValue);
            }
            setHasResolvedInitialValue(true);
        },
        [controlled],
    );

    const exportedStateRef = useRef<string>('');
    const syncExportFields = useCallback(
        (
            exportFields:
                | Array<{ clearOnMissing?: boolean; enabled?: boolean; field?: string; variableName?: string }>
                | undefined,
        ) => {
            if (!hasResolvedInitialValue) {
                return;
            }

            const exportSignature = JSON.stringify(
                (exportFields || []).map((fieldConfig) => ({
                    clearOnMissing: fieldConfig?.clearOnMissing ?? false,
                    enabled: fieldConfig?.enabled ?? false,
                    field: fieldConfig?.field || '',
                    variableName: fieldConfig?.variableName || '',
                })),
            );
            const nextSyncKey = `${selectedOption ? toCompareValue(selectedOption.value) : '__empty__'}::${exportSignature}`;
            if (exportedStateRef.current === nextSyncKey) {
                return;
            }

            syncExportFieldsByAdapter?.(exportFields, selectedOption);
            exportedStateRef.current = nextSyncKey;
        },
        [hasResolvedInitialValue, selectedOption, syncExportFieldsByAdapter],
    );

    return {
        handleValueChange,
        selectedOption,
        selectedValue,
        syncExportFields,
    };
};
