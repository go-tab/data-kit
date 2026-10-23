import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const externalDeps = [
    'react',
    'react/jsx-runtime',
    'react-dom',
    'antd',
    '@ant-design/icons',
    'react-i18next',
    'i18next',
    '@tanstack/react-query',
    '@monaco-editor/react',
    'monaco-editor',
];

// monaco 的子路径（如 monaco-editor/languages/features/json/register.js）也要外部化：
// 否则 rollup 会把 json 语言服务连同 editor.api 一起内联进 dist，宿主拿到的会是另一份
// languages 注册表，JSON 诊断配置就落到空处了。
const isExternal = (id: string) => externalDeps.includes(id) || id.startsWith('monaco-editor/');

export default defineConfig({
    base: './',
    build: {
        emptyOutDir: true,
        lib: {
            entry: {
                index: resolve(__dirname, 'src/index.ts'),
                core: resolve(__dirname, 'src/core.ts'),
                description: resolve(__dirname, 'src/description.ts'),
                editor: resolve(__dirname, 'src/editor.ts'),
                hooks: resolve(__dirname, 'src/hooks.ts'),
                selectors: resolve(__dirname, 'src/selectors.ts'),
                style: resolve(__dirname, 'src/style.ts'),
            },
            formats: ['es'],
            cssFileName: 'style',
        },
        outDir: 'dist',
        rollupOptions: {
            external: isExternal,
            output: {
                assetFileNames: (assetInfo) => {
                    const name = assetInfo.name || '';
                    if (name.endsWith('.css')) {
                        return 'style.css';
                    }
                    return 'assets/[name]-[hash][extname]';
                },
                chunkFileNames: 'chunks/[name]-[hash].js',
                entryFileNames: '[name].js',
            },
        },
        sourcemap: false,
    },
});
