import {
    parseSqlSourceConfigText,
    type SqlSourceColumnConfig,
    type SqlSourceConfigData,
    type SqlSourceEventConfig,
    type SqlSourceKind,
    type SqlSourceMeta,
} from '../../../core/sqlSource';
import { buildDefaultConfigText } from '../defaultConfigText';

interface BuildConfigTextOptions {
    defaultConfigText?: string;
    kind?: SqlSourceKind;
    /** 数据源标识（apiRoute 优先，name 兜底），用于推导默认导出变量的数据集前缀 */
    sourceKey?: string;
    tableColumns?: SqlSourceColumnConfig[];
}

// Use a custom property to store raw text with comments
export const buildConfigText = (meta: SqlSourceMeta, options: BuildConfigTextOptions = {}) =>
    options.defaultConfigText ||
    buildDefaultConfigText({
        config: meta.config || {},
        kind: options.kind ?? 'indicator',
        sourceKey: options.sourceKey,
        tableColumns: options.tableColumns,
    });

export const buildEventText = (meta: SqlSourceMeta) => meta.event?.script || '';

export const parseConfigText = (configText: string): SqlSourceConfigData => {
    return parseSqlSourceConfigText(configText);
};

export const validateEventScript = (eventText: string) => {
    const script = eventText.trim();
    if (!script) {
        return;
    }

    // Validate syntax only. Runtime executes the same body with (context, message).
    // eslint-disable-next-line no-new-func
    new Function('context', 'message', script);
};

export const buildMetaFromEditor = ({
    currentMeta,
    configText,
    eventText,
}: {
    currentMeta: SqlSourceMeta;
    configText: string;
    eventText: string;
}): SqlSourceMeta => ({
    ...currentMeta,
    config: parseConfigText(configText),
    // We don't store the raw configText in meta here because meta structure is defined by SqlSourceMeta.
    // If we want to persist comments, we would need to add a field like `rawConfig` to SqlSourceMeta.
    // For now, we only parse it to ensure it's valid.
    event: {
        ...(currentMeta.event || {}),
        script: eventText.trim(),
    } as SqlSourceEventConfig,
});
