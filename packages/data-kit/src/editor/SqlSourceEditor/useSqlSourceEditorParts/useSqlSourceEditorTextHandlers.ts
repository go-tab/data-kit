import { useCallback } from 'react';
import { buildConfigText, buildEventText, parseConfigText, validateEventScript } from '../state/metaDraft';
import type { SqlSourceMeta } from '../../../core/sqlSource';
import type { SqlSourceEditorConfig } from '../types';

interface UseSqlSourceEditorTextHandlersOptions {
    editorConfig?: SqlSourceEditorConfig;
    setConfigError: (value: string | null) => void;
    setConfigText: (value: string) => void;
    setEventError: (value: string | null) => void;
    setEventText: (value: string) => void;
    setIsUsingGeneratedDefaultConfig: (value: boolean) => void;
    setMeta: (value: SqlSourceMeta) => void;
    /** 数据源标识（apiRoute 优先，name 兜底），用于推导默认导出变量的数据集前缀 */
    sourceKey?: string;
}

export const useSqlSourceEditorTextHandlers = ({
    editorConfig,
    setConfigError,
    setConfigText,
    setEventError,
    setEventText,
    setIsUsingGeneratedDefaultConfig,
    setMeta,
    sourceKey,
}: UseSqlSourceEditorTextHandlersOptions) => {
    const handleConfigTextChange = useCallback(
        (value: string) => {
            setConfigText(value);
            setIsUsingGeneratedDefaultConfig(false);
            try {
                parseConfigText(value);
                setConfigError(null);
            } catch (error: any) {
                setConfigError(error?.message || 'Invalid config JSON');
            }
        },
        [setConfigError, setConfigText, setIsUsingGeneratedDefaultConfig],
    );

    const handleEventTextChange = useCallback(
        (value: string) => {
            setEventText(value);
            try {
                validateEventScript(value);
                setEventError(null);
            } catch (error: any) {
                setEventError(error?.message || 'Invalid event script');
            }
        },
        [setEventError, setEventText],
    );

    const updateMeta = useCallback(
        (newMeta: SqlSourceMeta) => {
            setMeta(newMeta);
            setConfigText(
                buildConfigText(newMeta, {
                    defaultConfigText: editorConfig?.defaultConfigText,
                    kind: editorConfig?.kind,
                    sourceKey,
                    tableColumns: editorConfig?.tableColumns,
                }),
            );
            setIsUsingGeneratedDefaultConfig(false);
            setEventText(buildEventText(newMeta));
            setConfigError(null);
            setEventError(null);
        },
        [
            editorConfig?.defaultConfigText,
            editorConfig?.kind,
            editorConfig?.tableColumns,
            sourceKey,
            setConfigError,
            setConfigText,
            setEventError,
            setEventText,
            setIsUsingGeneratedDefaultConfig,
            setMeta,
        ],
    );

    return {
        handleConfigTextChange,
        handleEventTextChange,
        updateMeta,
    };
};
