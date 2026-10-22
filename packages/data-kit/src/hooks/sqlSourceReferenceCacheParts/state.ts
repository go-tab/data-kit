import type { SqlSnippetRecord } from '../../core/sqlSource';
import type {
    BasicReferenceData,
    ReferenceData,
} from './normalizers';

// Mutable cache state is grouped here so the public loader module can stay focused
// on fetch flow and cache mutation rules instead of variable declarations.
export const sqlSourceReferenceCacheState = {
    referenceDataCache: null as ReferenceData | null,
    referenceDataPromise: null as Promise<ReferenceData> | null,
    basicReferenceDataCache: null as BasicReferenceData | null,
    basicReferenceDataPromise: null as Promise<BasicReferenceData> | null,
    sqlSnippetSummaryCache: null as SqlSnippetRecord[] | null,
    sqlSnippetSummaryPromise: null as Promise<SqlSnippetRecord[]> | null,
    sqlSnippetDetailByIdCache: new Map<string, SqlSnippetRecord>(),
    sqlSnippetDetailByRouteCache: new Map<string, SqlSnippetRecord>(),
    publicSqlSnippetByRouteCache: new Map<string, SqlSnippetRecord>(),
    publicSqlSnippetByRoutePromise: new Map<string, Promise<SqlSnippetRecord | undefined>>(),
};
