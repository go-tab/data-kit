import type { SqlSourceColumnConfig } from '@go-table/data-kit';
import { getConfigDataIndex } from './types';

// mergeCell 适配器：契约键 SqlSourceColumnConfig.mergeCell 语义 = 连续同值纵向合并
// （对齐 VTable 原生 mergeCell），antd 等价实现 = onCell rowSpan（run 首行 = run 长，其余 0）。
// span 以 record 引用为键而非行号，分页/排序/过滤下天然免疫行号漂移；
// 调用方须传入当前实际渲染的行集（分页时为本页行），使合并组在页边界自然截断。

export type MergeCellRowSpanMap = Map<Record<string, unknown>, number>;

const normalizeMergeValue = (value: unknown) => (value == null ? '' : String(value));

const resolveMergeCellConfigs = (configColumns?: SqlSourceColumnConfig[]) =>
    (configColumns || []).filter((config) => config?.mergeCell && config.visible !== false);

const forEachMergeRun = (
    rows: Array<Record<string, unknown>>,
    dataIndex: string,
    visit: (start: number, end: number) => void,
) => {
    let runStart = 0;
    for (let index = 1; index <= rows.length; index += 1) {
        const isSameRun =
            index < rows.length &&
            normalizeMergeValue(rows[index]?.[dataIndex]) === normalizeMergeValue(rows[runStart]?.[dataIndex]);
        if (isSameRun) {
            continue;
        }
        visit(runStart, index);
        runStart = index;
    }
};

export const buildMergeCellRowSpanMaps = (
    rows: Array<Record<string, unknown>>,
    configColumns?: SqlSourceColumnConfig[],
) => {
    const spanMaps = new Map<string, MergeCellRowSpanMap>();
    resolveMergeCellConfigs(configColumns).forEach((config) => {
        const spanMap: MergeCellRowSpanMap = new Map();
        forEachMergeRun(rows, getConfigDataIndex(config), (start, end) => {
            for (let index = start; index < end; index += 1) {
                spanMap.set(rows[index], index === start ? end - start : 0);
            }
        });
        spanMaps.set(String(config.key), spanMap);
    });
    return spanMaps;
};

export const composeOnCellWithRowSpan = (
    baseOnCell: ((record: Record<string, unknown>, rowIndex?: number) => Record<string, any>) | undefined,
    rowSpanMap?: MergeCellRowSpanMap,
    selectedRecords?: Set<Record<string, unknown>>,
) => {
    if (!rowSpanMap && !selectedRecords) {
        return baseOnCell;
    }
    return (record: Record<string, unknown>, rowIndex?: number) => {
        const baseProps = baseOnCell ? baseOnCell(record, rowIndex) || {} : {};
        const rowSpan = rowSpanMap?.get(record);
        const props = rowSpan === undefined ? baseProps : { ...baseProps, rowSpan };
        if (!selectedRecords?.has(record)) {
            return props;
        }
        // 合并单元格本体选中着色（cell 粒度），着色规则由板内 CSS 承接
        const className = [props.className, 'qm-merge-cell-selected'].filter(Boolean).join(' ');
        return { ...props, className };
    };
};

// 选中合并单元格（cell 粒度，复刻 QualityBoardsV2 columnBuilder 的 isMergeSelected 语义）：
// 选中行落在 mergeCell 合并 run 内时，仅合并单元格本体（run 首行 td）挂选中类，
// 组内兄弟行的其余单元格不随染（旧板 VTable 只对 mergeCell 列做范围判定）。
// 返回 列 key -> 含选中行的合并 run 首行 record 集。
export const resolveMergeSelectedCellRecords = (
    rows: Array<Record<string, unknown>>,
    configColumns: SqlSourceColumnConfig[] | undefined,
    isSelected: (record: Record<string, unknown>) => boolean,
) => {
    const selectedCells = new Map<string, Set<Record<string, unknown>>>();
    resolveMergeCellConfigs(configColumns).forEach((config) => {
        const heads = new Set<Record<string, unknown>>();
        forEachMergeRun(rows, getConfigDataIndex(config), (start, end) => {
            if (rows.slice(start, end).some((row) => isSelected(row || {}))) {
                heads.add(rows[start]);
            }
        });
        selectedCells.set(String(config.key), heads);
    });
    return selectedCells;
};