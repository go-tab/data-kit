import React from 'react';
import { normalizeApiRoute, SqlSourceKind, SqlSourceTopicOption, type SqlSnippetRecord } from '../../core/sqlSource';
import { toOptionalNumber, useSqlEditorSnippetOptions } from '../SqlEditorTopControls/snippetOptions';
import { buildSqlSourceEditorHeaderMeta } from './headerMeta';

const isApplePlatform = () => {
    if (typeof window === 'undefined') {
        return false;
    }

    const navigatorData = window.navigator as Navigator & {
        userAgentData?: {
            platform?: string;
        };
    };
    const platform = navigatorData.userAgentData?.platform || window.navigator.userAgent || '';
    return /Mac|iPhone|iPad|iPod/i.test(platform);
};

interface UseSqlSourceEditorHeaderStateProps {
    apiBase: string;
    apiRoute: string;
    datasourceId?: number;
    isZh: boolean;
    kind: SqlSourceKind;
    mainTable: string;
    metaConfig: Record<string, any> | undefined;
    name: string;
    snippets: SqlSnippetRecord[];
    topicId?: number | null;
    topicOptions: SqlSourceTopicOption[];
}

export const useSqlSourceEditorHeaderState = ({
    apiBase,
    apiRoute,
    datasourceId,
    isZh,
    kind,
    mainTable,
    metaConfig,
    name,
    snippets,
    topicId,
    topicOptions,
}: UseSqlSourceEditorHeaderStateProps) => {
    const saveShortcut = React.useMemo(() => (isApplePlatform() ? 'Cmd+S' : 'Ctrl+S'), []);
    const editShortcut = React.useMemo(() => (isApplePlatform() ? 'Option+E' : 'Alt+Q'), []);
    const routeBase = React.useMemo(() => `${apiBase}/data`, [apiBase]);
    const normalizedRoute = React.useMemo(() => normalizeApiRoute(apiRoute), [apiRoute]);
    const routePreview = React.useMemo(
        () => (normalizedRoute ? `${routeBase}/${normalizedRoute}` : `${routeBase}/<route>`),
        [normalizedRoute, routeBase],
    );
    const routeHint = React.useMemo(
        () =>
            isZh
                ? `这里保存的是路由标识，不是完整后端 URL。实际接口：${routePreview}`
                : `This stores a route key, not a full backend URL. Runtime endpoint: ${routePreview}`,
        [isZh, routePreview],
    );
    const headerMeta = React.useMemo(
        () =>
            buildSqlSourceEditorHeaderMeta({
                kind,
                name,
                apiRoute,
                config: metaConfig,
            }),
        [apiRoute, kind, metaConfig, name],
    );
    const { routeOptions } = useSqlEditorSnippetOptions({
        apiRoute,
        datasourceId,
        mainTable,
        name,
        snippets,
        topicId: toOptionalNumber(topicId),
        topicOptions,
    });

    return {
        editShortcut,
        headerMeta,
        routeHint,
        routeOptions,
        saveShortcut,
    };
};
