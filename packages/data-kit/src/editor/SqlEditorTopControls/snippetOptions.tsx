import React, { useMemo } from 'react';
import type { SqlSnippetRecord, SqlSourceTopicOption } from '../../core/sqlSource';
import type { SqlEditorSnippetOption, SqlSnippetFilterState } from './types';

const includesKeyword = (text: unknown, keyword: string) => String(text || '').toLowerCase().includes(keyword);

export const toOptionalNumber = (value: unknown) => {
    if (value === null || value === undefined || value === '') {
        return undefined;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
};

const matchesSnippetFilters = (snippet: SqlSnippetRecord, filters: SqlSnippetFilterState) => {
    if (filters.datasourceId && toOptionalNumber(snippet.datasource_id) !== filters.datasourceId) return false;
    if (filters.topicId && toOptionalNumber(snippet.topic_id) !== filters.topicId) return false;
    if (filters.nameKeyword && !includesKeyword(snippet.name, filters.nameKeyword)) return false;
    if (filters.mainTableKeyword && !includesKeyword(snippet.main_table, filters.mainTableKeyword)) return false;
    if (filters.routeKeyword && !includesKeyword(snippet.api_route, filters.routeKeyword)) return false;
    return true;
};

const buildDualLineOptionLabel = (primary: React.ReactNode, secondary: React.ReactNode) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{primary}</span>
        <span style={{ color: '#999', fontSize: 12, flexShrink: 0 }}>{secondary}</span>
    </div>
);

const buildNameOptionLabel = (snippet: SqlSnippetRecord) =>
    buildDualLineOptionLabel(snippet.name || '-', snippet.api_route || snippet.main_table || '-');

const buildMainTableOptionLabel = (snippet: SqlSnippetRecord) =>
    buildDualLineOptionLabel(snippet.main_table || '-', snippet.name || snippet.api_route || '-');

const buildRouteOptionLabel = (snippet: SqlSnippetRecord) =>
    buildDualLineOptionLabel(snippet.api_route || '-', snippet.name || snippet.main_table || '-');

const buildUniqueOptions = (
    candidates: SqlSnippetRecord[],
    valueSelector: (snippet: SqlSnippetRecord) => string | undefined,
    labelBuilder: (snippet: SqlSnippetRecord) => React.ReactNode,
): SqlEditorSnippetOption[] => {
    const seen = new Set<string>();
    return candidates
        .filter((snippet) => valueSelector(snippet))
        .filter((snippet) => {
            const key = String(valueSelector(snippet));
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        })
        .map((snippet) => ({
            value: String(valueSelector(snippet)),
            label: labelBuilder(snippet),
            snippet,
        }));
};

interface UseSqlEditorSnippetOptionsArgs {
    apiRoute: string;
    datasourceId: number | undefined;
    mainTable: string;
    name: string;
    snippets: SqlSnippetRecord[];
    topicId?: number | null;
    topicOptions: SqlSourceTopicOption[];
}

export const useSqlEditorSnippetOptions = ({
    apiRoute,
    datasourceId,
    mainTable,
    name,
    snippets,
    topicId,
    topicOptions,
}: UseSqlEditorSnippetOptionsArgs) => {
    const normalizedName = name.trim().toLowerCase();
    const normalizedMainTable = mainTable.trim().toLowerCase();
    const normalizedRouteKeyword = apiRoute.trim().toLowerCase();

    const scopedSnippets = useMemo(
        () =>
            snippets.filter((snippet) =>
                matchesSnippetFilters(snippet, {
                    datasourceId,
                    topicId,
                }),
            ),
        [datasourceId, snippets, topicId],
    );

    const nameCandidates = useMemo(
        () =>
            scopedSnippets.filter((snippet) =>
                matchesSnippetFilters(snippet, {
                    mainTableKeyword: normalizedMainTable,
                    routeKeyword: normalizedRouteKeyword,
                }),
            ),
        [normalizedMainTable, normalizedRouteKeyword, scopedSnippets],
    );

    const mainTableCandidates = useMemo(
        () =>
            scopedSnippets.filter((snippet) =>
                matchesSnippetFilters(snippet, {
                    nameKeyword: normalizedName,
                    routeKeyword: normalizedRouteKeyword,
                }),
            ),
        [normalizedName, normalizedRouteKeyword, scopedSnippets],
    );

    const routeCandidates = useMemo(
        () =>
            scopedSnippets.filter((snippet) =>
                matchesSnippetFilters(snippet, {
                    nameKeyword: normalizedName,
                    mainTableKeyword: normalizedMainTable,
                }),
            ),
        [normalizedMainTable, normalizedName, scopedSnippets],
    );

    const availableTopicOptions = useMemo(() => {
        if (!datasourceId) {
            return topicOptions;
        }

        const topicIds = new Set(
            snippets
                .filter((snippet) => toOptionalNumber(snippet.datasource_id) === datasourceId)
                .map((snippet) => toOptionalNumber(snippet.topic_id))
                .filter((value): value is number => value !== undefined),
        );

        if (topicIds.size === 0) {
            return topicOptions;
        }

        return topicOptions.filter((option) => topicIds.has(option.value));
    }, [datasourceId, snippets, topicOptions]);

    const nameOptions = useMemo(
        () => buildUniqueOptions(nameCandidates, (snippet) => snippet.name, buildNameOptionLabel),
        [nameCandidates],
    );

    const mainTableOptions = useMemo(
        () => buildUniqueOptions(mainTableCandidates, (snippet) => snippet.main_table, buildMainTableOptionLabel),
        [mainTableCandidates],
    );

    const routeOptions = useMemo(
        () =>
            routeCandidates.map((snippet) => ({
                value: String(snippet.api_route || ''),
                label: buildRouteOptionLabel(snippet),
                snippet,
            })),
        [routeCandidates],
    );

    return {
        availableTopicOptions,
        mainTableCandidates,
        mainTableOptions,
        nameOptions,
        routeOptions,
    };
};
