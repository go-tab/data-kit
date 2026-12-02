import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { DemoPage } from './DemoPage';
import '@go-tab/data-kit/style.css';
import '@go-tab/data-kit-widgets/style.css';
import './demo.css';

// 组件内部文案走 react-i18next，宿主负责提供词典（这里只登记演示用到的键）
void i18n.use(initReactI18next).init({
    lng: 'zh-CN',
    fallbackLng: 'zh-CN',
    interpolation: { escapeValue: false },
    resources: {
        'zh-CN': {
            translation: {
                common: { cancel: '取消', copy: '复制', error: '错误' },
                indicator: {
                    cancel: '取消',
                    datasource_id: '数据源 ID',
                    execution_info: '执行信息',
                    execution_time: '执行耗时',
                    failed: '失败',
                    ms: '毫秒',
                    no_data: '暂无数据',
                    no_data_returned: '查询未返回数据',
                    no_datasource: '未配置数据源',
                    no_sql_returned: '未返回 SQL',
                    preview_failed: '预览失败',
                    query_executed: '查询已执行',
                    refresh_data: '刷新数据',
                    result_json: '结果 JSON',
                    result_table: '结果表格',
                    rows_returned: '返回行数',
                    run_failed: '执行失败',
                    select_datasource: '请选择数据源',
                    sql_empty: 'SQL 为空',
                    sql_params: 'SQL 参数',
                    status: '状态',
                    success: '成功',
                    unknown_error: '未知错误',
                },
            },
        },
    },
});

const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            retry: false,
            refetchOnWindowFocus: false,
        },
    },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <ConfigProvider locale={zhCN}>
            <QueryClientProvider client={queryClient}>
                <DemoPage />
            </QueryClientProvider>
        </ConfigProvider>
    </React.StrictMode>,
);