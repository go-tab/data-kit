import React from 'react';
import { App, Card, Segmented, Space, Tag, Typography } from 'antd';
import {
    DataSourceAdaptersProvider,
    buildDefaultSqlSourceMeta,
    type DataSourceAdapterOverrides,
} from '@go-tab/data-kit';
import {
    DataSourceButtonSelect,
    DataSourceDropdownSelect,
    IndicatorDataSource,
    TableDataSource,
} from '@go-tab/data-kit-widgets';
import { mockServices } from './mock';

const { Title, Paragraph, Text } = Typography;

type DemoRow = Record<string, unknown>;

const detailColumns = [
    { title: '日期', dataIndex: 'order_date', key: 'order_date', width: 120 },
    { title: '区域', dataIndex: 'region_label', key: 'region_label', width: 90 },
    { title: '渠道', dataIndex: 'channel_label', key: 'channel_label', width: 110 },
    { title: '门店', dataIndex: 'store', key: 'store' },
    {
        title: '订单数',
        dataIndex: 'orders',
        key: 'orders',
        width: 100,
        align: 'right' as const,
        sorter: (a: DemoRow, b: DemoRow) => Number(a.orders) - Number(b.orders),
    },
    {
        title: '销售额（元）',
        dataIndex: 'amount',
        key: 'amount',
        width: 140,
        align: 'right' as const,
        render: (value: unknown) => Number(value).toLocaleString('zh-CN'),
        sorter: (a: DemoRow, b: DemoRow) => Number(a.amount) - Number(b.amount),
    },
    {
        title: '客单价（元）',
        dataIndex: 'avg_amount',
        key: 'avg_amount',
        width: 130,
        align: 'right' as const,
    },
];

const selectMeta = buildDefaultSqlSourceMeta('select');

function DemoContent() {
    const { message, modal } = App.useApp();
    const [runtimeMode, setRuntimeMode] = React.useState<'release' | 'developer'>('release');
    const [region, setRegion] = React.useState('east');
    const [channel, setChannel] = React.useState<string | undefined>(undefined);

    const params = React.useMemo<Record<string, unknown>>(
        () => ({ region, ...(channel ? { channel } : {}) }),
        [region, channel],
    );

    // adapters 对象必须保持稳定：Provider 的全局兜底在 effect 里登记，
    // 每次渲染换新对象会在清理-重建窗口期让异步取数读到空适配器。
    // 可变状态（参数、运行态）走 ref，渲染时读最新值。
    const paramsRef = React.useRef(params);
    paramsRef.current = params;
    const runtimeModeRef = React.useRef(runtimeMode);
    runtimeModeRef.current = runtimeMode;

    const adapters = React.useMemo<DataSourceAdapterOverrides>(
        () => ({
            app: {
                getMessage: () => message,
                useMessage: () => message,
                useModal: () => modal,
            },
            boardRuntime: {
                boardApi: {
                    getParam: (key) => paramsRef.current[key],
                    getParams: () => ({ ...paramsRef.current }),
                    removeParams: () => {},
                    setParam: () => {},
                    setParams: () => {},
                },
                syncParamsByExportFields: () => {},
                useRegisterManagedParams: (ownerKey) => ownerKey,
                useResolvedParams: (nextParams = {}) => nextParams,
                useRuntimeMode: () => ({
                    editingEnabled: runtimeModeRef.current === 'developer',
                    mode: runtimeModeRef.current === 'developer' ? 'edit' : 'view',
                }),
            },
            services: mockServices,
        }),
        [message, modal],
    );

    return (
        <DataSourceAdaptersProvider adapters={adapters}>
            <div className="demo-page">
                <header className="demo-header">
                    <div>
                        <Title level={3} style={{ marginBottom: 4 }}>
                            @go-tab/data-kit 组件演示
                        </Title>
                        <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                            SQL 片段 → 数据接口 → 界面组件。本页没有后端：所有取数都走内存 mock
                            适配器，组件行为与接真实后端一致。
                        </Paragraph>
                    </div>
                    <Space direction="vertical" align="end" size={4}>
                        <Segmented
                            value={runtimeMode}
                            onChange={(value) => setRuntimeMode(value as 'release' | 'developer')}
                            options={[
                                { label: '浏览模式', value: 'release' },
                                { label: '编辑模式', value: 'developer' },
                            ]}
                        />
                        <Text type="secondary" style={{ fontSize: 12 }}>
                            编辑模式下组件出现编辑入口，可改 SQL 与展示配置
                        </Text>
                    </Space>
                </header>

                <Card size="small" className="demo-section">
                    <div className="demo-section-title">
                        <Text strong>① 选择器</Text>
                        <Text type="secondary">
                            选项来自 SQL 片段（demo/regions、demo/channels），选中值作为参数驱动下方组件
                        </Text>
                    </div>
                    <Space size="large" wrap>
                        <Space>
                            <Text type="secondary">区域</Text>
                            <DataSourceButtonSelect
                                binding={{ name: '区域选项', apiRoute: 'demo/regions' }}
                                meta={selectMeta}
                                value={region}
                                onChange={setRegion}
                            />
                        </Space>
                        <Space>
                            <Text type="secondary">渠道</Text>
                            <DataSourceDropdownSelect
                                sqlBinding={{ name: '渠道选项', apiRoute: 'demo/channels' }}
                                placeholder="全部渠道"
                                style={{ width: 180 }}
                                value={channel}
                                onChange={(value) => setChannel(value as string | undefined)}
                            />
                        </Space>
                        <Tag color="blue">当前参数：{JSON.stringify(params)}</Tag>
                    </Space>
                </Card>

                <div className="demo-section">
                    <div className="demo-section-title">
                        <Text strong>② 指标卡</Text>
                        <Text type="secondary">
                            IndicatorDataSource：字段映射、同比、迷你趋势线全部由片段配置驱动
                        </Text>
                    </div>
                    <div className="demo-kpis">
                        <IndicatorDataSource
                            binding={{ name: '销售额指标', apiRoute: 'demo/kpi-sales' }}
                            params={params}
                        />
                        <IndicatorDataSource
                            binding={{ name: '订单数指标', apiRoute: 'demo/kpi-orders' }}
                            params={params}
                        />
                        <IndicatorDataSource
                            binding={{ name: '客单价指标', apiRoute: 'demo/kpi-aov' }}
                            params={params}
                        />
                    </div>
                </div>

                <div className="demo-section">
                    <div className="demo-section-title">
                        <Text strong>③ 明细表格</Text>
                        <Text type="secondary">
                            TableDataSource：行集来自 demo/sales-detail，列配置可在线覆盖、可导出
                        </Text>
                    </div>
                    <TableDataSource<DemoRow>
                        binding={{ name: '销售明细', apiRoute: 'demo/sales-detail' }}
                        columns={detailColumns}
                        params={params}
                        scroll={{ x: 860 }}
                        pagination={{ pageSize: 8, showSizeChanger: false }}
                    />
                </div>

                <footer className="demo-footer">
                    <Text type="secondary">
                        数据为演示造数。宿主接入指引见 packages/data-kit/docs/host-integration.md，
                        后端契约见 packages/data-kit/docs/data-kit-adapter.openapi.yaml。
                    </Text>
                </footer>
            </div>
        </DataSourceAdaptersProvider>
    );
}

export function DemoPage() {
    return (
        <App>
            <DemoContent />
        </App>
    );
}