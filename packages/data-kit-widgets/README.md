# @go-tab/data-kit-widgets

构建于 [`@go-tab/data-kit`](../data-kit/README.md) 之上的数据驱动组件：绑定 SQL 片段路由即可出数的表格、指标卡与选择器。家族整体介绍与演示截图见[仓库根 README](../../README.md)。

本包只放通用组件；带业务语义的页面与预设（如具体行业的看板布局）留在宿主应用，不进本包。

## 组件清单

| 组件 | 入口 | 说明 |
| --- | --- | --- |
| `TableDataSource` | `@go-tab/data-kit-widgets/table` | antd Table 表格：列配置在线覆盖、排序、导出、行选中联动；支持外部行集模式（`rows` 传入时组件不取数，只消费配置与编辑壳） |
| `VTableDataSource` | `@go-tab/data-kit-widgets/table` | VTable 高性能表格：大数据量、合并单元格等场景 |
| `IndicatorDataSource` | `@go-tab/data-kit-widgets/indicator` | 指标卡：字段映射（标题/数值/单位/同比/趋势）、视觉键全部走片段配置，板级只留装饰与空行兜底 |
| `DataSourceButtonSelect` | `@go-tab/data-kit-widgets/controls` | 按钮组选择器：选项来自 SQL，选中值可导出为页面参数 |
| `DataSourceDropdownSelect` | `@go-tab/data-kit-widgets/controls` | 下拉选择器：同上，支持搜索与允许值过滤 |

根入口汇总导出以上全部组件：

```ts
import { TableDataSource, IndicatorDataSource, DataSourceDropdownSelect } from '@go-tab/data-kit-widgets';
// 或按子入口：
import { TableDataSource, VTableDataSource } from '@go-tab/data-kit-widgets/table';
```

## 宿主接入

先配好 `@go-tab/data-kit`：

- 用 `DataSourceAdaptersProvider` 包裹应用，注入 app / boardRuntime / services 适配器；
- 引入 `@go-tab/data-kit/style.css`（编辑器/选择器 UI）与 `@go-tab/data-kit-widgets/style.css`（表格组件）。

接入指引见 [host-integration.md](../data-kit/docs/host-integration.md)。

peer 依赖在 data-kit 的基础上另需 `@visactor/vtable`（使用 `VTableDataSource` 时）。事件脚本只有宿主显式提供 `app.runSqlSourceEventScript` 才执行，公开/多租户宿主建议不开。

## 构建与本地打包

```bash
pnpm --filter @go-tab/data-kit-widgets run build       # vite build + tsc 声明，产物在 dist/
pnpm --filter @go-tab/data-kit-widgets run pack:local  # 本地 tarball，产物在 output/*.tgz
```

## 发布

与 `@go-tab/data-kit` 同版本号，后于 data-kit 发布到公共 npm（`publishConfig.access=public`，账号 2FA）。包间依赖写真实 semver 区间，不用 `workspace:*` 协议。流程细节见 [package-publishing.md](../data-kit/docs/package-publishing.md)。

## 许可证

GPL-3.0-only 或商业许可（双许可），见[仓库根 LICENSE](../../LICENSE)。