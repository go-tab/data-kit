# @go-tab/data-kit

SQL 数据源组件家族的核心包：适配器契约、SQL 编辑器、取数 hooks 与选择器基础件。数据驱动组件（表格/指标卡/选择器成品）在 [`@go-tab/data-kit-widgets`](../data-kit-widgets/README.md)。

家族整体介绍与演示截图见[仓库根 README](../../README.md)。

## 包内容

按 `exports` 子入口划分：

| 入口 | 内容 |
| --- | --- |
| `@go-tab/data-kit` | 全量导出（下列各项的汇总） |
| `@go-tab/data-kit/core` | 片段/配置类型（`SqlSnippetBinding`、`SqlSourceMeta` 等）、配置合并、错误分类、页面刷新队列、事件执行等运行时工具 |
| `@go-tab/data-kit/hooks` | `usePersistedSqlSource`（片段草稿加载/保存）、`useSqlSourceRows`（取数 + 缓存 + 刷新）、`invalidateSqlSourceReferenceCache` |
| `@go-tab/data-kit/editor` | `SqlSourceEditorPage` / `LazySqlSourceEditor`（SQL 编辑页）、`DatasourceEditorShell`（组件编辑壳）、`SqlVersionDrawer`（版本抽屉） |
| `@go-tab/data-kit/selectors` | `SqlSelect` / `SqlButtonSelect` 选择器基础件 |
| `@go-tab/data-kit/description` | `SourceDescriptionHint` 数据源说明提示 |
| `@go-tab/data-kit/style.css` | 编辑器与选择器样式，宿主引入一次 |

## 宿主接入

本包不直接发 HTTP。宿主必须用 `DataSourceAdaptersProvider` 包裹组件树，并注入三类适配器：

- `services`：数据源/SQL 片段服务与查询执行（对接宿主后端）；
- `app`：message/modal 等应用 UI API；
- `boardRuntime`：页面参数读写、运行态（编辑/浏览）、参数导出归属。

完整骨架代码与适配器函数对照表见 [host-integration.md](docs/host-integration.md)。

peer 依赖：`react`、`react-dom`、`antd`、`@ant-design/icons`、`react-i18next`、`i18next`、`@tanstack/react-query`；使用 SQL 编辑器时另需 `@monaco-editor/react` 与 `monaco-editor`（可选 peer）。

注意：传给 Provider 的 `adapters` 对象要保持引用稳定（`useMemo`），可变状态走 ref，否则异步取数会在 Provider 清理-重建窗口期读到空适配器。

## 后端契约

后端 HTTP 契约见 [data-kit-adapter.openapi.yaml](docs/data-kit-adapter.openapi.yaml)。默认响应信封：

```json
{
  "code": 0,
  "message": "ok",
  "data": {},
  "meta": {}
}
```

宿主适配器函数负责拆信封，把 `data` 返回给本包。后端不限语言：只要适配器返回的形状符合契约即可。

浏览态（release）只走 `lookupPublicSQLByRoute` 公开投影：不下发 SQL 正文与数据源 ID，只返回白名单渲染配置；宿主未提供该函数时片段按不可用处理，不会回退私有接口。

## 安全与参数约定

- **事件脚本默认不执行**：宿主显式提供 `app.runSqlSourceEventScript` 才会运行保存的脚本；公开/多租户宿主建议不开。
- **导出参数按归属管理**：宿主用 `useRegisterManagedParams(ownerKey, keys)` 登记组件实例拥有的参数键，`syncParamsByExportFields(..., { ownerKey })` 只写本实例的键，避免多个组件互相覆盖同名导出参数。
- SQL 参数占位符为 `${para.name}`，值来自 `para` 对象；`api_route` 约定不带前导斜杠。

## 缓存与刷新

保存 SQL 源配置后有两类独立缓存需要失效，本包都已处理：

1. 路由/片段查找缓存：保存后失效；
2. 行结果查询缓存：`useSqlSourceRows` 的查询键包含草稿签名，配置/配置文本变化即产生新查询身份。

注意这只解决「读到旧数据」；运行态草稿仍由内置默认值 + 持久化值合并而成，合并优先级是另一回事。

## 构建与本地打包

```bash
pnpm --filter @go-tab/data-kit run build       # vite build + tsc 声明，产物在 dist/
pnpm --filter @go-tab/data-kit run pack:local  # 本地 tarball，产物在 output/*.tgz
```

发布流程见 [package-publishing.md](docs/package-publishing.md)。

## 许可证

GPL-3.0-only 或商业许可（双许可），见[仓库根 LICENSE](../../LICENSE)。