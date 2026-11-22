import { AutoComplete, Card, Input, InputNumber, Select, theme } from 'antd';
import React from 'react';
import type { SqlEditorSnippetOption } from '../../SqlEditorTopControls/types';
import { DescriptionField } from '../../../description/SqlSourceDescription/DescriptionField';
import { DetailsRouteField } from './DetailsTabRouteField';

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
    /** 接口固定前缀（apiBase + /data/）：与路由标识同框展示，不参与保存 */
    routePrefix: string;
    /** 前缀 + 当前路由标识拼出的完整接口地址 */
    routePreview: string;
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

/** 单个字段：标签在上、控件在下，两列栅格里对齐更稳，控件也能占满整列宽度。 */
const DetailsField: React.FC<{
    children: React.ReactNode;
    hint?: React.ReactNode;
    label: string;
    wide?: boolean;
}> = ({ children, hint, label, wide }) => {
    const { token } = theme.useToken();

    return (
        <div style={{ gridColumn: wide ? '1 / -1' : undefined, minWidth: 0 }}>
            <div
                style={{
                    marginBottom: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    lineHeight: '20px',
                    color: token.colorTextTertiary,
                }}
            >
                {label}
            </div>
            {children}
            {hint ? (
                <div style={{ marginTop: 6, fontSize: 12, lineHeight: '18px', color: token.colorTextQuaternary }}>
                    {hint}
                </div>
            ) : null}
        </div>
    );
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
    routePrefix,
    routePreview,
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
    const { token } = theme.useToken();
    const cacheMinutes = cacheTimeMs == null ? undefined : Math.round((cacheTimeMs / 60000) * 100) / 100;

    const fields = (
        <div
            style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                columnGap: 20,
                rowGap: 14,
                alignItems: 'start',
            }}
        >
            <DetailsField label={isZh ? '组件类型' : 'Component Type'}>
                <span style={{ fontSize: 13, fontWeight: 600, lineHeight: '24px', color: token.colorText }}>
                    {kindLabel || '--'}
                </span>
            </DetailsField>

            <DetailsField label={isZh ? '数据源' : 'Data Source'}>
                <Select
                    size="small"
                    disabled={readOnly}
                    showSearch
                    optionFilterProp="label"
                    value={datasourceId}
                    onChange={setDatasourceId}
                    options={datasources.map((item) => ({ label: item.name, value: item.id }))}
                    placeholder={isZh ? '选择数据源' : 'Select a data source'}
                    style={{ width: '100%' }}
                />
            </DetailsField>

            <DetailsField label={isZh ? '数据源名称' : 'Data Source Name'}>
                <Input
                    size="small"
                    disabled={readOnly}
                    value={sourceName}
                    onChange={(event) => setSourceName(event.target.value)}
                    placeholder={isZh ? '输入数据源名称' : 'Enter a data source name'}
                />
            </DetailsField>

            <DetailsField label={isZh ? '页面主题' : 'Page Topic'}>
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
                    style={{ width: '100%' }}
                />
            </DetailsField>

            <DetailsField label={isZh ? '主要表' : 'Main Table'}>
                <AutoComplete
                    disabled={readOnly}
                    value={mainTable}
                    onChange={setMainTable}
                    onSelect={handleMainTableSelect}
                    options={mainTableOptions}
                    placeholder={isZh ? '支持编辑和下拉搜索' : 'Type or search main table'}
                    style={{ width: '100%' }}
                >
                    <Input size="small" />
                </AutoComplete>
            </DetailsField>

            <DetailsField hint={isZh ? '0 表示不缓存' : '0 disables cache'} label={isZh ? '缓存时间' : 'Cache TTL'}>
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
                    style={{ width: '100%' }}
                />
            </DetailsField>

            <DetailsField label={isZh ? 'API 路由' : 'API Route'} wide>
                <DetailsRouteField
                    apiRoute={apiRoute}
                    disabled={readOnly || routeReadOnly}
                    isZh={isZh}
                    routeHint={routeHint}
                    routeOptions={routeOptions}
                    routePrefix={routePrefix}
                    routePreview={routePreview}
                    setApiRoute={setApiRoute}
                    onRouteSelect={onRouteSelect}
                />
            </DetailsField>

            <DetailsField label={isZh ? '说明' : 'Description'} wide>
                <DescriptionField
                    value={description}
                    onChange={setDescription}
                    placeholder={isZh ? '点击编辑说明' : 'Click to edit description'}
                    readOnly={readOnly}
                />
            </DetailsField>
        </div>
    );

    return (
        <div
            style={{
                padding: 16,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                background: token.colorBgContainer,
                overflow: 'auto',
                minHeight: 0,
            }}
        >
            {variant === 'page' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: token.colorText }}>
                        {isZh ? '详情与设置' : 'Details'}
                    </div>
                    {fields}
                </div>
            ) : (
                <Card
                    size="small"
                    title={isZh ? '详情信息' : 'Details'}
                    style={{ borderRadius: 5 }}
                    styles={{ body: { display: 'flex', flexDirection: 'column' } }}
                >
                    {fields}
                </Card>
            )}
        </div>
    );
};
