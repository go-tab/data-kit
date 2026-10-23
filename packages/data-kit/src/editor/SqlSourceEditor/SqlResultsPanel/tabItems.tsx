import React from 'react';
import { CodeOutlined, InfoCircleOutlined, TableOutlined } from '@ant-design/icons';
import { Table, Tooltip, type TabsProps } from 'antd';
import { SqlExecutionInfo } from './SqlExecutionInfo';
import type { SqlResultsPaneRefs, SqlResultsPanelTabKey } from './types';

interface BuildSqlResultsTabItemsOptions {
    activeTab: SqlResultsPanelTabKey;
    columns: any[];
    datasourceId: number | undefined;
    executionTime: number;
    focusResultPane: (tab: 'table' | 'json') => void;
    handlePaneKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void;
    hasTableData: boolean;
    labels: {
        executionInfo: string;
        noData: string;
        resultJson: string;
        resultTable: string;
    };
    orderedJsonData: any[];
    paneRefs: React.MutableRefObject<SqlResultsPaneRefs>;
    result: any[];
    runError: string | null;
    runErrorDetails: string | null;
    tableCountText: string;
    tableData: any[];
}

const SqlResultsTabLabel: React.FC<{
    active: boolean;
    badge?: string;
    icon: React.ReactNode;
    label: string;
}> = ({ active, badge, icon, label }) => (
    <Tooltip title={label} placement="top" mouseEnterDelay={0.3} trigger={['hover', 'focus']}>
        <span className="sql-editor-results-tab__inner" aria-label={label}>
            <span className="sql-editor-results-tab__icon">{icon}</span>
            {badge ? (
                <span className={active ? 'sql-editor-results-tab__badge sql-editor-results-tab__badge--active' : 'sql-editor-results-tab__badge'}>
                    {badge}
                </span>
            ) : null}
        </span>
    </Tooltip>
);

const buildEmptyState = (runError: string | null, noData: string) => (
    <div
        style={{
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            color: runError ? '#ff4d4f' : '#999',
        }}
    >
        {runError || noData}
    </div>
);

export const buildSqlResultsTabItems = ({
    activeTab,
    columns,
    datasourceId,
    executionTime,
    focusResultPane,
    handlePaneKeyDown,
    hasTableData,
    labels,
    orderedJsonData,
    paneRefs,
    result,
    runError,
    runErrorDetails,
    tableCountText,
    tableData,
}: BuildSqlResultsTabItemsOptions): TabsProps['items'] => [
    {
        key: 'table',
        label: <SqlResultsTabLabel active={activeTab === 'table'} icon={<TableOutlined />} label={labels.resultTable} badge={tableCountText} />,
        children: hasTableData ? (
            <div
                ref={(node) => {
                    paneRefs.current.table = node;
                }}
                className="sql-editor-results-pane sql-editor-results-pane--table"
                tabIndex={0}
                onClick={() => focusResultPane('table')}
                onKeyDown={handlePaneKeyDown}
            >
                <Table
                    className="sql-editor-results-table sql-editor-results-scroll"
                    dataSource={tableData}
                    columns={columns}
                    size="small"
                    scroll={{ x: 'max-content' }}
                    pagination={false}
                    rowKey="__sqlRowKey"
                    bordered
                />
            </div>
        ) : (
            buildEmptyState(runError, labels.noData)
        ),
    },
    {
        key: 'json',
        label: <SqlResultsTabLabel active={activeTab === 'json'} icon={<CodeOutlined />} label={labels.resultJson} />,
        children: (
            <div
                ref={(node) => {
                    paneRefs.current.json = node;
                }}
                className="sql-editor-results-pane"
                tabIndex={0}
                onClick={() => focusResultPane('json')}
                onKeyDown={handlePaneKeyDown}
            >
                <pre className="sql-editor-results-json">{JSON.stringify(orderedJsonData, null, 2)}</pre>
            </div>
        ),
    },
    {
        key: 'info',
        label: <SqlResultsTabLabel active={activeTab === 'info'} icon={<InfoCircleOutlined />} label={labels.executionInfo} />,
        children: (
            <SqlExecutionInfo
                resultCount={result.length}
                runError={runError}
                runErrorDetails={runErrorDetails}
                executionTime={executionTime}
                datasourceId={datasourceId}
            />
        ),
    },
];
