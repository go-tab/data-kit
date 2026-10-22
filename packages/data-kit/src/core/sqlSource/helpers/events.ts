import type { DataSourceAdapters, DataSourceBoardApi } from '../../../adapters';
import type { SqlSourceEventBoardApi, SqlSourceEventConfig, SqlSourceEventContext } from '../types';

export const renderSqlSourceEventMessage = (template: string | undefined, payload: Record<string, unknown>) => {
    if (!template) {
        return '';
    }
    return template.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_match, path) => {
        const value = String(path)
            .split('.')
            .reduce<unknown>(
                (current, key) =>
                    current && typeof current === 'object' ? (current as Record<string, unknown>)[key] : undefined,
                payload,
            );
        return value === null || value === undefined ? '' : String(value);
    });
};

const buildEventBoardApi = (boardApi: DataSourceBoardApi): SqlSourceEventBoardApi & DataSourceBoardApi => ({
    getParam: (key) => boardApi.getParam(key),
    getParams: () => ({ ...boardApi.getParams() }),
    removeParams: (keys) => boardApi.removeParams(Array.isArray(keys) ? keys : [keys]),
    setParam: (key, value) => boardApi.setParam(key, value),
    setParams: (params) => boardApi.setParams(params),
});

export const runSqlSourceEvent = async (
    eventConfig: SqlSourceEventConfig | undefined,
    context: SqlSourceEventContext,
    adapters?: DataSourceAdapters,
) => {
    if (!eventConfig || !adapters) {
        return;
    }

    const script = eventConfig.script?.trim();
    if (script) {
        const runScript = adapters.app.runSqlSourceEventScript;
        if (!runScript) {
            console.warn(
                'SQL source event script was skipped because app.runSqlSourceEventScript is not configured.',
            );
            return;
        }

        try {
            await Promise.resolve(
                runScript({
                    board: buildEventBoardApi(adapters.boardRuntime.boardApi),
                    context,
                    message: adapters.app.getMessage(),
                    script,
                }),
            );
        } catch (error) {
            console.error('Failed to execute SQL source event script:', error);
        }
        return;
    }

    if (eventConfig.enabled === true && eventConfig.action === 'message' && context.payload) {
        const text = renderSqlSourceEventMessage(eventConfig.message, context.payload);
        if (text) {
            adapters.app.getMessage().info(text);
        }
    }
};
