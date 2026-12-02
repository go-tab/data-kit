# @go-tab data-kit

**一套「SQL 片段 → 数据接口 → 界面组件」的 React 组件家族。** 后端把 SQL 登记成带路由的数据接口，前端用这里的组件绑定路由就能出数、出表格、出指标卡——不用为每个报表手写取数代码和页面。

适合这样的团队：报表/看板需求多，数据都在关系库里，希望「写一条 SQL、配一个接口、页面上摆一个组件」就完成一个数据展示位，而不是每次都写 controller + service + 前端页面。

![组件演示页：选择器驱动指标卡与明细表格](docs/images/demo-overview.png)

*上图为本仓自带的演示页（`demo/`，内存 mock 数据，无需后端），跑法见下文「本地演示」。*

## 它解决什么问题

一个数据展示位的完整链路通常是：

```
┌─────────────┐      ┌──────────────────┐      ┌─────────────────────┐
│  SQL 片段    │ ───► │  数据接口（路由）   │ ───► │  界面组件             │
│  写查什么     │      │  POST /data/{route}│      │  表格 / 指标卡 / 选择器 │
└─────────────┘      └──────────────────┘      └─────────────────────┘
     后端登记                后端执行                  前端绑定路由
```

data-kit 把这条链路里**前端侧的全部工作**做成了标准件：

- **取数**：`useSqlSourceRows` / `usePersistedSqlSource` 负责按路由加载片段配置、执行查询、缓存与刷新；
- **展示**：表格、指标卡、按钮/下拉选择器直接绑定路由出数，列显示、格式化、导出、同比、趋势线全部走配置；
- **编辑**：内置 SQL 编辑器（Monaco），授权用户可以在页面上直接改 SQL、改展示配置、运行预览、保存生效；
- **联动**：选择器选中值导出为参数，驱动同页其它组件重新取数。

后端只需要按 [OpenAPI 契约](packages/data-kit/docs/data-kit-adapter.openapi.yaml) 实现十来个接口（数据源列表、SQL 片段增删改查、查询执行等），**不限语言和框架**。

## 包清单

| 包 | 职责 |
| --- | --- |
| [`@go-tab/data-kit`](packages/data-kit/README.md) | 核心：适配器契约与 Provider、SQL 编辑器、取数 hooks、选择器基础件、刷新/错误分类等运行时工具 |
| [`@go-tab/data-kit-widgets`](packages/data-kit-widgets/README.md) | 数据驱动组件：表格、指标卡、按钮/下拉选择器，构建于 data-kit 之上 |

两包同版本号，发布顺序为先 `data-kit` 后 `data-kit-widgets`。

### 组件一览（widgets）

| 组件 | 说明 |
| --- | --- |
| `TableDataSource` | antd Table 表格：绑定路由取数，列配置在线覆盖、排序、导出、行选中联动；也支持外部行集模式（行集由宿主加工后传入） |
| `VTableDataSource` | VTable 高性能表格：大数据量场景，支持合并单元格等能力 |
| `IndicatorDataSource` | 指标卡：字段映射、单位、同比涨跌、迷你趋势线全部由片段配置驱动 |
| `DataSourceButtonSelect` | 按钮组选择器：选项来自 SQL，选中值可导出为页面参数 |
| `DataSourceDropdownSelect` | 下拉选择器：同上，支持搜索 |

## 工作原理：宿主注入适配器

data-kit **不直接发 HTTP、不管登录态、不碰数据库**。宿主应用用 `DataSourceAdaptersProvider` 注入三类适配器，组件只跟适配器打交道：

| 适配器 | 提供什么 |
| --- | --- |
| `services` | 数据服务：数据源/SQL 片段的增删改查、查询执行（宿主在这里对接自己的后端） |
| `app` | 应用桥接：message/modal 等 UI API |
| `boardRuntime` | 页面运行时：参数读写、运行态（编辑/浏览）、参数导出归属管理 |

这样设计的结果：

- **后端可替换**：只要适配器返回的数据形状符合契约，接任何后端都行；
- **双运行态**：编辑态走私有接口（可看 SQL 正文、可保存）；浏览态走公开投影接口（不下发 SQL 正文和数据源 ID，只给渲染所需的净化配置），同一套组件两种权限面；
- **事件脚本默认关闭**：保存的事件脚本只有宿主显式提供 `app.runSqlSourceEventScript` 才会执行，多租户宿主可以不开。

完整接入步骤、适配器函数与后端端点的对照表见 [host-integration.md](packages/data-kit/docs/host-integration.md)。

## 快速开始

```bash
npm install @go-tab/data-kit @go-tab/data-kit-widgets
# peer 依赖：react react-dom antd @ant-design/icons @tanstack/react-query i18next react-i18next
# 用 SQL 编辑器时另需 @monaco-editor/react monaco-editor
```

```tsx
import { DataSourceAdaptersProvider } from '@go-tab/data-kit';
import { TableDataSource } from '@go-tab/data-kit-widgets';
import '@go-tab/data-kit/style.css';
import '@go-tab/data-kit-widgets/style.css';

// adapters 的完整写法见 packages/data-kit/docs/host-integration.md
<DataSourceAdaptersProvider adapters={adapters}>
    <TableDataSource
        binding={{ name: '销售明细', apiRoute: 'demo/sales-detail' }}
        columns={columns}
        params={{ region: 'east' }}
        scroll={{ x: 860 }}
    />
</DataSourceAdaptersProvider>
```

注意：`adapters` 对象要保持引用稳定（`useMemo`），可变状态走 ref——Provider 的全局兜底在 effect 里登记，每次渲染换新对象会在清理-重建窗口期让异步取数读到空适配器。`demo/src/DemoPage.tsx` 有完整示范。

## 本地演示

`demo/` 是一个可跑的演示页：内存 mock 完整实现了服务适配器契约，不需要任何后端，组件行为与接真实后端一致。

```bash
pnpm install
pnpm run demo     # 构建两包后启动演示页，打开 http://localhost:5199
```

演示页包含：选择器 → 参数 → 指标卡/表格的联动、浏览/编辑双运行态切换。编辑模式下在表格上**点右键 →「查看数据」**可打开 SQL 编辑抽屉，改 SQL、运行预览：

![SQL 编辑抽屉：编辑 SQL 并运行出数](docs/images/demo-sql-editor.png)

## 开发

```bash
pnpm install
pnpm run build    # 依序构建 data-kit → data-kit-widgets（vite build + tsc 声明）
pnpm run check    # antd 兼容检查 + 全量构建
pnpm run pack     # 生成本地 tarball 到各包 output/，供宿主冒烟安装
```

## 发布

发布在包目录内执行，走 npm 官方 registry 与账号 2FA（浏览器认证或 `--otp`）：

```bash
cd packages/data-kit
npm publish --access public
cd ../data-kit-widgets
npm publish --access public
```

发布前确认：两包版本号一致、`pnpm run build` 通过、tarball 内容（`npm publish --dry-run`）符合预期。发布流程细节见 [package-publishing.md](packages/data-kit/docs/package-publishing.md)。

## 仓库约定

- 本仓只包含组件家族代码，不含任何宿主应用业务；与宿主仅通过 npm 版本与 OpenAPI 契约协作，互不引用源码。
- 产物（`dist/`、`output/`、`node_modules/`）不进版本库；发布构建由 `prepack` 钩子保证。
- 文本文件统一 LF + UTF-8（见 `.editorconfig` / `.gitattributes`）。

## 许可证

Copyright (C) 2026 go-tab contributors

本仓库两包采用 **GPL-3.0-only 或商业许可** 的双许可模式：社区使用、修改与再分发遵循 [GPL-3.0](LICENSE)；需要在闭源产品中分发组合产物，或不愿承担 GPL 义务的客户，可与版权持有人另行签订商业许可协议。公开 npm 包的 `license` 字段继续标注 `GPL-3.0-only`，商业许可通过独立协议授予。