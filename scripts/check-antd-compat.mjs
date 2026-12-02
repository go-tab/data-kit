#!/usr/bin/env node
// data-kit 家族 antd 6 兼容性检查（baseline 棘轮：只许减少、不许新增）。
//
// 只检查能从 antd 导入关系明确识别的用法，避免误报业务组件的同名属性：
// - 静态 message 导入：组件内使用 App.useApp()，组件外由调用方传入 message。
// - Select.suffixIcon → suffix
// - Modal.destroyOnClose → destroyOnHidden
// - Space.direction → orientation
//
// 用法：
//   node scripts/check-antd-compat.mjs          检查
//   node scripts/check-antd-compat.mjs --update 重建 baseline（仅用于确认收敛后）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// TypeScript 7 原生编译器不提供稳定编程 API，解析类检查沿用 6.x 兼容包。
import ts from '@typescript/typescript6';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, '..');
const packagesRoot = path.join(repoRoot, 'packages');
const baselinePath = path.join(scriptDir, 'antd-compat-baseline.json');
const filePattern = /\.(ts|tsx|js|jsx)$/;
const deprecatedProps = new Map([
    ['Select', new Map([['suffixIcon', 'suffix']])],
    ['Modal', new Map([['destroyOnClose', 'destroyOnHidden']])],
    ['Space', new Map([['direction', 'orientation']])],
]);

const walk = (dir) => {
    const files = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (!['dist', 'node_modules', 'output'].includes(entry.name)) {
                files.push(...walk(fullPath));
            }
        } else if (filePattern.test(entry.name) && !entry.name.endsWith('.d.ts')) {
            files.push(fullPath);
        }
    }
    return files;
};

const lineOf = (sourceFile, node) => sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;

export const collectProblems = (root = packagesRoot) => {
    const problems = [];
    for (const fullPath of walk(root)) {
        const text = fs.readFileSync(fullPath, 'utf8');
        const scriptKind = /\.(tsx|jsx)$/.test(fullPath) ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
        const sourceFile = ts.createSourceFile(fullPath, text, ts.ScriptTarget.Latest, true, scriptKind);
        const relativeFile = path.relative(repoRoot, fullPath).replace(/\\/g, '/');
        const antdComponents = new Map();
        const antdNamespaces = new Set();

        const add = (rule, node, detail) => {
            problems.push({ rule, file: relativeFile, line: lineOf(sourceFile, node), detail });
        };

        for (const statement of sourceFile.statements) {
            if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) {
                continue;
            }
            if (statement.moduleSpecifier.text !== 'antd') {
                continue;
            }
            const bindings = statement.importClause?.namedBindings;
            if (!bindings) {
                continue;
            }
            if (ts.isNamespaceImport(bindings)) {
                antdNamespaces.add(bindings.name.text);
                continue;
            }
            if (!ts.isNamedImports(bindings)) {
                continue;
            }
            for (const element of bindings.elements) {
                const importedName = (element.propertyName ?? element.name).text;
                const localName = element.name.text;
                if (importedName === 'message') {
                    add('static-message', element, `antd 静态 message 导入（本地名 ${localName}）`);
                }
                if (deprecatedProps.has(importedName)) {
                    antdComponents.set(localName, importedName);
                }
            }
        }

        const inspect = (node) => {
            if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
                const componentName = node.tagName.getText(sourceFile);
                const canonicalName = antdComponents.get(componentName);
                const replacements = deprecatedProps.get(canonicalName);
                for (const attribute of node.attributes.properties) {
                    if (!ts.isJsxAttribute(attribute)) {
                        continue;
                    }
                    const propName = attribute.name.getText(sourceFile);
                    const replacement = replacements?.get(propName);
                    if (replacement) {
                        add('deprecated-prop', attribute, `${canonicalName}.${propName} → ${canonicalName}.${replacement}`);
                    }
                }
            }
            if (ts.isPropertyAccessExpression(node) && antdNamespaces.has(node.expression.getText(sourceFile)) && node.name.text === 'message') {
                add('static-message', node, 'antd 命名空间静态 message 调用');
            }
            ts.forEachChild(node, inspect);
        };
        inspect(sourceFile);
    }
    return problems.sort((left, right) =>
        left.file.localeCompare(right.file)
        || left.line - right.line
        || left.rule.localeCompare(right.rule)
        || left.detail.localeCompare(right.detail));
};

const keyOf = (problem) => [problem.rule, problem.file, problem.detail].join('|');
const countByKey = (items) => {
    const counts = new Map();
    for (const item of items) {
        const key = keyOf(item);
        counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
};

const main = () => {
    const problems = collectProblems();
    if (process.argv.includes('--update')) {
        const items = problems.map(({ rule, file, detail }) => ({ rule, file, detail }));
        fs.writeFileSync(baselinePath, JSON.stringify({
            note: 'data-kit antd 6 历史遗留项棘轮：只许减少、不许新增。收敛后删除对应条目，不要整份重写。',
            items,
        }, null, 2) + '\n', 'utf8');
        console.log(`已写入 data-kit antd 兼容性 baseline：${problems.length} 项。`);
        return;
    }

    const baseline = fs.existsSync(baselinePath)
        ? JSON.parse(fs.readFileSync(baselinePath, 'utf8')).items ?? []
        : [];
    const remaining = countByKey(baseline);
    const fresh = [];
    for (const problem of problems) {
        const key = keyOf(problem);
        const count = remaining.get(key) ?? 0;
        if (count > 0) {
            remaining.set(key, count - 1);
        } else {
            fresh.push(problem);
        }
    }
    const fixedCount = [...remaining.values()].reduce((total, count) => total + count, 0);

    if (fixedCount > 0) {
        console.log(`data-kit antd 兼容性检查：已收敛 ${fixedCount} 项历史遗留，请从 ${path.relative(repoRoot, baselinePath)} 删除对应条目。`);
    }
    if (fresh.length > 0) {
        console.error(`\ndata-kit antd 6 兼容性检查失败：新增 ${fresh.length} 项。\n`);
        for (const problem of fresh) {
            console.error(`- ${problem.file}:${problem.line} [${problem.rule}] ${problem.detail}`);
        }
        console.error('\n静态 message 请在组件内使用 App.useApp()，组件外由调用方传入 message。');
        console.error('弃用属性请按提示替换；不要往 baseline 添加新例外，除非已有明确清理计划。');
        process.exitCode = 1;
        return;
    }
    console.log(`data-kit antd 6 兼容性检查通过。历史遗留 ${baseline.length} 项，新增 0，已收敛 ${fixedCount} 项。`);
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main();
}
