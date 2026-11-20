/**
 * 配置键读取序统一解析器：契约历史上存在顶层键与命名空间键双写
 * （vtable.* / fullscreen.* / shell.* / columns↔children / downloadImage↔enableImageDownload），
 * 各消费方曾各自 inline 双读、优先级不一。这里集中定义唯一读取序：
 * 命名空间键优先、顶层历史键兜底（旧 config_text 不改仍生效），顶层键在类型上标 deprecated。
 */
import type { SqlSourceChartHeaderPosition, SqlSourceChartLegendPlacement } from '../types/chart';
import type { SqlSourceConfigData } from '../types/config';
import type { SqlSourceColumnConfig } from '../types/table';

const isObject = (value: unknown): value is Record<string, any> =>
    Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** VTable 布局键：vtable.* 优先，顶层历史键兜底（与编辑器模板说明同序） */
export const resolveVTableLayoutConfig = (config: SqlSourceConfigData | undefined) => {
    const vtable = config?.vtable;
    return {
        widthMode: vtable?.widthMode ?? config?.widthMode,
        heightMode: vtable?.heightMode ?? config?.heightMode,
        frozenColCount: vtable?.frozenColCount ?? config?.frozenColCount,
        frozenRowCount: vtable?.frozenRowCount ?? config?.frozenRowCount,
        rightFrozenColCount: vtable?.rightFrozenColCount ?? config?.rightFrozenColCount,
        bottomFrozenRowCount: vtable?.bottomFrozenRowCount ?? config?.bottomFrozenRowCount,
    };
};

/** 列分组子列：columns 为契约主键，children 为历史别名兜底 */
export const resolveColumnChildren = (column: SqlSourceColumnConfig | undefined): SqlSourceColumnConfig[] | undefined =>
    column?.columns ?? column?.children;

/** 图表呈现壳键：shell.* 命名空间优先，fullscreen.*（放大壳历史命名空间）次之，顶层历史键兜底。
    返回原始值（布尔开关由消费方按 ===true 判定），默认值与旧 inline 读取一致。 */
export const resolveChartShellConfig = (config: SqlSourceConfigData | undefined) => {
    const shell = config?.shell;
    const fullscreen = isObject(config?.fullscreen) ? config?.fullscreen : undefined;
    return {
        showExpandButton: shell?.showExpandButton ?? config?.showExpandButton ?? fullscreen?.enabled,
        expandButtonText: shell?.expandButtonText ?? fullscreen?.buttonText,
        expandTitle: shell?.expandTitle ?? fullscreen?.title ?? config?.expandTitle,
        expandedChartHeight: shell?.expandedChartHeight ?? fullscreen?.height ?? config?.expandedChartHeight,
        expandedWidth: shell?.expandedWidth ?? fullscreen?.width,
        downloadImage: (shell?.downloadImage ?? config?.downloadImage ?? config?.enableImageDownload) === true,
        imageFileName: shell?.imageFileName ?? config?.imageFileName,
        headerPosition: (shell?.headerPosition ?? config?.chartHeaderPosition ?? 'top') as SqlSourceChartHeaderPosition,
        headerWidth: shell?.headerWidth ?? config?.chartHeaderWidth ?? 112,
        legendPlacement: (shell?.legendPlacement ?? config?.legendPlacement ?? 'chart') as SqlSourceChartLegendPlacement,
    };
};