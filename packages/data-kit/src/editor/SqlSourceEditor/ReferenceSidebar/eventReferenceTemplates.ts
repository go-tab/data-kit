import type { SqlSourceKind } from '../../../core/sqlSource';
import type { SqlSourceReferenceTemplate } from './types';

export const SQL_SOURCE_EVENT_REFERENCE_TEMPLATES: Record<SqlSourceKind, SqlSourceReferenceTemplate[]> = {
    indicator: [
        {
            id: 'indicator-click',
            title: '点击指标卡',
            description: '点击卡片时读取当前指标标题和值。',
            recommended: true,
            code: `if (context.phase === 'click') {
  message.info(\`已点击: \${context.payload?.indicator_title || '未命名指标'}\`);
}`,
        },
        {
            id: 'indicator-loaded',
            title: '加载成功提示',
            description: '适合在调试阶段确认是否拿到了数据。',
            code: `if (context.phase === 'dataLoaded') {
  console.log('indicator loaded', context.payload);
}`,
        },
        {
            id: 'indicator-error',
            title: '加载失败提示',
            description: '把运行错误显式提示出来。',
            code: `if (context.phase === 'loadError') {
  message.error(String(context.error || '指标加载失败'));
}`,
        },
    ],
    chart: [
        {
            id: 'chart-click',
            title: '点击图表点位',
            description: '读取 seriesName / name 等点击 payload。',
            recommended: true,
            code: `if (context.phase === 'click') {
  const pointName = context.payload?.name || context.payload?.seriesName || '图表点位';
  message.info(\`已点击: \${pointName}\`);
}`,
        },
        {
            id: 'chart-loaded',
            title: '图表加载完成',
            description: '读取 rows 长度，确认图表数据已返回。',
            code: `if (context.phase === 'dataLoaded') {
  const count = Array.isArray(context.payload?.rows) ? context.payload.rows.length : 0;
  console.log('chart rows', count);
}`,
        },
        {
            id: 'chart-error',
            title: '图表异常兜底',
            description: '图表查询失败时统一报错。',
            code: `if (context.phase === 'loadError') {
  message.error(String(context.error || '图表加载失败'));
}`,
        },
    ],
    table: [
        {
            id: 'table-click',
            title: '点击表格行',
            description: '读取当前行字段，适合联动跳转或提示。',
            recommended: true,
            code: `if (context.phase === 'click') {
  const rowName = context.payload?.supplier_name || context.payload?.id || '当前行';
  message.info(\`已点击: \${rowName}\`);
}`,
        },
        {
            id: 'table-loaded',
            title: '表格加载完成',
            description: '读取 rows 数量，适合调试分页或筛选。',
            code: `if (context.phase === 'dataLoaded') {
  const count = Array.isArray(context.payload?.rows) ? context.payload.rows.length : 0;
  console.log('table rows', count);
}`,
        },
        {
            id: 'table-qm2-style',
            title: '更新 QM2 样式参数',
            description: '通过 board.setParams 动态更新高度、标题字号和颜色等看板参数。',
            code: `if (context.phase === 'click') {
  board.setParams({
    qm2_category_height: 420,
    qm2_category_title_size: 22,
    qm2_category_title_color: '#0a66b8',
    qm2_category_icon_color: '#0b94fb',
  });
  message.success('QM2 样式参数已更新');
}`,
        },
        {
            id: 'table-error',
            title: '表格加载失败',
            description: '统一捕获列表数据异常。',
            code: `if (context.phase === 'loadError') {
  message.error(String(context.error || '表格加载失败'));
}`,
        },
    ],
    select: [
        {
            id: 'select-no-runtime-event',
            title: '当前状态说明',
            description: '当前 select / button-select 组件还没有接入 SQL source event 触发链，所以这里保存脚本后暂时不会执行。',
        },
    ],
};
