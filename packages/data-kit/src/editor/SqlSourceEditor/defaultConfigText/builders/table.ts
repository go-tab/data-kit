import type { SqlSourceColumnConfig, SqlSourceConfigData } from '../../../../core/sqlSource';
import {
    buildCommentBlock,
    buildFallbackColumns,
    deriveExportVariablePrefix,
    DOC_LINKS,
    formatJsonValue,
    sanitizeVariableSegment,
} from '../utils';

export const buildTableConfigText = (
    config: SqlSourceConfigData = {},
    tableColumns?: SqlSourceColumnConfig[],
    sourceKey?: string,
) => {
    const columns =
        Array.isArray(config.columns) && config.columns.length > 0
            ? config.columns
            : buildFallbackColumns(tableColumns);
    // 默认导出变量带数据集前缀（instanceKey 优先，其次从 apiRoute/name 推导），
    // 避免同页多个表格生成同名的 `selected_row_id` 互相顶掉。
    const instanceKeyPrefix = sanitizeVariableSegment(String((config as Record<string, any>).instanceKey ?? ''));
    const exportVariablePrefix = instanceKeyPrefix || deriveExportVariablePrefix(sourceKey);
    const exportFields =
        Array.isArray(config.exportFields) && config.exportFields.length > 0
            ? config.exportFields
            : [
                  {
                      field: columns[0]?.dataIndex || columns[0]?.key || 'id',
                      variableName: exportVariablePrefix
                          ? `${exportVariablePrefix}.selected_row_id`
                          : 'selected_row_id',
                      enabled: true,
                  },
              ];
    const sharedExportFields =
        Array.isArray(config.sharedExportFields) && config.sharedExportFields.length > 0
            ? config.sharedExportFields
            : [];

    return `{
${buildCommentBlock([
    'Table config fields:',
    '1. Top-level table fields are shared semantics preferred by both antd Table and VTable when supported.',
    '2. title / rowKeyField / scrollY / columns are project-level wrapper fields.',
    '3. rowKeyField maps to the unique row key.',
    '4. scrollY controls vertical scrolling height.',
    '5. autoWrapText toggles cell wrapping.',
    '6. widthMode supports standard / adaptive; heightMode supports standard / autoHeight.',
    '7. tableWidth controls the outer table block width; null keeps adaptive width.',
    '8. tableAlign supports left / center / right for the outer table block.',
    '9. tableDefaultRowHeight / tableDefaultHeaderRowHeight tune row heights after wrapping.',
    '10. columns also supports formatter / fieldFormat / emptyText / prefix / suffix / headerWrap / style / headerStyle / cellStyleRules / mergeCell.',
    '11. nested columns / children can be used for multi-level headers.',
    '12. rowStyleRules can highlight an entire row, for example when a row label equals 合计.',
    '13. tableHeaderBgColor / tableBodyBgColor split header and body background colors.',
    '14. cardHeaderBgColor controls the title bar background; transparent is useful when the card sits on a tinted board background.',
    '15. antdTable / vtable are optional renderer-specific override sections.',
    '16. Keep legacy top-level widthMode / heightMode / frozen* fields for backward compatibility; renderer-specific sections may override them.',
    '17. customMerges can describe extra merged body ranges for VTable and Excel export.',
    '18. instanceKey creates a stable ${instanceKey}.selected.* namespace for click export variables.',
    '19. exportConfig lets users enable or rename click export variables in data-kit config.',
    '19.1 exportFields.variableName defaults to `<dataset>.selected_row_id` (dataset = instanceKey or api route tail) so multiple tables on one page never export the same variable name.',
    '20. excel config controls export file name, sheet name, and button label.',
    '21. fullscreen config controls the enlarged table viewer for presentation/review.',
    '22. paramDefaults supplies default para values for this datasource only.',
    '23. paramAliases maps legacy para names to canonical para names, for example { "factory": "factory_code" }.',
    '24. vtable.pagination enables optional VTable pagination; autoFitHeight makes tableHeight/sectionHeight act as max height.',
    '25. cellStyleRules supports eq / neq / gt / lt / gte / lte, useful for marking defective counts or pass rates.',
    `26. Table API reference: ${DOC_LINKS.table}`,
])}
  "title": ${JSON.stringify(config.title ?? '')},
  "rowKeyField": ${JSON.stringify(config.rowKeyField ?? (columns[0]?.key || 'id'))},
  "scrollY": ${JSON.stringify(config.scrollY ?? 260)},
  "autoWrapText": ${JSON.stringify(config.autoWrapText ?? false)},
  "widthMode": ${JSON.stringify(config.widthMode ?? 'standard')},
  "heightMode": ${JSON.stringify(config.heightMode ?? 'standard')},
  "tableWidth": ${formatJsonValue(config.tableWidth ?? null)},
  "tableAlign": ${JSON.stringify(config.tableAlign ?? 'center')},
  "tableHeaderBgColor": ${formatJsonValue((config as Record<string, any>).tableHeaderBgColor ?? '#0070c0')},
  "tableHeaderFontColor": ${formatJsonValue(config.tableHeaderFontColor ?? '#ffffff')},
  "tableBodyBgColor": ${formatJsonValue((config as Record<string, any>).tableBodyBgColor ?? '#ffffff')},
  "tableFontColor": ${formatJsonValue(config.tableFontColor ?? '#1f2937')},
  "cardHeaderBgColor": ${formatJsonValue((config as Record<string, any>).cardHeaderBgColor ?? null)},
  "paramDefaults": ${formatJsonValue(config.paramDefaults ?? {})},
  "paramAliases": ${formatJsonValue(config.paramAliases ?? {})},
  "selectedRowStyle": ${formatJsonValue((config as Record<string, any>).selectedRowStyle ?? {})},
  "instanceKey": ${formatJsonValue((config as Record<string, any>).instanceKey ?? '')},
  "exportConfig": ${formatJsonValue(
      (config as Record<string, any>).exportConfig ?? {
          enableCellField: true,
          enableCellValue: true,
          enableCellRowData: true,
      },
  )},
  "tableDefaultRowHeight": ${JSON.stringify(config.tableDefaultRowHeight ?? 34)},
  "tableDefaultHeaderRowHeight": ${JSON.stringify(config.tableDefaultHeaderRowHeight ?? 38)},
  "columns": ${formatJsonValue(columns)},
  "rowStyleRules": ${formatJsonValue((config as Record<string, any>).rowStyleRules ?? [])},
  "antdTable": ${formatJsonValue((config as Record<string, any>).antdTable ?? {})},
  "vtable": ${formatJsonValue(
      (config as Record<string, any>).vtable ?? {
          pagination: false,
      },
  )},
  "customMerges": ${formatJsonValue((config as Record<string, any>).customMerges ?? [])},
  "excel": ${formatJsonValue(
      (config as Record<string, any>).excel ?? {
          enabled: true,
          fileName: config.title || 'report',
          sheetName: config.title || 'Sheet1',
          buttonText: '导出 Excel',
          exportDisplayValues: true,
      },
  )},
  "exportFields": ${formatJsonValue(exportFields)},
  "sharedExportFields": ${formatJsonValue(sharedExportFields)}
}`;
};
