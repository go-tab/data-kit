import { buildConfigText } from '../state/metaDraft';
import type { SqlSourceDraft } from '../../../core/sqlSource';
import type { SqlSourceEditorConfig } from '../types';

export const resolveConfigText = (draft: SqlSourceDraft, editorConfig?: SqlSourceEditorConfig) => {
    // 数据源标识用于推导默认导出变量的数据集前缀（如 top_supplier_table.selected_row_id）
    const sourceKey = draft.apiRoute || draft.name;

    if (draft.configText?.trim()) {
        return {
            text: draft.configText,
            isGeneratedDefault: false,
        };
    }

    if (draft.hasPersistedConfig) {
        return {
            text: buildConfigText(draft.meta || {}, {
                kind: editorConfig?.kind,
                sourceKey,
                tableColumns: editorConfig?.tableColumns,
            }),
            isGeneratedDefault: false,
        };
    }

    return {
        text: buildConfigText(draft.meta || {}, {
            defaultConfigText: editorConfig?.defaultConfigText,
            kind: editorConfig?.kind,
            sourceKey,
            tableColumns: editorConfig?.tableColumns,
        }),
        isGeneratedDefault: true,
    };
};
