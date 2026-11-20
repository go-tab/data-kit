/**
 * 列显示管线（跨表格引擎共享）：数值解析 / 格式键 formatter 注册表 / fieldFormat 预设 /
 * 空值与前后缀外包。RD 看板表格（DOM 渲染）与质量板 VTable（canvas 渲染）共用同一份
 * 显示语义，渲染器各自实现；cellType 渲染注册表（tag/percent/progress/pair）仍由各引擎
 * 映射到自己的渲染器，未识别类型按 text 兜底。
 */
import type { SqlSourceColumnFieldFormat, SqlSourceColumnFormatter } from '../types/table';

/** 数值解析：容忍千分位逗号与尾部 %（接口 DECIMAL 可能序列化成字符串） */
export const parseColumnNumeric = (value: unknown): number | undefined => {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : undefined;
    }
    if (typeof value !== 'string') {
        return undefined;
    }
    const normalized = value.trim().replace(/,/g, '');
    if (!normalized) {
        return undefined;
    }
    const parsed = Number.parseFloat(normalized.endsWith('%') ? normalized.slice(0, -1) : normalized);
    return Number.isFinite(parsed) ? parsed : undefined;
};

export const isEmptyColumnValue = (value: unknown): boolean =>
    value === null || value === undefined || (typeof value === 'string' && value.trim() === '');

/** 格式键注册表：percent=1 位小数+%、count=千分位、count2=两位小数千分位等 */
export const columnFormatterMap: Record<SqlSourceColumnFormatter, (value: number) => string> = {
    percent: (value) => `${value.toFixed(1)}%`,
    count: (value) => value.toLocaleString('zh-CN'),
    count2: (value) => value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    day: (value) => value.toFixed(1),
    delta: (value) => `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`,
    trendArrow: (value) => (value > 0 ? `↑${value}` : value < 0 ? `↓${Math.abs(value)}` : `${value}`),
    trendArrowPercent: (value) =>
        value > 0 ? `↑${value.toFixed(1)}%` : value < 0 ? `↓${Math.abs(value).toFixed(1)}%` : `${value.toFixed(1)}%`,
};

/** fieldFormat 预设：'toLocaleString' 字符串或 {locale,minimumFractionDigits,maximumFractionDigits}
    对象（对象不强制 type 键，兼容历史简写）；不识别时返回 undefined 交回 formatter/原值。 */
export const buildColumnFieldFormatPreset = (
    fieldFormat: SqlSourceColumnFieldFormat | undefined,
): ((value: number) => string) | undefined => {
    if (!fieldFormat) {
        return undefined;
    }
    if (fieldFormat === 'toLocaleString') {
        return (value) => value.toLocaleString('zh-CN');
    }
    if (typeof fieldFormat === 'object') {
        const locale = fieldFormat.locale || 'zh-CN';
        const options: Intl.NumberFormatOptions = {};
        if (fieldFormat.minimumFractionDigits !== undefined) {
            options.minimumFractionDigits = fieldFormat.minimumFractionDigits;
        }
        if (fieldFormat.maximumFractionDigits !== undefined) {
            options.maximumFractionDigits = fieldFormat.maximumFractionDigits;
        }
        return (value) => value.toLocaleString(locale, options);
    }
    return undefined;
};

/** 配置驱动的展示值：空值→emptyText；fieldFormat 优先于 formatter；prefix/suffix 外包。
    未知 formatter 键静默回退原值（不抛错），与各引擎旧行为一致。 */
export const buildColumnDisplayValue = (
    config: {
        emptyText?: string;
        fieldFormat?: SqlSourceColumnFieldFormat;
        formatter?: SqlSourceColumnFormatter;
        prefix?: string;
        suffix?: string;
    },
    rawValue: unknown,
): string => {
    if (isEmptyColumnValue(rawValue)) {
        return config.emptyText ?? '';
    }
    const numeric = parseColumnNumeric(rawValue);
    const fieldFormat = buildColumnFieldFormatPreset(config.fieldFormat);
    let display: unknown = rawValue;
    if (fieldFormat && numeric !== undefined) {
        display = fieldFormat(numeric);
    } else if (config.formatter && numeric !== undefined) {
        const formatter = columnFormatterMap[config.formatter];
        if (formatter) {
            display = formatter(numeric);
        }
    }
    return `${config.prefix ?? ''}${String(display ?? '')}${config.suffix ?? ''}`;
};