import type React from 'react';
import type { SqlSnippetRecord, SqlSourceTopicOption } from '../../core/sqlSource';

export interface SqlEditorTopControlsProps {
    datasourceId: number | undefined;
    setDatasourceId: (id: number) => void;
    params?: Record<string, any>;
    usedParamKeys?: string[];
    name: string;
    setName: (value: string) => void;
    mainTable: string;
    setMainTable: (value: string) => void;
    apiRoute: string;
    setApiRoute: (value: string) => void;
    description: string;
    setDescription: (value: string) => void;
    topicId?: number | null;
    setTopicId: (value?: number | null) => void;
    topicOptions: SqlSourceTopicOption[];
    setSql?: (value: string) => void;
    setMeta?: (value: any) => void;
    readOnly?: boolean;
}

export interface SqlEditorSnippetOption {
    value: string;
    label: React.ReactNode;
    snippet: SqlSnippetRecord;
}

export interface SqlSnippetFilterState {
    datasourceId?: number;
    topicId?: number | null;
    nameKeyword?: string;
    mainTableKeyword?: string;
    routeKeyword?: string;
}
