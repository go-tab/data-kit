import type { SqlSourceKind } from '../../../core/sqlSource';
import type { SqlSourceReferenceTemplate } from './types';

export const SQL_SOURCE_DATA_REFERENCE_TEMPLATES: Record<SqlSourceKind, SqlSourceReferenceTemplate[]> = {
    indicator: [
        {
            id: 'indicator-single-row',
            title: '标准单值指标',
            description: '一行结果即可，适合基础指标卡。',
            recommended: true,
            code: `select
  '年度检验放行及时率' as indicator_title,
  98.9 as indicator_value,
  '%' as indicator_unit,
  97.0 as indicator_baseline,
  1.9 as indicator_compare_value,
  'lv3' as indicator_risk_level,
  1 as indicator_direction;`,
        },
        {
            id: 'indicator-compare-items',
            title: 'card-a2 多对比项',
            description: '适合 QM1 这类右侧 compare 列表场景。',
            code: `select
  '年度检验放行及时率' as indicator_title,
  98.9 as indicator_value,
  '%' as indicator_unit,
  'lv3' as indicator_risk_level,
  1 as indicator_direction,
  '[{"label":"同比2025同期","value":"97.6","rate":"1.3"},{"label":"环比上月","value":"98.2","rate":"0.7"},{"label":"对标目标","value":"97.0","rate":"1.9"}]' as indicator_compare_items_json;`,
        },
        {
            id: 'indicator-params',
            title: '参数占位写法',
            description: '通过 ${para.xxx} 读取筛选条件。',
            code: `select
  indicator_title,
  indicator_value,
  indicator_unit,
  indicator_risk_level,
  indicator_direction
from inspection_indicator_daily
where month_key = '\${para.month_key}'
  and factory_code = '\${para.factory_code}';`,
        },
    ],
    chart: [
        {
            id: 'chart-monthly-trend',
            title: '月度趋势图',
            description: '常用折线图数据结构，返回横轴字段和多个系列字段。',
            recommended: true,
            code: `select
  month_label,
  inspection_pass_rate,
  inspection_target_rate
from monthly_inspection_summary
where year_key = '\${para.year}'
order by month_label;`,
        },
        {
            id: 'chart-bar-line',
            title: '柱线混合图',
            description: '适合数量 + 达成率组合场景。',
            code: `select
  month_label,
  inspection_batch_count,
  inspection_pass_rate
from monthly_inspection_summary
where factory_code = '\${para.factory_code}'
order by month_label;`,
        },
        {
            id: 'chart-drilldown',
            title: '带筛选参数的图表',
            description: '适合页面级联筛选后的图表查询。',
            code: `select
  week_label,
  defect_rate
from weekly_inspection_trend
where month_key = '\${para.month_key}'
  and material_code = '\${para.material_code}'
order by week_label;`,
        },
    ],
    table: [
        {
            id: 'table-detail-list',
            title: '明细表',
            description: '直接返回列表数据，配合 columns 配置渲染。',
            recommended: true,
            code: `select
  issue_id,
  supplier_name,
  material_name,
  issue_count,
  updated_at
from supplier_issue_detail
where month_key = '\${para.month_key}'
order by updated_at desc;`,
        },
        {
            id: 'table-ranking',
            title: '排行表',
            description: '适合 TopN、问题排行和责任单位对比。',
            code: `select
  row_number() over(order by issue_count desc) as rank_no,
  supplier_name,
  issue_count
from supplier_issue_summary
where factory_code = '\${para.factory_code}';`,
        },
        {
            id: 'table-joined',
            title: '多字段联查',
            description: '适合页面条件较多的明细场景。',
            code: `select
  batch_no,
  supplier_name,
  material_code,
  inspection_result,
  checker_name
from inspection_batch_detail
where month_key = '\${para.month_key}'
  and supplier_code = '\${para.supplier_code}'
  and material_code = '\${para.material_code}';`,
        },
    ],
    select: [
        {
            id: 'select-basic-options',
            title: '基础选项列表',
            description: '返回显示文本字段和值字段即可。',
            recommended: true,
            code: `select
  factory_label,
  factory_code
from dim_factory
where active = 1
order by sort_no;`,
        },
        {
            id: 'select-with-all',
            title: '带“全部”选项',
            description: '最常见的按钮组/下拉框初始化方式。',
            code: `select '全部' as factory_label, 'all' as factory_code
union all
select factory_label, factory_code
from dim_factory
where active = 1
order by factory_code;`,
        },
        {
            id: 'select-cascade',
            title: '级联筛选',
            description: '根据外层参数过滤当前下拉项。',
            code: `select
  material_name,
  material_code
from dim_material
where factory_code = '\${para.factory_code}'
order by material_name;`,
        },
    ],
};
