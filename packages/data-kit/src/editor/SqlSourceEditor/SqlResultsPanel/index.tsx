import React from 'react';
import { Button, ConfigProvider, Space, Tabs, Tooltip } from 'antd';
import { CopyOutlined, FullscreenOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useDataSourceAppMessage } from '../../../adapters';
import { buildOrderedJsonData, buildSqlTableData } from '../resultData';
import { SQL_RESULTS_THEME, buildTableCopyText, copyTextToClipboard, getCopyPayloadByTab, selectNodeContents } from './helpers';
import { ResultPreviewModal } from './ResultPreviewModal';
import { buildSqlResultsTabItems } from './tabItems';
import type { SqlResultsPaneRefs, SqlResultsPanelProps } from './types';

export const SqlResultsPanel: React.FC<SqlResultsPanelProps> = ({
    result,
    columnOrder,
    columns,
    activeTab,
    setActiveTab,
    runError,
    runErrorDetails,
    executionTime,
    datasourceId,
}) => {
    const { t, i18n } = useTranslation();
    const message = useDataSourceAppMessage();
    const isZh = i18n.resolvedLanguage?.startsWith('zh') ?? true;
    const paneRefs = React.useRef<SqlResultsPaneRefs>({});
    const [previewMode, setPreviewMode] = React.useState<'table' | 'json' | null>(null);
    const hasTableData = result.length > 0 || columns.length > 0;
    const tableData = React.useMemo(() => buildSqlTableData(result), [result]);
    const orderedJsonData = React.useMemo(() => buildOrderedJsonData(result, columnOrder), [columnOrder, result]);
    const tableCopyText = React.useMemo(() => buildTableCopyText(columns, result), [columns, result]);
    const jsonCopyText = React.useMemo(() => JSON.stringify(orderedJsonData, null, 2), [orderedJsonData]);
    const tableCountText = String(result.length);
    const copyPayload = React.useMemo(
        () =>
            getCopyPayloadByTab(activeTab, {
                tableCopyText,
                jsonCopyText,
            }),
        [activeTab, jsonCopyText, tableCopyText],
    );

    const focusResultPane = React.useCallback((tab: 'table' | 'json') => {
        paneRefs.current[tab]?.focus({ preventScroll: true });
    }, []);

    const handlePaneKeyDown = React.useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
        if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'a') {
            return;
        }

        event.preventDefault();
        selectNodeContents(event.currentTarget);
    }, []);

    const handleCopy = React.useCallback(async () => {
        if (!copyPayload.trim()) {
            message.warning(isZh ? '当前没有可复制的内容' : 'Nothing to copy');
            return;
        }

        try {
            await copyTextToClipboard(copyPayload);
            message.success(isZh ? '已复制全部内容' : 'Copied all content');
        } catch (error) {
            console.error('Failed to copy SQL result content:', error);
            message.error(isZh ? '复制失败' : 'Copy failed');
        }
    }, [copyPayload, isZh, message]);

    const handleOpenPreview = React.useCallback(() => {
        if (activeTab === 'table' || activeTab === 'json') {
            setPreviewMode(activeTab);
        }
    }, [activeTab]);

    const handleClosePreview = React.useCallback(() => {
        setPreviewMode(null);
    }, []);

    const tabItems = React.useMemo(
        () =>
            buildSqlResultsTabItems({
                activeTab,
                columns,
                datasourceId,
                executionTime,
                focusResultPane,
                handlePaneKeyDown,
                hasTableData,
                labels: {
                    executionInfo: t('indicator.execution_info'),
                    noData: t('indicator.no_data'),
                    resultJson: t('indicator.result_json'),
                    resultTable: t('indicator.result_table'),
                },
                orderedJsonData,
                paneRefs,
                result,
                runError,
                runErrorDetails,
                tableCountText,
                tableData,
            }),
        [
            activeTab,
            columns,
            datasourceId,
            executionTime,
            focusResultPane,
            handlePaneKeyDown,
            hasTableData,
            orderedJsonData,
            result,
            runError,
            runErrorDetails,
            t,
            tableCountText,
            tableData,
        ],
    );

    const extraActions =
        activeTab === 'info' ? null : (
            <Space size={8}>
                {activeTab === 'table' || activeTab === 'json' ? (
                    <Tooltip
                        title={isZh ? '放大查看' : 'Expand'}
                        placement="topRight"
                        mouseEnterDelay={0.3}
                        trigger={['hover', 'focus']}
                    >
                        <Button
                            size="small"
                            icon={<FullscreenOutlined />}
                            onClick={handleOpenPreview}
                            aria-label={isZh ? '放大查看' : 'Expand'}
                        />
                    </Tooltip>
                ) : null}
                <Tooltip
                    title={isZh ? '复制全部' : 'Copy All'}
                    placement="topRight"
                    mouseEnterDelay={0.3}
                    trigger={['hover', 'focus']}
                >
                    <Button
                        className="sql-editor-results-copy-btn"
                        style={{ flexShrink: 0 }}
                        size="small"
                        icon={<CopyOutlined />}
                        onClick={() => void handleCopy()}
                        aria-label={isZh ? '复制全部' : 'Copy All'}
                    />
                </Tooltip>
            </Space>
        );

    return (
        <div className="sql-editor-results-panel">
            <ConfigProvider theme={SQL_RESULTS_THEME}>
                <Tabs
                    className="sql-editor-results-tabs"
                    activeKey={activeTab}
                    animated={false}
                    classNames={{
                        content: 'sql-editor-results-tabs__content',
                        header: 'sql-editor-results-tabs__header',
                    }}
                    onChange={(key) => setActiveTab(key as SqlResultsPanelProps['activeTab'])}
                    size="small"
                    styles={{
                        content: {
                            height: '100%',
                            minHeight: 0,
                        },
                        header: {
                            background: 'linear-gradient(180deg, #f8fbff 0%, #fdfefe 100%)',
                            borderBottom: '1px solid #e4ebf4',
                            minWidth: 0,
                        },
                        indicator: {
                            background: 'var(--app-ui-accent, #0e837a)',
                            borderRadius: '999px 999px 0 0',
                            height: 3,
                        },
                        root: {
                            height: '100%',
                            minHeight: 0,
                        },
                    }}
                    tabBarExtraContent={extraActions}
                    items={tabItems}
                />
            </ConfigProvider>
            <ResultPreviewModal
                open={previewMode !== null}
                mode={previewMode}
                onClose={handleClosePreview}
                isZh={isZh}
                columns={columns}
                tableData={tableData}
                orderedJsonData={orderedJsonData}
            />
        </div>
    );
};
