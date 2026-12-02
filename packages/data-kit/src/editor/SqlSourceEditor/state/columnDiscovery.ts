import { parseSqlSourceConfigText } from '../../../core/sqlSource';

/**
 * 编辑器列发现：把查询结果列键并入配置 columns（预设 ∪ 结果键）。
 *
 * 背景：列模板此前只从代码预设生成（buildTableColumnMeta → buildFallbackColumns），
 * SQL 新增字段后编辑器看不见，只能手写 JSON。这里提供两条入口共用的纯函数：
 * - 配置页「从查询结果补列」按钮（用户显式点击）；
 * - 生成模板（用户尚未编辑）在查询结果到达后的自动并入。
 *
 * 写回采用文本定位插入而非整份重序列化：配置原文里的说明注释与键序原样保留，
 * 只在 columns 数组尾部追加缺失键；没有 columns 键时在根对象末尾补一个。
 */

/** 递归收集已有列配置的全部键（key 与 dataIndex 都算，含多级表头 children/columns）。 */
const collectColumnKeys = (columns: unknown, acc: Set<string> = new Set()): Set<string> => {
    if (!Array.isArray(columns)) {
        return acc;
    }
    for (const column of columns) {
        if (!column || typeof column !== 'object') {
            continue;
        }
        const entry = column as Record<string, any>;
        for (const candidate of [entry.key, entry.dataIndex]) {
            if (typeof candidate === 'string' && candidate.trim()) {
                acc.add(candidate.trim());
            }
        }
        collectColumnKeys(entry.children, acc);
        collectColumnKeys(entry.columns, acc);
    }
    return acc;
};

/** 读取字符串字面量的结束引号位置（处理转义）。 */
const readStringEnd = (text: string, start: number, quote: string): number => {
    for (let i = start + 1; i < text.length; i += 1) {
        const ch = text[i];
        if (ch === '\\') {
            i += 1;
            continue;
        }
        if (ch === quote) {
            return i;
        }
    }
    return text.length;
};

/** 跳过空白与注释，返回下一个有效字符位置。 */
const skipTrivia = (text: string, start: number): number => {
    let i = start;
    while (i < text.length) {
        const ch = text[i];
        const next = text[i + 1];
        if (/\s/.test(ch)) {
            i += 1;
        } else if (ch === '/' && next === '/') {
            while (i < text.length && text[i] !== '\n') {
                i += 1;
            }
        } else if (ch === '/' && next === '*') {
            i += 2;
            while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
                i += 1;
            }
            i = Math.min(i + 2, text.length);
        } else {
            break;
        }
    }
    return i;
};

/** 从 open 位置的 '[' 找到配对 ']'（跳过字符串/注释，计嵌套）。 */
const findMatchingBracket = (text: string, open: number): number => {
    let depth = 0;
    let quote: string | null = null;
    let escaped = false;
    let lineComment = false;
    let blockComment = false;
    for (let i = open; i < text.length; i += 1) {
        const ch = text[i];
        const next = text[i + 1];
        if (lineComment) {
            if (ch === '\n') {
                lineComment = false;
            }
            continue;
        }
        if (blockComment) {
            if (ch === '*' && next === '/') {
                blockComment = false;
                i += 1;
            }
            continue;
        }
        if (quote) {
            if (escaped) {
                escaped = false;
            } else if (ch === '\\') {
                escaped = true;
            } else if (ch === quote) {
                quote = null;
            }
            continue;
        }
        if (ch === '/' && next === '/') {
            lineComment = true;
            i += 1;
            continue;
        }
        if (ch === '/' && next === '*') {
            blockComment = true;
            i += 1;
            continue;
        }
        if (ch === '"' || ch === "'" || ch === '`') {
            quote = ch;
            continue;
        }
        if (ch === '[' || ch === '{') {
            depth += 1;
        } else if (ch === ']' || ch === '}') {
            depth -= 1;
            if (depth === 0 && ch === ']') {
                return i;
            }
        }
    }
    return -1;
};

/** 定位顶层 "columns": [...] 的数组括号区间；兼容带注释/单引号/裸键的 JS 对象写法。 */
const findColumnsArrayRange = (text: string): { open: number; close: number } | null => {
    let depth = 0;
    let quote: string | null = null;
    let escaped = false;
    let lineComment = false;
    let blockComment = false;
    for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        const next = text[i + 1];
        if (lineComment) {
            if (ch === '\n') {
                lineComment = false;
            }
            continue;
        }
        if (blockComment) {
            if (ch === '*' && next === '/') {
                blockComment = false;
                i += 1;
            }
            continue;
        }
        if (quote) {
            if (escaped) {
                escaped = false;
            } else if (ch === '\\') {
                escaped = true;
            } else if (ch === quote) {
                quote = null;
            }
            continue;
        }
        if (ch === '/' && next === '/') {
            lineComment = true;
            i += 1;
            continue;
        }
        if (ch === '/' && next === '*') {
            blockComment = true;
            i += 1;
            continue;
        }
        if (ch === '"' || ch === "'" || ch === '`') {
            const end = readStringEnd(text, i, ch);
            // 只在根对象一层识别键名；嵌套对象里的 columns 不属于列配置主键
            if (depth === 1 && text.slice(i + 1, end) === 'columns') {
                const colon = skipTrivia(text, end + 1);
                if (text[colon] === ':') {
                    const valueStart = skipTrivia(text, colon + 1);
                    if (text[valueStart] === '[') {
                        const close = findMatchingBracket(text, valueStart);
                        if (close > 0) {
                            return { open: valueStart, close };
                        }
                    }
                }
            }
            i = end;
            continue;
        }
        if (depth === 1 && /[A-Za-z_$]/.test(ch)) {
            let end = i;
            while (end < text.length && /[\w$]/.test(text[end])) {
                end += 1;
            }
            if (text.slice(i, end) === 'columns') {
                const colon = skipTrivia(text, end);
                if (text[colon] === ':') {
                    const valueStart = skipTrivia(text, colon + 1);
                    if (text[valueStart] === '[') {
                        const close = findMatchingBracket(text, valueStart);
                        if (close > 0) {
                            return { open: valueStart, close };
                        }
                    }
                }
            }
            i = end - 1;
            continue;
        }
        if (ch === '{' || ch === '[') {
            depth += 1;
        } else if (ch === '}' || ch === ']') {
            depth -= 1;
        }
    }
    return null;
};

/** 新列条目：title 先用结果键占位，管理员可在配置里改中文名。 */
const buildDiscoveredColumnText = (keys: string[]): string =>
    keys
        .map((key) => {
            const entry = { key, dataIndex: key, title: key, width: 120, visible: true };
            return `    ${JSON.stringify(entry, null, 2).replace(/\n/g, '\n    ')}`;
        })
        .join(',\n');

/** 在配置原文中追加缺失列：优先插入既有 columns 数组尾部，否则在根对象末尾补键。 */
const appendColumnsToConfigText = (configText: string, keys: string[]): string => {
    const entriesText = buildDiscoveredColumnText(keys);
    const range = findColumnsArrayRange(configText);
    if (range) {
        const hasItems = configText.slice(range.open + 1, range.close).trim().length > 0;
        if (!hasItems) {
            return `${configText.slice(0, range.open + 1)}\n${entriesText}\n  ${configText.slice(range.close)}`;
        }
        // 插到最后一个条目之后（跳过尾部空白），保持闭合括号原有缩进
        let insertAt = range.close;
        while (insertAt > range.open + 1 && /\s/.test(configText[insertAt - 1])) {
            insertAt -= 1;
        }
        return `${configText.slice(0, insertAt)},\n${entriesText}${configText.slice(insertAt)}`;
    }
    // 配置里没有 columns 键：在根对象闭合括号前补一个（注意前一键的逗号）
    const trimmedEnd = configText.replace(/\s+$/, '');
    const rootClose = trimmedEnd.length - 1;
    let insertAt = rootClose;
    while (insertAt > 0 && /\s/.test(trimmedEnd[insertAt - 1])) {
        insertAt -= 1;
    }
    const needsComma = trimmedEnd[insertAt - 1] !== '{';
    const block = `${needsComma ? ',' : ''}\n  "columns": [\n${entriesText}\n  ]\n`;
    return `${trimmedEnd.slice(0, insertAt)}${block}${trimmedEnd.slice(insertAt)}`;
};

export interface ResultColumnDiscovery {
    /** 结果键中尚未出现在配置 columns 里的键（已去重、去空白） */
    missingKeys: string[];
    /** 并入后的配置原文；无缺失键时原样返回 */
    nextText: string;
}

/**
 * 计算并入结果：解析失败时抛错（调用方决定提示或静默跳过），不动原文。
 * 已有条目一律保留（整组替换语义不变），只追加缺失键。
 */
export const discoverResultColumns = (configText: string, resultColumnKeys: string[]): ResultColumnDiscovery => {
    const config = parseSqlSourceConfigText(configText);
    const existingKeys = collectColumnKeys(config.columns);
    const missingKeys = [...new Set(resultColumnKeys.map((key) => String(key || '').trim()).filter(Boolean))].filter(
        (key) => !existingKeys.has(key),
    );
    if (missingKeys.length === 0) {
        return { missingKeys, nextText: configText };
    }
    return { missingKeys, nextText: appendColumnsToConfigText(configText, missingKeys) };
};