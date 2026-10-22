import React from 'react';
import { Alert, Space, Typography } from 'antd';
import type { SqlSourceKind } from '../../../core/sqlSource';
import { CHART_TEMPLATE_NOTES } from '../configTemplates';

const renderDocLinks = (links: Array<{ href: string; label: string }>) => (
    <Space wrap size={[8, 8]}>
        {links.map((link) => (
            <Typography.Link key={link.href} href={link.href} target="_blank" rel="noreferrer">
                {link.label}
            </Typography.Link>
        ))}
    </Space>
);

export const buildCategoryAlert = (selectedCategory: SqlSourceKind) => {
    if (selectedCategory === 'indicator') {
        return (
            <Alert
                type="info"
                showIcon
                title="指标卡最容易混淆的是标题优先级"
                description={
                    <Space orientation="vertical" size={6}>
                        <span>运行时优先级是 `title &gt; titleField &gt; indicator_title &gt; 数据源名称`。</span>
                        <span>如果想保留 SQL 里的 `indicator_title`，请把 `title` 留空字符串，不要写死。</span>
                        <span>`riskField` 默认建议指向 `indicator_risk_level`，`directionField` 默认建议指向 `indicator_direction`。</span>
                        <span>如果要放大主值和单位，请直接配置 `valueFontSize` / `unitFontSize`，数字默认按 px 处理。</span>
                    </Space>
                }
            />
        );
    }

    if (selectedCategory === 'chart') {
        return (
            <Alert
                type="warning"
                showIcon
                title="图表配置提醒"
                description={
                    <Space orientation="vertical" size={6}>
                        {CHART_TEMPLATE_NOTES.map((note) => (
                            <span key={note}>{note}</span>
                        ))}
                        {renderDocLinks([
                            { href: 'https://echarts.apache.org/zh/option.html', label: 'ECharts option 总览' },
                            { href: 'https://echarts.apache.org/handbook/zh/concepts/axis/', label: 'ECharts 坐标轴' },
                        ])}
                    </Space>
                }
            />
        );
    }

    if (selectedCategory === 'table') {
        return (
            <Alert
                type="info"
                showIcon
                title="表格配置以列映射为主"
                description={
                    <Space orientation="vertical" size={6}>
                        <span>`rowKeyField` 对应 Table 的 `rowKey`，`scrollY` 对应 `scroll.y`。</span>
                        <span>当前 columns 只建议放 `key / dataIndex / title / width / align / visible` 这些常用字段。</span>
                        {renderDocLinks([{ href: 'https://ant.design/components/table-cn/', label: 'Ant Design Table API' }])}
                    </Space>
                }
            />
        );
    }

    return (
        <Alert
            type="info"
            showIcon
            title="下拉框配置以字段映射和导出变量为主"
            description={
                <Space orientation="vertical" size={6}>
                    <span>`titleField` / `valueField` 决定选项显示和取值，`exportFields` 决定写回哪些屏幕变量。</span>
                    <span>搜索、宽度、allowClear 这类 Select 行为仍由组件代码控制，不在这里配置。</span>
                    {renderDocLinks([{ href: 'https://ant.design/components/select-cn/', label: 'Ant Design Select API' }])}
                </Space>
            }
        />
    );
};
