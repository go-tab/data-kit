export type SqlResultsPanelTabKey = 'table' | 'json' | 'info';

export type SqlResultsPaneRefs = Partial<Record<'table' | 'json', HTMLDivElement | null>>;

export interface SqlExecutionInfoProps {
    datasourceId: number | undefined;
    executionTime: number;
    resultCount: number;
    runError: string | null;
    runErrorDetails: string | null;
}

export interface SqlResultsPanelProps {
    result: any[];
    columnOrder: string[];
    columns: any[];
    activeTab: SqlResultsPanelTabKey;
    setActiveTab: (tab: SqlResultsPanelTabKey) => void;
    runError: string | null;
    runErrorDetails: string | null;
    executionTime: number;
    datasourceId: number | undefined;
}
