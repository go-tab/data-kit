import type { CSSProperties, ReactNode } from 'react';
import type { SqlSnippetBinding, SqlSourceColumnConfig, SqlSourceDraft, SqlSourceMeta } from '@go-table/data-kit';

export interface VTableDataSourceBuildContext {
    datasourceId?: number;
    params: Record<string, any>;
    sourceDraft: SqlSourceDraft;
}

export interface VTableRecordClickPayload<Row extends Record<string, any>> {
    col?: number;
    field?: string;
    row?: number;
    rowData: Row;
    value?: unknown;
}

export interface VTableDataSourceProps<Row extends Record<string, any>> {
    binding?: SqlSnippetBinding;
    buildOption: (rows: Row[], context: VTableDataSourceBuildContext) => Record<string, any>;
    defaultMeta?: SqlSourceMeta;
    defaultSql?: string;
    editorColumns: SqlSourceColumnConfig[];
    loadingOverlayText?: ReactNode;
    onRecordClick?: (record: Row, payload?: VTableRecordClickPayload<Row>) => void;
    onRowsChange?: (rows: Row[]) => void;
    onSourceDraftChange?: (sourceDraft: SqlSourceDraft) => void;
    params?: Record<string, any>;
    preserveManagedParamKeys?: string[];
    style?: CSSProperties;
}
