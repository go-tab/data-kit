# SqlSource 配置键索引（config key index）

> 目的：查一个键，立刻知道它归哪个引擎、谁消费、什么兼容状态。
> 配置语义分三层：**共享最小语义（顶层）→ 引擎命名空间 → 历史遗留键（读取序兜底）**。
> 类型真源：`packages/data-kit/src/core/sqlSource/types/config.ts`（SqlSourceConfigData）。
> 统一读取序解析器：`packages/data-kit/src/core/sqlSource/helpers/configResolve.ts`。

## 生效规则（先读这个）

1. 持久化两处：`sql_snippets.meta`（结构化）与 `config_text`（编辑器原文）。运行时顶层浅合并，**config_text 最后生效**。
2. 引擎私有键写命名空间（`antdTable.*` / `vtable.*` / `shell.*`），不要往顶层加新引擎键。
3. 标 `@deprecated` 的顶层历史键**仍然生效**（读取序兜底），存量配置零迁移；新配置一律写命名空间。
4. 列配置主键 `columns`；`children` 为历史别名，由 `resolveColumnChildren` 兜底。

## 一、共享最小语义（顶层，跨引擎）

| 键 | 消费点 | 状态 |
|---|---|---|
| `columns` | antd：`TableDataSource/runtime/columnConfig.ts`（applyTableColumnConfig）；VTable/RD 同语义 | 现行 |
| `title` / `emptyText` | antd：`TableDataSource/TableContent.tsx`；图表/指标壳 | 现行 |
| `rowKeyField` | antd：TableContent（行 key，重复值自动追加序号） | 现行 |
| `tableWidth` / `minWidth` / `maxWidth` / `tableAlign` | antd：TableDataSource 外层包裹样式 | 现行 |
| `autoWrapText` | antd：TableContent（列 ellipsis=false + 换行） | 现行 |
| `instanceKey` | 宿主多实例区分（板级状态键） | 现行 |
| `defaultValue` / `paramAliases` / `paramDefaults` | data-kit core：`resolveConfiguredParams`（取数参数结算） | 现行 |
| `autoSelectFirstRow` / `defaultSelectedRow` | 选择器/表格首行选中（宿主消费） | 现行 |
| `exportFields` / `sharedExportFields` / `exportConfig` / `exportCell*VariableName` | antd：TableContent + `rowExport.ts`（行导出/参数导出） | 现行 |
| `rowStyleRules` / `rowStyleRulesOverride` | antd：`runtime/rowStyle.ts`（条件行样式） | 现行 |
| `selectedRowStyle` / `selectedRowStyleOverride` | antd：行选中样式（宿主 CSS 配合） | 现行 |

## 二、antd Table 引擎（TableDataSource）

| 键 | 消费点 | 状态 |
|---|---|---|
| `antdTable.pagination`（pageSize/defaultPageSize/pageSizeOptions/size/hideOnSinglePage/showSizeChanger…） | TableContent `resolvedPagination`。**分页走此通道，组件 pagination prop 优先会挡在线覆盖** | 现行 |
| `antdTable.tableLayout` / `tableSize` / `emptyText` | TableContent | 现行 |
| `excel.enabled` 等 | TableContent（Excel 导出入口，分享禁导出时隐藏） | 现行 |
| `fullscreen.enabled` 等 | TableContent（放大查看） | 现行 |
| `tableFontSize` / `tableFontColor` / `tableHeader*` / `tableBodyBgColor` / `tableHoverBgColor` / `cardHeaderBgColor` | antd 通道字体/着色（TableContent / rowStyle） | 现行 |
| `scrollY` | 表格纵向滚动 | 现行 |
| `tabsVariant` / `tabsCardStyle` | 宿主多页签表壳（go-table1 TableTabsDataSource） | 现行 |
| `tableDefaultRowHeight` / `tableDefaultHeaderRowHeight` | **仅 VTable 消费，antd 通道不读** | VTable-only |

## 三、VTable 引擎（VTableDataSource，退役中，不新增使用）

| 键 | 消费点 | 状态 |
|---|---|---|
| `vtable.widthMode` / `heightMode` / `frozenColCount` / `frozenRowCount` / `rightFrozenColCount` / `bottomFrozenRowCount` / `customMerges` / `pagination.*` / `emptyText` | VTableDataSource | 现行（引擎退役中） |
| 顶层 `widthMode` / `heightMode` / `frozen*` | `resolveVTableLayoutConfig`：vtable.* 优先、顶层兜底。**antd 通道仅消费 widthMode==='adaptive' → tableLayout:'auto'** | @deprecated 兜底 |

## 四、图表引擎（配置驱动图表，宿主 EchartsPhoto 等消费）

| 键 | 说明 | 状态 |
|---|---|---|
| `chartType` / `chartOrientation` / `xField` / `nameField` / `groupByField` / `aggregateField` / `aggregateMethod` / `limit` / `seriesName` / `sortField` / `sortOrder` | 数据形状与聚合 | 现行 |
| `series` / `seriesOption` / `allowSeriesTypeOverride` / `preserveNullValues` / `grid` / `xAxis` / `yAxis` / `legend` / `tooltip` / `textStyle` / `dataZoom` / `applyConfigAfterBuildOption` | ECharts option 透传 | 现行 |
| `chartHeight` / `chartWidth` / `showChartTitle` / `highlight` / `selector` | 图表壳 | 现行 |
| `shell.showExpandButton` / `expandTitle` / `expandedChartHeight` / `downloadImage` / `imageFileName` / `headerPosition` / `headerWidth` / `legendPlacement` | 呈现壳命名空间，`resolveChartShellConfig` 读取序 shell.* → fullscreen.* → 顶层历史键 | 现行 |
| 顶层 `showExpandButton` / `expandTitle` / `expandedChartHeight` / `downloadImage` / `enableImageDownload` / `imageFileName` / `chartHeaderPosition` / `chartHeaderWidth` / `legendPlacement` | 同上兜底；downloadImage 与 enableImageDownload 同义 | @deprecated 兜底 |

## 五、指标引擎（宿主指标卡消费）

| 键 | 状态 |
|---|---|
| `titleField` / `valueField` / `titleParamFields` / `titleParamSeparator` / `indicatorLayout` / `indicatorContentAlign` / `valueFontSize` / `unitFontSize` / `compareItemsField` / `compareItemsShape` / `compareItemsLayout` | 现行 |

## 五之二、IndicatorDataSource 标准指标卡引擎（widgets 包 `src/indicator/`，0.1.14 起）

消费点：`@go-tab/data-kit-widgets/indicator` 的 `IndicatorDataSource`（内部取数 kind=indicator，编辑壳/刷新壳/门控与 TableDataSource 同款）。与宿主 IndicatorCardV2 及其历史配置相互独立；模板见 `buildIndicatorCardConfigText`。

| 键 | 语义 | 状态 |
|---|---|---|
| `rowFilter` | `{field, value}` 多行结果挑行（String 比较）；缺省 rows[0]；未命中显示空态不回退首行 | 现行 |
| `title` / `titleField` / `valueField` / `unitField` / `yoyField` / `trendField` | 字段映射（缺省 indicator_* 系）；标题优先级 title > titleField 列 > 数据源名称 | 现行 |
| `yoyLabel` | 同比文案（缺省「同比」）；yoy 数值渲染 ▲/▼ 百分比，占位值（如 99.99）如实展示 | 现行 |
| `cardBgColor` / `labelColor` / `valueColor` / `unitColor` / `yoyUpColor` / `yoyDownColor` / `sparkColor` | 视觉键，引擎兜底浅色，深色板由 defaultMeta.config 给默认值；支持 CSS 颜色/var(--xxx)；valueColor 传 linear-gradient(...) 渲染渐变文字 | 现行 |
| `labelFontSize` / `valueFontSize` / `unitFontSize` | 字号：数字按 px，也支持 CSS 字符串 | 现行 |
| `sparkWidth` / `sparkHeight` | 迷你趋势线尺寸（缺省 74x26）；trendField 接受数组或 JSON 数组字符串，≥2 个有限数字才渲染（内联 SVG，解析失败不渲染） | 现行 |
| `emptyText` | 空态文案（SQL 空行且无 fallbackRow / rowFilter 未命中） | 现行 |

板级 props（非配置键）：`fallbackRow`（SQL 空行兜底，真实行优先）、`icon`（装饰图标）、`className` / `style`（板级容器装饰；显式 cardBgColor 配置优先于 style.background）。

共享 binding 多卡保存语义（widgets 0.1.15 起）：多张卡共享同一 SQL 片段、各自用 defaultMeta.config 区分（如 rowFilter）时，卡片私有默认不进持久化层：运行时配置 = 卡片 defaultMeta ∪ 持久化覆盖（在线编辑优先）；编辑器模板按有效配置生成；保存时剔除与有效默认值（引擎默认 ∪ 卡片 defaultMeta）相同的键，只落用户真正改过的覆盖项（无覆盖时 config_text 落 '{}'）。paramDefaults/paramAliases 属共享语义，仍随片段持久化。

## 六、质量板与区块壳（宿主消费）

| 键 | 状态 |
|---|---|
| `baselineField` / `compareField` / `riskField` / `directionField` | 现行（质量检核语义） |
| `sectionHeight` / `sectionTitleFontSize` / `sectionTitleColor` / `sectionIconColor` | 现行（区块壳） |

## 列配置（columns[]）子键

`key` / `dataIndex` / `title` / `width` / `align` / `visible` / `ellipsis` / `headerAlign` / `headerWrap` / `sorter` / `defaultSortOrder` / `sortDirections` / `showSorterTooltip` / `filters` / `filterMode` / `filterSearch` / `filterMultiple` / `defaultFilteredValue` / `filteredValue` / `filterResetToDefaultFilteredValue` / `mergeCell` / `cellType` / 格式键（formatter/fieldFormat/prefix/suffix/emptyText）/ `style` / `cellStyleRules`。
消费点：`TableDataSource/runtime/`（columnConfig / sorter / filter / cellStyle / mergeCell / displayValue）；列显示管线唯一实现在 data-kit `helpers/columnDisplay.ts`。

## 组件模式说明（0.1.13 起）

`TableDataSource` 两种模式：
- **内部取数**（默认）：组件自己执行查询。
- **外部行集**：传 `rows`（+ `loading` / `onRefresh`），组件不执行查询（hook `fetchEnabled:false`），只消费片段配置与编辑壳；行集由板内取数/加工。此模式启用坏配置守卫（配置列不属于本表 → 回退预设列），保存/刷新经 `onRefresh` 回调板级。

`IndicatorDataSource`（0.1.14 起）只做内部取数模式（指标卡无外部行集需求，需要时再增量）。

编辑器列发现（0.1.14 起，kind=table）：配置页「从查询结果补列」按钮把结果列键并入 columns（已有条目不动，保留注释）；生成模板（用户尚未编辑）在结果到达后自动并入，用户已编辑文本绝不自动覆盖。