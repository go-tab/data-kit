import React from 'react';
import {
    buildDefaultSqlSourceMeta,
    LazySqlSourceEditor,
    type SqlSourceDraft,
    type SqlSourceTopicOption,
} from '@go-tab/data-kit';
import { buildIndicatorCardConfigText } from './configText';

interface IndicatorSqlEditorProps {
    datasources: Array<{ id: number; name: string }>;
    initialSourceDraft: SqlSourceDraft;
    onClose: () => void;
    onSave: (draft: SqlSourceDraft) => Promise<boolean>;
    params: Record<string, any>;
    topicOptions: SqlSourceTopicOption[];
    visible: boolean;
}

export const IndicatorSqlEditor: React.FC<IndicatorSqlEditorProps> = ({ datasources, initialSourceDraft, onClose, onSave, params, topicOptions, visible }) => {
    const draft = React.useMemo(() => {
        const merged: SqlSourceDraft = {
            ...initialSourceDraft,
            meta: {
                ...buildDefaultSqlSourceMeta('indicator'),
                ...(initialSourceDraft.meta || {}),
            },
        };
        // 保存守卫只落覆盖键，无覆盖时 config_text 为 '{}'；
        // 归一为空文本，让编辑器回到完整注释模板（而不是展示空对象）。
        if (merged.configText?.trim() === '{}') {
            merged.configText = '';
        }
        // 仅 meta 持久化（无 config_text）的历史源：预填新引擎模板，
        // 避免落到旧 indicator 通用模板丢掉 rowFilter/视觉键（不改 resolveConfigText 历史行为）
        if (!merged.configText?.trim() && merged.hasPersistedConfig) {
            merged.configText = buildIndicatorCardConfigText(merged.meta?.config || {});
        }
        return merged;
    }, [initialSourceDraft]);

    return (
        <LazySqlSourceEditor
            visible={visible}
            onClose={onClose}
            onSave={onSave}
            datasources={datasources}
            topicOptions={topicOptions}
            initialSourceDraft={draft}
            params={params}
            editorConfig={{
                kind: 'indicator',
                defaultResultHeight: 260,
                defaultConfigText: buildIndicatorCardConfigText(draft.meta?.config || {}),
            }}
        />
    );
};