import React from 'react';
import { normalizeApiRoute, type SqlSnippetRecord } from '../../../core/sqlSource';
import { loadSqlSnippetById } from '../../../hooks/sqlSourceReferenceCache';
import { toOptionalNumber } from '../../SqlEditorTopControls/snippetOptions';

interface UseApplySqlSourceSnippetSelectionProps {
    setApiRoute: (value: string) => void;
    setDatasourceId: (value: number | undefined) => void;
    setDescription: (value: string) => void;
    setMainTable: (value: string) => void;
    setName: (value: string) => void;
    setSql: (value: string) => void;
    setTopicId: (value: number | null) => void;
    updateMeta: (meta: Record<string, any>) => void;
}

export const useApplySqlSourceSnippetSelection = ({
    setApiRoute,
    setDatasourceId,
    setDescription,
    setMainTable,
    setName,
    setSql,
    setTopicId,
    updateMeta,
}: UseApplySqlSourceSnippetSelectionProps) =>
    React.useCallback(
        async (snippet: SqlSnippetRecord) => {
            const nextDatasourceId = toOptionalNumber(snippet.datasource_id);
            const nextTopicId = toOptionalNumber(snippet.topic_id);
            const nextRoute = normalizeApiRoute(snippet.api_route || snippet.binding_key);

            if (snippet.name) {
                setName(snippet.name);
            }
            setDescription(snippet.description || '');
            setMainTable(snippet.main_table || '');
            if (nextDatasourceId) {
                setDatasourceId(nextDatasourceId);
            }
            setTopicId(nextTopicId ?? null);
            setApiRoute(nextRoute);

            if (!snippet.id) {
                return;
            }

            const detail = await loadSqlSnippetById(snippet.id);
            if (!detail) {
                return;
            }
            if (detail.sql_text) {
                setSql(detail.sql_text);
            }
            if (detail.meta && typeof detail.meta !== 'string') {
                updateMeta(detail.meta);
            }
        },
        [setApiRoute, setDatasourceId, setDescription, setMainTable, setName, setSql, setTopicId, updateMeta],
    );
