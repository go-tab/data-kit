import type { SqlSourceKind } from '../../core/sqlSource';
import {
    CHART_TEMPLATE_NOTES as BASE_CHART_TEMPLATE_NOTES,
    chartAdvancedConfigTemplates,
    chartAdvancedTemplateNotes,
    chartConfigTemplates as baseChartConfigTemplates,
} from './configTemplates/chart';
import { indicatorConfigTemplates } from './configTemplates/indicator';
import { selectConfigTemplates } from './configTemplates/select';
import { tableConfigTemplates } from './configTemplates/table';
import type { SqlSourceConfigTemplate } from './configTemplates/types';

export type { SqlSourceConfigTemplate } from './configTemplates/types';

export const SQL_SOURCE_TEMPLATE_MENU_ITEMS: Array<{ key: SqlSourceKind; label: string }> = [
    { key: 'indicator', label: '指标卡' },
    { key: 'chart', label: '图表' },
    { key: 'table', label: '表格' },
    { key: 'select', label: '下拉框' },
];

export const CHART_TEMPLATE_NOTES = [...BASE_CHART_TEMPLATE_NOTES, ...chartAdvancedTemplateNotes];

/**
 * Keep this file as a thin registry only.
 * Template bodies live in categorized jsonc files under `configTemplates/`
 * so large example payloads no longer crowd the editor runtime file.
 */
export const SQL_SOURCE_TEMPLATES: Record<SqlSourceKind, SqlSourceConfigTemplate[]> = {
    indicator: indicatorConfigTemplates,
    chart: [...baseChartConfigTemplates, ...chartAdvancedConfigTemplates],
    table: tableConfigTemplates,
    select: selectConfigTemplates,
};
