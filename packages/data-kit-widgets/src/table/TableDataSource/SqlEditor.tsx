import React from 'react';
import type { ColumnsType } from 'antd/es/table';
import {
    buildDefaultSqlSourceMeta,
    LazySqlSourceEditor,
    type SqlSourceDraft,
    type SqlSourceTopicOption,
} from '@go-table/data-kit';
import { buildTableColumnMeta } from './runtime';

interface TableSqlEditorProps {
    columns: ColumnsType<any>;
    datasources: Array<{ id: number; name: string }>;
    initialSourceDraft: SqlSourceDraft;
    onClose: () => void;
    onSave: (draft: SqlSourceDraft) => Promise<boolean>;
    params: Record<string, any>;
    topicOptions: SqlSourceTopicOption[];
    visible: boolean;
}

export const TableSqlEditor: React.FC<TableSqlEditorProps> = ({ columns, datasources, initialSourceDraft, onClose, onSave, params, topicOptions, visible }) => {
    const tableColumns = buildTableColumnMeta(columns);
    const draft = React.useMemo(() => ({
        ...initialSourceDraft,
        meta: {
            ...buildDefaultSqlSourceMeta('table', tableColumns),
            ...(initialSourceDraft.meta || {}),
        },
    }), [initialSourceDraft, tableColumns]);

    return (
        <LazySqlSourceEditor
            visible={visible}
            onClose={onClose}
            onSave={onSave}
            datasources={datasources}
            topicOptions={topicOptions}
            initialSourceDraft={draft}
            params={params}
            editorConfig={{ kind: 'table', defaultResultHeight: 260, tableColumns }}
        />
    );
};
