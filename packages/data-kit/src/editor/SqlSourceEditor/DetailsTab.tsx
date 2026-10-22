import { AutoComplete, Card, Input, InputNumber, Select, Tooltip } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import React from 'react';
import type { SqlEditorSnippetOption } from '../SqlEditorTopControls/types';
import { DescriptionField } from '../../description/SqlSourceDescription/DescriptionField';

interface DetailsTabProps {
    availableTopicOptions: Array<{ label: string; value: number }>;
    apiRoute: string;
    cacheTimeMs?: number;
    datasources: Array<{ id: number; name: string }>;
    datasourceId?: number;
    description: string;
    handleMainTableSelect: (value: string) => Promise<void>;
    isZh: boolean;
    kindLabel: string;
    mainTable: string;
    mainTableOptions: SqlEditorSnippetOption[];
    readOnly: boolean;
    routeReadOnly?: boolean;
    routeHint: string;
    routeOptions: SqlEditorSnippetOption[];
    setApiRoute: (value: string) => void;
    setCacheTimeMs: (value: number | undefined) => void;
    setDatasourceId: (value: number | undefined) => void;
    setDescription: (value: string) => void;
    setMainTable: (value: string) => void;
    setSourceName: (value: string) => void;
    setTopicId: (value?: number | null) => void;
    sourceName: string;
    topicId?: number | null;
    variant?: 'drawer' | 'page';
    onRouteSelect: (value: string, option: SqlEditorSnippetOption) => void;
}

const fieldCardStyle: React.CSSProperties = {
    borderRadius: 5,
};

const fieldLabelStyle: React.CSSProperties = {
    fontSize: 12,
    fontWeight: 600,
    color: '#64748b',
    whiteSpace: 'nowrap',
};

const fieldRowStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: '120px minmax(0, 1fr)',
    gap: 12,
    alignItems: 'center',
};

export const DetailsTab: React.FC<DetailsTabProps> = ({
    availableTopicOptions,
    apiRoute,
    cacheTimeMs,
    datasources,
    datasourceId,
    description,
    handleMainTableSelect,
    isZh,
    kindLabel,
    mainTable,
    mainTableOptions,
    readOnly,
    routeReadOnly = false,
    routeHint,
    routeOptions,
    setApiRoute,
    setCacheTimeMs,
    setDatasourceId,
    setDescription,
    setMainTable,
    setSourceName,
    setTopicId,
    sourceName,
    topicId,
    variant = 'drawer',
    onRouteSelect,
}) => {
    const cacheMinutes = cacheTimeMs == null ? undefined : Math.round((cacheTimeMs / 60000) * 100) / 100;
    const fields = (
        <>
            <div style={fieldRowStyle}>
                <span style={fieldLabelStyle}>{isZh ? '组件类型' : 'Component Type'}</span>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>{kindLabel || '--'}</span>
            </div>

            <div style={fieldRowStyle}>
                <span style={fieldLabelStyle}>{isZh ? '数据源' : 'Data Source'}</span>
                <Select
                    size="small"
                    disabled={readOnly}
                    showSearch
                    optionFilterProp="label"
                    value={datasourceId}
                    onChange={setDatasourceId}
                    options={datasources.map((item) => ({ label: item.name, value: item.id }))}
                    placeholder={isZh ? '选择数据源' : 'Select a data source'}
                />
            </div>

            <div style={fieldRowStyle}>
                <span style={fieldLabelStyle}>{isZh ? '数据源名称' : 'Data Source Name'}</span>
                <Input
                    size="small"
                    disabled={readOnly}
                    value={sourceName}
                    onChange={(event) => setSourceName(event.target.value)}
                    placeholder={isZh ? '输入数据源名称' : 'Enter a data source name'}
                />
            </div>

            <div style={fieldRowStyle}>
                <span style={fieldLabelStyle}>{isZh ? 'API 路由' : 'API Route'}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <AutoComplete
                        size="small"
                        disabled={readOnly || routeReadOnly}
                        value={apiRoute}
                        onChange={setApiRoute}
                        onSelect={(value, option) => onRouteSelect(String(value), option as SqlEditorSnippetOption)}
                        options={routeOptions}
                        placeholder={isZh ? '输入或选择已有路由' : 'Type or select an existing route'}
                        filterOption={(inputValue, option) => String(option?.value).toUpperCase().includes(inputValue.toUpperCase())}
                        style={{ width: '100%' }}
                    />
                    <Tooltip placement="topLeft" title={routeHint}>
                        <InfoCircleOutlined style={{ color: '#8c8c8c', cursor: 'help', flexShrink: 0 }} />
                    </Tooltip>
                </div>
            </div>

            <div style={fieldRowStyle}>
                <span style={fieldLabelStyle}>{isZh ? '页面主题' : 'Page Topic'}</span>
                <Select
                    allowClear
                    size="small"
                    disabled={readOnly}
                    showSearch
                    optionFilterProp="label"
                    value={topicId ?? undefined}
                    onChange={(value) => setTopicId(value ?? null)}
                    options={availableTopicOptions}
                    placeholder={isZh ? '编辑或下拉选择页面主题' : 'Edit or choose page topic'}
                />
            </div>

            <div style={fieldRowStyle}>
                <span style={fieldLabelStyle}>{isZh ? '主要表' : 'Main Table'}</span>
                <AutoComplete
                    disabled={readOnly}
                    value={mainTable}
                    onChange={setMainTable}
                    onSelect={handleMainTableSelect}
                    options={mainTableOptions}
                    placeholder={isZh ? '支持编辑和下拉搜索' : 'Type or search main table'}
                >
                    <Input size="small" />
                </AutoComplete>
            </div>

            <div style={fieldRowStyle}>
                <span style={fieldLabelStyle}>{isZh ? '缓存时间' : 'Cache TTL'}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <InputNumber
                        size="small"
                        min={0}
                        precision={1}
                        disabled={readOnly}
                        value={cacheMinutes}
                        onChange={(value) => {
                            if (value == null) {
                                setCacheTimeMs(undefined);
                                return;
                            }
                            setCacheTimeMs(Math.max(0, Math.round(Number(value) * 60000)));
                        }}
                        addonAfter={isZh ? '分钟' : 'min'}
                        placeholder={isZh ? '默认 5 分钟' : 'Default 5 min'}
                        style={{ width: 180 }}
                    />
                    <span style={{ fontSize: 12, color: '#94a3b8' }}>{isZh ? '0 表示不缓存' : '0 disables cache'}</span>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '120px minmax(0, 1fr)', gap: 12, alignItems: 'start' }}>
                <span style={fieldLabelStyle}>{isZh ? '说明' : 'Description'}</span>
                <div style={{ minWidth: 0 }}>
                    <DescriptionField
                        value={description}
                        onChange={setDescription}
                        placeholder={isZh ? '点击编辑说明' : 'Click to edit description'}
                        readOnly={readOnly}
                    />
                </div>
            </div>
        </>
    );

    return (
        <div
            style={{
                padding: 16,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                background: '#fff',
                overflow: 'auto',
                minHeight: 0,
            }}
        >
            {variant === 'page' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#334155' }}>{isZh ? '详情与设置' : 'Details'}</div>
                    {fields}
                </div>
            ) : (
                <Card
                    size="small"
                    title={isZh ? '详情信息' : 'Details'}
                    style={fieldCardStyle}
                    styles={{ body: { display: 'flex', flexDirection: 'column', gap: 12 } }}
                >
                    {fields}
                </Card>
            )}
        </div>
    );
};
