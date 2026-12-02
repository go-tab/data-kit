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
    '@go-tab/data-kit',
    '@visactor/vtable',
];

export default defineConfig({
    base: './',
    build: {
        emptyOutDir: true,
        lib: {
            entry: {
                index: resolve(__dirname, 'src/index.ts'),
                controls: resolve(__dirname, 'src/controls.ts'),
                indicator: resolve(__dirname, 'src/indicator.ts'),
                table: resolve(__dirname, 'src/table.ts'),
                style: resolve(__dirname, 'src/style.ts'),
            },
            formats: ['es'],
            cssFileName: 'style',
        },
        outDir: 'dist',
        rollupOptions: {
            external: externalDeps,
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
