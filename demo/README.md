# data-kit 演示页

用内存 mock 完整实现 `DataSourceServicesAdapter` 契约的可跑演示页，不需要任何后端。组件按真实宿主的方式消费两个包（workspace 链接 + `exports` 指向 dist），验证的就是发布产物的实际形态。

## 运行

```bash
# 仓库根目录
pnpm install
pnpm run demo     # 构建两包后启动，打开 http://localhost:5199
```

## 演示内容

- **选择器 → 参数 → 组件联动**：区域按钮组 / 渠道下拉的选项来自 SQL 片段，选中值作为参数驱动指标卡与明细表格重新取数；
- **指标卡**：`IndicatorDataSource` 的字段映射、同比涨跌、迷你趋势线；
- **明细表格**：`TableDataSource` 的排序、分页、列配置；
- **双运行态**：右上角切换浏览/编辑模式。编辑模式下在表格上**点右键 →「查看数据」**打开 SQL 编辑抽屉，可改 SQL、运行预览（Monaco 编辑器）。

## 代码导读

| 文件 | 内容 |
| --- | --- |
| `src/mock.ts` | 内存后端：SQL 片段库 + 确定性造数 + 全部服务适配器函数。真实宿主里这些函数是 HTTP 调用，对照 `packages/data-kit/docs/data-kit-adapter.openapi.yaml` |
| `src/DemoPage.tsx` | Provider 接线与页面布局。注意 adapters 对象保持引用稳定、可变状态走 ref 的写法 |
| `src/main.tsx` | i18n 词典、react-query、antd locale 等宿主侧基础设施 |

本目录是 private 包，不参与发布。