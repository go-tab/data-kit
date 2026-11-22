import React from 'react';
import { normalizeApiRoute, SqlSourceKind, SqlSourceTopicOption, type SqlSnippetRecord } from '../../../core/sqlSource';
import { toOptionalNumber, useSqlEditorSnippetOptions } from '../../SqlEditorTopControls/snippetOptions';
import { buildSqlSourceEditorHeaderMeta } from '../header/headerMeta';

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
    // 接口基址这段是固定前缀：不随数据源保存，只用于把「可编辑的路由标识」补全成真实接口
    const routePrefix = React.useMemo(() => `${routeBase}/`, [routeBase]);
    const normalizedRoute = React.useMemo(() => normalizeApiRoute(apiRoute), [apiRoute]);
    const routePreview = React.useMemo(
        () => (normalizedRoute ? `${routePrefix}${normalizedRoute}` : `${routePrefix}<route>`),
        [normalizedRoute, routePrefix],
    );
    const routeHint = React.useMemo(
        () =>
            isZh
                ? `这里保存的是路由标识，不含接口前缀；前缀 ${routePrefix} 由服务地址决定。完整接口：${routePreview}`
                : `This stores a route key without the endpoint prefix; the "${routePrefix}" prefix comes from the service address. Full endpoint: ${routePreview}`,
        [isZh, routePrefix, routePreview],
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
        routePrefix,
        routePreview,
        saveShortcut,
    };
};
