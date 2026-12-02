# @go-tab data-kit

SQL 数据源组件家族 monorepo。为宿主应用提供「SQL 片段 → 数据接口 → 界面组件」的标准化接入能力：数据源适配器契约、SQL 编辑器、取数 hooks，以及可复用的表格 / 图表 / 指标 / 选择器组件。

## 包清单

| 包 | 职责 |
| --- | --- |
| [`@go-tab/data-kit`](packages/data-kit/README.md) | 核心：适配器契约（OpenAPI）、SQL 编辑器、hooks、描述与选择器基础件 |
| [`@go-tab/data-kit-widgets`](packages/data-kit-widgets/README.md) | 数据驱动组件：表格、图表、指标卡、按钮/下拉选择器，构建于 data-kit 之上 |

两个包保持相同版本号，按依赖顺序发布：先 `data-kit`，后 `data-kit-widgets`。

## 开发

```bash
pnpm install
pnpm run build    # 依序构建 data-kit → data-kit-widgets（vite build + tsc 声明）
pnpm run pack     # 生成本地 tarball 到各包 output/，供宿主冒烟安装
```

宿主接入指引见 [host-integration.md](packages/data-kit/docs/host-integration.md)，数据接口契约见 [data-kit-adapter.openapi.yaml](packages/data-kit/docs/data-kit-adapter.openapi.yaml)。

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

- 本仓只包含组件家族代码，不含任何宿主应用业务；与宿主仅通过 npm 版本与 OpenAPI 契约协作。
- 产物（`dist/`、`output/`、`node_modules/`）不进版本库；发布构建由 `prepack` 钩子保证。
- 文本文件统一 LF + UTF-8（见 `.editorconfig` / `.gitattributes`）。

## 许可证

Copyright (C) 2026 go-tab contributors

本仓库两包采用 **GPL-3.0-only 或商业许可** 的双许可模式：社区使用、修改与再分发遵循 [GPL-3.0](LICENSE)；需要在闭源产品中分发组合产物，或不愿承担 GPL 义务的客户，可与版权持有人另行签订商业许可协议。公开 npm 包的 `license` 字段继续标注 `GPL-3.0-only`，商业许可通过独立协议授予。