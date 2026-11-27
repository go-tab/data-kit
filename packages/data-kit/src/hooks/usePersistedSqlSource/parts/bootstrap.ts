import type {
    SqlSnippetBinding,
    SqlSnippetRecord,
    SqlSourceDraft,
    SqlSourceKind,
    SqlSourceMeta,
} from '../../../core/sqlSource';
import {
    loadSqlSnippetById,
    loadPublicSqlSnippetByRoute,
    loadSqlSnippetSummaries,
    loadSqlSourceBasicReferenceData,
} from '../../sqlSourceReferenceCache';
import { buildDraft, findSnippetForBinding, getDefaultDatasourceId } from '../utils';

interface BootstrapPersistedSqlSourceOptions {
    defaultMeta?: SqlSourceMeta;
    defaultSql?: string;
    editingEnabled: boolean;
    force?: boolean;
    kind?: SqlSourceKind;
    setDatasources: (value: Array<{ id: number; name: string; type?: string }>) => void;
    setDraft: (value: SqlSourceDraft) => void;
    setIsInitializing: (value: boolean) => void;
    setInitializationError: (value: unknown) => void;
    snippetId?: number | string;
    setTopicOptions: (value: Array<{ label: string; value: number }>) => void;
    stableBinding?: SqlSnippetBinding;
}

// Bootstrapping is isolated so the hook body only wires React state to the async flow.
export const bootstrapPersistedSqlSource = async ({
    defaultMeta,
    defaultSql,
    editingEnabled,
    force = false,
    kind,
    setDatasources,
    setDraft,
    setIsInitializing,
    setInitializationError,
    snippetId,
    setTopicOptions,
    stableBinding,
}: BootstrapPersistedSqlSourceOptions) => {
    setIsInitializing(true);
    setInitializationError(undefined);

    try {
        const shouldLoadReferenceData = editingEnabled;
        const basicReferenceData = shouldLoadReferenceData ? await loadSqlSourceBasicReferenceData(force) : undefined;
        const defaultDsId = basicReferenceData ? getDefaultDatasourceId(basicReferenceData.datasources) : undefined;

        setDatasources(basicReferenceData?.datasources || []);
        setTopicOptions(basicReferenceData?.topicOptions || []);

        setDraft(
            buildDraft({
                binding: stableBinding,
                defaultSql,
                defaultMeta,
                kind,
                datasourceId: defaultDsId,
            }),
        );

        const snippet: SqlSnippetRecord | undefined = editingEnabled
            ? await (async () => {
                  if (snippetId != null && snippetId !== '') {
                      // 详情页按 ID 精确加载，并强制取服务端最新内容。
                      return await loadSqlSnippetById(snippetId, true);
                  }
                  const sqlSnippets = await loadSqlSnippetSummaries(force);
                  const summarySnippet = findSnippetForBinding(sqlSnippets || [], stableBinding);
                  return summarySnippet?.id != null ? await loadSqlSnippetById(summarySnippet.id, force) : undefined;
              })()
            : await loadPublicSqlSnippetByRoute(stableBinding?.apiRoute, force);

        setDraft(
            buildDraft({
                binding: stableBinding,
                defaultSql,
                snippet,
                defaultMeta,
                kind,
                datasourceId: snippet?.datasource_id ? Number(snippet.datasource_id) : defaultDsId,
            }),
        );
    } catch (error) {
        // 权限不足、登录失效与网络失败必须显式暴露；静默使用默认 SQL 会让编辑器看起来像正常降级。
        setInitializationError(error);
        throw error;
    } finally {
        setIsInitializing(false);
    }
};
