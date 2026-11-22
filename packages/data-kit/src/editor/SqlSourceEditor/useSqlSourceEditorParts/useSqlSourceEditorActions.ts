import { useCallback, useState } from 'react';
import { buildMetaFromEditor, validateEventScript } from '../state/metaDraft';
import { normalizeApiRoute } from '../../../core/sqlSource';
import type { SqlSourceDraft, SqlSourceMeta, SqlSourceSaveOptions } from '../../../core/sqlSource';
import type { SqlSourceEditorConfig } from '../types';
import type { SqlEditorSqlViewMode } from '../sqlSourceEditorParts/types';
import { useSqlSourceEditorTextHandlers } from './useSqlSourceEditorTextHandlers';

interface UseSqlSourceEditorActionsOptions {
    apiRoute: string;
    cacheTimeMs?: number;
    configText: string;
    datasourceId: number | undefined;
    description: string;
    editorConfig?: SqlSourceEditorConfig;
    eventText: string;
    executeQuery: (sql: string, datasourceId: number, params?: Record<string, any>) => Promise<boolean>;
    initialSourceDraftId: number | undefined;
    isZh: boolean;
    mainTable: string;
    message: {
        error: (...args: any[]) => void;
        success: (...args: any[]) => void;
        warning: (...args: any[]) => void;
    };
    meta: SqlSourceMeta;
    name: string;
    onSave: (draft: SqlSourceDraft, options?: SqlSourceSaveOptions) => Promise<boolean>;
    previewQuery: (sql: string, datasourceId: number, params?: Record<string, any>) => Promise<boolean>;
    revision?: number;
    runtimeParams?: Record<string, any>;
    savedParams?: Record<string, any>;
    setActiveResultTab: (value: 'table' | 'json' | 'info') => void;
    setConfigError: (value: string | null) => void;
    setConfigText: (value: string) => void;
    setEventError: (value: string | null) => void;
    setEventText: (value: string) => void;
    setIsUsingGeneratedDefaultConfig: (value: boolean) => void;
    setMeta: (value: SqlSourceMeta) => void;
    setSqlViewMode: (value: SqlEditorSqlViewMode) => void;
    sql: string;
    t: (key: string) => string;
    topicId: number | null | undefined;
}

// All editor mutations live here so the main hook can focus on state wiring.
export const useSqlSourceEditorActions = ({
    apiRoute,
    cacheTimeMs,
    configText,
    datasourceId,
    description,
    editorConfig,
    eventText,
    executeQuery,
    initialSourceDraftId,
    isZh,
    mainTable,
    message,
    meta,
    name,
    onSave,
    previewQuery,
    revision,
    runtimeParams,
    savedParams,
    setActiveResultTab,
    setConfigError,
    setConfigText,
    setEventError,
    setEventText,
    setIsUsingGeneratedDefaultConfig,
    setMeta,
    setSqlViewMode,
    sql,
    t,
    topicId,
}: UseSqlSourceEditorActionsOptions) => {
    const [lastSaveTime, setLastSaveTime] = useState(0);
    const { handleConfigTextChange, handleEventTextChange, updateMeta } = useSqlSourceEditorTextHandlers({
        editorConfig,
        setConfigError,
        setConfigText,
        setEventError,
        setEventText,
        setIsUsingGeneratedDefaultConfig,
        setMeta,
        sourceKey: apiRoute || name,
    });

    const handleOk = useCallback(async (options?: SqlSourceSaveOptions) => {
        const now = Date.now();
        if (now - lastSaveTime < 1500) {
            message.warning(isZh ? '操作太快了，请稍后再试' : 'Too frequent, please try again later');
            return false;
        }

        if (!sql.trim()) {
            message.error(t('indicator.sql_empty'));
            return false;
        }
        if (!datasourceId) {
            message.error(t('indicator.select_datasource'));
            return false;
        }
        if (!name.trim() || !normalizeApiRoute(apiRoute)) {
            message.error(isZh ? '名称和数据路由不能为空' : 'Name and data route are required');
            return false;
        }

        let nextMeta: SqlSourceMeta;
        try {
            validateEventScript(eventText);
            nextMeta = buildMetaFromEditor({ currentMeta: meta, configText, eventText });
            setConfigError(null);
            setEventError(null);
        } catch (error: any) {
            const errorMessage = error?.message || 'Invalid config';
            if (errorMessage.toLowerCase().includes('unexpected') || errorMessage.toLowerCase().includes('json')) {
                setConfigError(errorMessage);
            } else {
                setEventError(errorMessage);
            }
            message.error(errorMessage);
            return false;
        }

        setMeta(nextMeta);
        setLastSaveTime(now);

        const success = await onSave(
            {
                id: initialSourceDraftId,
                name,
                datasourceId,
                topicId,
                mainTable,
                apiRoute,
                description,
                sql,
                meta: nextMeta,
                configText,
                cacheTimeMs,
                params: savedParams,
                revision,
            },
            options,
        );

        if (success && !options?.createVersion) {
            message.success(isZh ? '保存成功（未创建版本）' : 'Saved (no version created)');
        }

        return success;
    }, [
        apiRoute,
        cacheTimeMs,
        configText,
        datasourceId,
        description,
        eventText,
        initialSourceDraftId,
        isZh,
        lastSaveTime,
        mainTable,
        message,
        meta,
        name,
        onSave,
        revision,
        savedParams,
        setConfigError,
        setEventError,
        setMeta,
        sql,
        t,
        topicId,
    ]);

    const handleRun = useCallback(async () => {
        if (!sql.trim()) return;
        if (!datasourceId) {
            message.error(t('indicator.select_datasource'));
            return;
        }

        const success = await executeQuery(sql, datasourceId, runtimeParams);
        setActiveResultTab(success ? 'table' : 'info');
        // 运行不抢占主编辑区视图:compiledSql 会随 executeQuery 并行更新,
        // 若用户正停留在可执行视图,内容自动同步;停留在模板视图则保持不动。
    }, [datasourceId, executeQuery, message, runtimeParams, setActiveResultTab, sql, t]);

    const handlePreview = useCallback(async () => {
        if (!sql.trim()) return;
        if (!datasourceId) {
            message.error(t('indicator.select_datasource'));
            return;
        }

        // 视图切换必须在请求发出前同步完成:若放在 await 之后,
        // 请求期间用户手动切回模板会被"抢回"可执行视图(表现为切不回去)。
        setSqlViewMode('executable');
        await previewQuery(sql, datasourceId, runtimeParams);
    }, [datasourceId, message, runtimeParams, previewQuery, setSqlViewMode, sql, t]);

    return {
        handleConfigTextChange,
        handleEventTextChange,
        updateMeta,
        handleOk,
        handleRun,
        handlePreview,
    };
};
