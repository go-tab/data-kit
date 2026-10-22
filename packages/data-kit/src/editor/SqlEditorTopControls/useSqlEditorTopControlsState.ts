import React from 'react';
import { useDataSourceAppMessage } from '../../adapters';
import { normalizeApiRoute, type SqlSnippetRecord, type SqlSourceTopicOption } from '../../core/sqlSource';
import { loadSqlSnippetById, loadSqlSourceReferenceData } from '../../hooks/sqlSourceReferenceCache';
import { toOptionalNumber, useSqlEditorSnippetOptions } from './snippetOptions';

interface UseSqlEditorTopControlsStateProps {
    apiRoute: string;
    datasourceId: number | undefined;
    isZh: boolean;
    mainTable: string;
    name: string;
    setApiRoute: (value: string) => void;
    setDatasourceId: (id: number) => void;
    setDescription: (value: string) => void;
    setMainTable: (value: string) => void;
    setMeta?: (value: any) => void;
    setName: (value: string) => void;
    setSql?: (value: string) => void;
    setTopicId: (value?: number | null) => void;
    topicId?: number | null;
    topicOptions: SqlSourceTopicOption[];
}

export const useSqlEditorTopControlsState = ({
    apiRoute,
    datasourceId,
    isZh,
    mainTable,
    name,
    setApiRoute,
    setDatasourceId,
    setDescription,
    setMainTable,
    setMeta,
    setName,
    setSql,
    setTopicId,
    topicId,
    topicOptions,
}: UseSqlEditorTopControlsStateProps) => {
    const message = useDataSourceAppMessage();
    const [snippets, setSnippets] = React.useState<SqlSnippetRecord[]>([]);

    React.useEffect(() => {
        const loadSnippets = async () => {
            try {
                const referenceData = await loadSqlSourceReferenceData();
                setSnippets(referenceData.snippetSummaries || []);
            } catch (error) {
                console.error('Failed to load SQL snippet summaries', error);
            }
        };

        void loadSnippets();
    }, []);

    const { availableTopicOptions, mainTableCandidates, mainTableOptions } = useSqlEditorSnippetOptions({
        apiRoute,
        datasourceId,
        mainTable,
        name,
        snippets,
        topicId,
        topicOptions,
    });

    const applySnippetSelection = React.useCallback(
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

            if (!snippet.id || (!setSql && !setMeta)) {
                return;
            }

            const detail = await loadSqlSnippetById(snippet.id);
            if (!detail) {
                return;
            }
            if (detail.sql_text && setSql) {
                setSql(detail.sql_text);
            }
            if (detail.meta && setMeta) {
                setMeta(detail.meta);
            }
        },
        [setApiRoute, setDatasourceId, setDescription, setMainTable, setMeta, setName, setSql, setTopicId],
    );

    const handleMainTableSelect = React.useCallback(
        async (value: string) => {
            setMainTable(value);
            const matched = mainTableCandidates.filter((snippet) => String(snippet.main_table || '') === value);
            if (matched.length !== 1) {
                return;
            }

            await applySnippetSelection(matched[0]);
            message.success(isZh ? '已根据主要表联动关联字段' : 'Linked fields from the selected main table');
        },
        [applySnippetSelection, isZh, mainTableCandidates, message, setMainTable],
    );

    return {
        availableTopicOptions,
        handleMainTableSelect,
        mainTableOptions,
    };
};
