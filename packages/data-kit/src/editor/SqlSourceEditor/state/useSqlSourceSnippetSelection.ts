import React from 'react';
import type { SqlSnippetRecord } from '../../../core/sqlSource';
import { loadSqlSourceReferenceData } from '../../../hooks/sqlSourceReferenceCache';
import type { SqlEditorSnippetOption } from '../../SqlEditorTopControls/types';

interface UseSqlSourceSnippetSelectionProps {
    isZh: boolean;
    modal: {
        confirm: (config: {
            title: string;
            content: string;
            onOk: () => void | Promise<void>;
        }) => void;
    };
    onApplySnippetDraft: (snippet: SqlSnippetRecord) => Promise<void>;
    onRouteChange: (value: string) => void;
}

export const useSqlSourceSnippetSelection = ({
    isZh,
    modal,
    onApplySnippetDraft,
    onRouteChange,
}: UseSqlSourceSnippetSelectionProps) => {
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

    const createRouteSelectHandler = React.useCallback(
        () => (value: string, option: SqlEditorSnippetOption) => {
                onRouteChange(value);
                const snippet = option.snippet;
                if (!snippet) {
                    return;
                }

                modal.confirm({
                    title: isZh ? '确认应用缓存配置？' : 'Apply Cached Configuration?',
                    content: isZh
                        ? '将使用缓存中的名称、数据源、页面主题、主要表、说明和 SQL 配置填充当前编辑器。'
                        : 'Apply cached name, datasource, page topic, main table, description, and SQL config to this editor.',
                    onOk: () => onApplySnippetDraft(snippet),
                });
            },
        [isZh, modal, onApplySnippetDraft, onRouteChange],
    );

    return {
        createRouteSelectHandler,
        snippets,
    };
};
