import {
    getSqlRouteLookupCandidates,
    normalizeApiRoute,
    type SqlSnippetRecord,
    type SqlSourceTopicOption,
} from '../../core/sqlSource';

export interface DatasourceItem {
    id: number;
    name: string;
    type?: string;
}

export interface ReferenceData {
    datasources: DatasourceItem[];
    topicOptions: SqlSourceTopicOption[];
    snippetSummaries: SqlSnippetRecord[];
}

export interface BasicReferenceData {
    datasources: DatasourceItem[];
    topicOptions: SqlSourceTopicOption[];
}

export const normalizeRoute = (route?: string) => normalizeApiRoute(route);

export const toSummaryRecord = (record: SqlSnippetRecord): SqlSnippetRecord => ({
    id: record.id,
    name: record.name,
    datasource_id: record.datasource_id,
    topic_id: record.topic_id,
    main_table: record.main_table,
    binding_key: record.binding_key,
    description: record.description,
    api_route: record.api_route,
});

export const normalizeDatasources = (items: any[]): DatasourceItem[] =>
    (items || []).map((item) => ({
        id: Number(item.id),
        name: item.name,
        type: item.type,
    }));

export const normalizeTopics = (items: any[]): SqlSourceTopicOption[] =>
    (items || [])
        .map((item) => ({
            label: item.name,
            value: Number(item.id),
        }))
        .filter((item) => Number.isFinite(item.value));

export { getSqlRouteLookupCandidates };
