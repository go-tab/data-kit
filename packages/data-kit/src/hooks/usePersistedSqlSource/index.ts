import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { useDataSourceAppMessage } from '../../adapters';
import { classifyLoadError } from '../../core/loadErrorClassification';
import {
    buildDefaultSqlSourceMeta,
    mergeSqlSourceMeta,
    normalizeApiRoute,
    type SqlSnippetBinding,
    type SqlSourceDraft,
    type SqlSourceSaveOptions,
    type SqlSourceMeta,
} from '../../core/sqlSource';
import { loadSqlSourceReferenceData } from '../sqlSourceReferenceCache';
import { bootstrapPersistedSqlSource } from './parts/bootstrap';
import { savePersistedSqlSourceDraft } from './parts/saveDraft';
import type { UsePersistedSqlSourceOptions } from './types';
import { buildDraft, getDefaultDatasourceId } from './utils';

export type { UsePersistedSqlSourceOptions };

// This hook coordinates persisted SQL snippets while delegating async IO details
// to helper modules so the public state flow stays readable.
export const usePersistedSqlSource = ({
    binding,
    defaultSql = '',
    defaultMeta,
    editingEnabled = true,
    kind,
    params,
    snippetId,
}: UsePersistedSqlSourceOptions) => {
    const { t, i18n } = useTranslation();
    const queryClient = useQueryClient();
    const message = useDataSourceAppMessage();
    const isZh = i18n.resolvedLanguage?.startsWith('zh') ?? true;

    const bindingSignature = useMemo(
        () =>
            JSON.stringify({
                apiRoute: normalizeApiRoute(binding?.apiRoute),
                description: binding?.description || '',
                name: binding?.name || '',
                topicId: binding?.topicId ?? null,
            }),
        [binding?.apiRoute, binding?.description, binding?.name, binding?.topicId],
    );

    const stableBinding = useMemo<SqlSnippetBinding | undefined>(
        () =>
            binding
                ? {
                      ...binding,
                      apiRoute: normalizeApiRoute(binding.apiRoute),
                  }
                : undefined,
        [bindingSignature],
    );

    const defaultMetaSignature = useMemo(() => JSON.stringify(defaultMeta || {}), [defaultMeta]);
    const stableDefaultMeta = useMemo<SqlSourceMeta | undefined>(() => defaultMeta, [defaultMetaSignature]);
    const snippetIdKey = snippetId == null || snippetId === '' ? '' : String(snippetId);
    const stableSnippetId = useMemo(() => (snippetIdKey ? snippetIdKey : undefined), [snippetIdKey]);

    const [draft, setDraft] = useState<SqlSourceDraft>(() =>
        buildDraft({ binding: stableBinding, defaultSql, defaultMeta: stableDefaultMeta, kind }),
    );
    const [isInitializing, setIsInitializing] = useState(true);
    const [initializationError, setInitializationError] = useState<unknown>();
    const [datasources, setDatasources] = useState<Array<{ id: number; name: string; type?: string }>>([]);
    const [topicOptions, setTopicOptions] = useState<Array<{ label: string; value: number }>>([]);

    const reportInitializationError = useCallback(
        (error: unknown) => {
            const detail = error instanceof Error ? error.message : JSON.stringify(error || '');
            const classification = classifyLoadError(detail, i18n.resolvedLanguage);
            if (classification) {
                message.error(`${classification.label}：${classification.detail}`);
                return;
            }
            message.error(isZh ? '数据源配置加载失败，请联系管理员检查权限' : 'Failed to load the data source configuration');
        },
        [i18n.resolvedLanguage, isZh, message],
    );

    useEffect(() => {
        let cancelled = false;

        const run = async () => {
            try {
                await bootstrapPersistedSqlSource({
                    defaultMeta: stableDefaultMeta,
                    defaultSql,
                    editingEnabled,
                    kind,
                    setDatasources: (value) => {
                        if (!cancelled) setDatasources(value);
                    },
                    setDraft: (value) => {
                        if (!cancelled) setDraft(value);
                    },
                    setIsInitializing: (value) => {
                        if (!cancelled) setIsInitializing(value);
                    },
                    setInitializationError: (value) => {
                        if (!cancelled) setInitializationError(value);
                    },
                    setTopicOptions: (value) => {
                        if (!cancelled) setTopicOptions(value);
                    },
                    snippetId: stableSnippetId,
                    stableBinding,
                });
            } catch (error) {
                if (!cancelled) reportInitializationError(error);
            }
        };

        void run();
        return () => {
            cancelled = true;
        };
    }, [defaultSql, editingEnabled, kind, reportInitializationError, stableBinding, stableDefaultMeta, stableSnippetId]);

    const setSql = useCallback((sql: string) => {
        setDraft((currentDraft) => ({ ...currentDraft, sql }));
    }, []);

    const setDatasourceId = useCallback((datasourceId?: number) => {
        setDraft((currentDraft) => ({ ...currentDraft, datasourceId }));
    }, []);

    const reloadReferenceData = useCallback(async (force = false) => {
        if (!editingEnabled) {
            return false;
        }
        if (!force) {
            try {
                const referenceData = await loadSqlSourceReferenceData();
                setInitializationError(undefined);
                setDatasources(referenceData.datasources);
                setTopicOptions(referenceData.topicOptions);

                setDraft((currentDraft) => {
                    if (currentDraft.datasourceId) return currentDraft;

                    const fallbackDatasourceId = getDefaultDatasourceId(referenceData.datasources);
                    if (!fallbackDatasourceId) return currentDraft;

                    return {
                        ...currentDraft,
                        datasourceId: fallbackDatasourceId,
                    };
                });
                return true;
            } catch (error) {
                setInitializationError(error);
                reportInitializationError(error);
                return false;
            }
        }
        try {
            await bootstrapPersistedSqlSource({
                defaultMeta: stableDefaultMeta,
                defaultSql,
                editingEnabled,
                force,
                kind,
                setDatasources,
                setDraft,
                setIsInitializing,
                setInitializationError,
                setTopicOptions,
                snippetId: stableSnippetId,
                stableBinding,
            });
            return true;
        } catch (error) {
            reportInitializationError(error);
            return false;
        }
    }, [defaultSql, editingEnabled, kind, reportInitializationError, stableBinding, stableDefaultMeta, stableSnippetId]);

    const saveDraft = useCallback(
        async (nextDraft: SqlSourceDraft, saveOptions?: SqlSourceSaveOptions) =>
            savePersistedSqlSourceDraft({
                binding,
                defaultMeta: stableDefaultMeta,
                draft: nextDraft,
                invalidateQueries: (route) => {
                    queryClient.invalidateQueries({
                        predicate: (query) => {
                            const key = query.queryKey;
                            if (!Array.isArray(key) || (key[0] !== 'sqlSourceRoute' && key[0] !== 'sqlSource')) {
                                return false;
                            }

                            const payload = key[1];
                            if (!payload || typeof payload !== 'object') {
                                return true;
                            }

                            const apiRoute = normalizeApiRoute((payload as Record<string, any>).apiRoute);
                            return !route || apiRoute === normalizeApiRoute(route);
                        },
                    });
                },
                isZh,
                kind,
                message,
                saveOptions,
                setDraft,
                t,
            }),
        [binding, isZh, kind, message, queryClient, stableDefaultMeta, t],
    );

    return {
        draft,
        isInitializing,
        initializationError,
        datasources,
        topicOptions,
        setDraft,
        setSql,
        setDatasourceId,
        saveDraft,
        reloadReferenceData,
    };
};
