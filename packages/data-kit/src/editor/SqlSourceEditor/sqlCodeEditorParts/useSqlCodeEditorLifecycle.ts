import React from 'react';
import { loadMonacoEditor } from '../monaco/monacoRuntime';
import type { SqlEditorRunRequest } from '../types';
import { defineUbuntuInkTheme } from './theme';

type MonacoEditorComponent = (typeof import('@monaco-editor/react'))['default'];

interface UseSqlCodeEditorLifecycleOptions {
    active: boolean;
    onAttemptReadOnlyEdit?: () => void;
    onMount?: (editor: any, monaco: any) => void;
    onRunSql?: (payload: SqlEditorRunRequest) => void;
    onSelectionChange?: (hasSelection: boolean) => void;
    sql: string;
    setSql: (value: string) => void;
}

// Monaco setup, layout and external value syncing are bundled here so the
// component file can stay focused on rendering props into the editor.
export const useSqlCodeEditorLifecycle = ({
    active,
    onAttemptReadOnlyEdit,
    onMount,
    onRunSql,
    onSelectionChange,
    sql,
    setSql,
}: UseSqlCodeEditorLifecycleOptions) => {
    const [EditorComponent, setEditorComponent] = React.useState<MonacoEditorComponent | null>(null);
    const containerRef = React.useRef<HTMLDivElement | null>(null);
    const editorRef = React.useRef<any>(null);
    const monacoRef = React.useRef<any>(null);
    const isComposingRef = React.useRef(false);
    const lastEmittedValueRef = React.useRef(sql);
    const onAttemptReadOnlyEditRef = React.useRef(onAttemptReadOnlyEdit);
    const onRunSqlRef = React.useRef(onRunSql);
    // 编辑器实例就绪标记：右键菜单项需要在 mount 之后动态注册/注销。
    const [editorReady, setEditorReady] = React.useState(false);

    React.useEffect(() => {
        onAttemptReadOnlyEditRef.current = onAttemptReadOnlyEdit;
    }, [onAttemptReadOnlyEdit]);

    React.useEffect(() => {
        onRunSqlRef.current = onRunSql;
    }, [onRunSql]);

    React.useEffect(() => {
        let alive = true;

        const ensureMonacoReady = async () => {
            const { EditorComponent: LoadedEditor } = await loadMonacoEditor();
            if (alive) {
                setEditorComponent(() => LoadedEditor);
            }
        };

        void ensureMonacoReady();

        return () => {
            alive = false;
        };
    }, []);

    React.useEffect(() => {
        lastEmittedValueRef.current = sql;
    }, [sql]);

    const relayoutEditor = React.useCallback(() => {
        const editor = editorRef.current;
        const container = containerRef.current;
        if (!editor || !container) {
            return;
        }

        const { width, height } = container.getBoundingClientRect();
        if (width <= 0 || height <= 0) {
            return;
        }

        editor.layout({
            width: Math.floor(width),
            height: Math.floor(height),
        });
        editor.render?.();
    }, []);

    React.useEffect(() => {
        if (!active) {
            return;
        }

        const frameId = window.requestAnimationFrame(() => {
            relayoutEditor();
        });

        return () => {
            window.cancelAnimationFrame(frameId);
        };
    }, [active, relayoutEditor]);

    React.useEffect(() => {
        const container = containerRef.current;
        if (!container || typeof ResizeObserver === 'undefined') {
            return;
        }

        const observer = new ResizeObserver(() => {
            relayoutEditor();
        });
        observer.observe(container);

        return () => {
            observer.disconnect();
        };
    }, [relayoutEditor]);

    const handleMount = React.useCallback(
        (editor: any, monaco: any) => {
            editorRef.current = editor;
            monacoRef.current = monaco;
            defineUbuntuInkTheme(monaco);

            const reportSelection = () => {
                const selection = editor.getSelection?.();
                const hasSelection =
                    !!selection &&
                    (selection.startLineNumber !== selection.endLineNumber ||
                        selection.startColumn !== selection.endColumn);
                onSelectionChange?.(hasSelection);
            };

            reportSelection();
            editor.onDidChangeCursorSelection?.(reportSelection);
            // monaco 在只读状态拦截输入时会触发该事件，正是「请打开编辑开关」提示出现时。
            editor.onDidAttemptReadOnlyEdit?.(() => {
                onAttemptReadOnlyEditRef.current?.();
            });
            const editorDomNode = editor.getDomNode?.();
            if (editorDomNode) {
                const handleCompositionStart = () => {
                    isComposingRef.current = true;
                };
                const handleCompositionEnd = () => {
                    isComposingRef.current = false;
                };
                editorDomNode.addEventListener('compositionstart', handleCompositionStart);
                editorDomNode.addEventListener('compositionend', handleCompositionEnd);
                editor.onDidDispose?.(() => {
                    editorDomNode.removeEventListener('compositionstart', handleCompositionStart);
                    editorDomNode.removeEventListener('compositionend', handleCompositionEnd);
                });
            }
            window.requestAnimationFrame(() => {
                relayoutEditor();
            });
            setEditorReady(true);
            onMount?.(editor, monaco);
        },
        [onMount, onSelectionChange, relayoutEditor],
    );

    // 可执行 SQL 视图下挂「运行选中 / 运行整段 / 在查询工作台打开」右键项；
    // 切回模板视图（onRunSql 变为 undefined）时立即注销，避免模板 SQL 被误执行。
    // 前两项就地执行（结果进下方结果面板），第三项才跳宿主查询工作台，
    // 与 DBeaver 的「就地执行 vs 在新标签页执行」区分一致。
    const runSqlEnabled = Boolean(onRunSql);
    React.useEffect(() => {
        const editor = editorRef.current;
        if (!editorReady || !runSqlEnabled || !editor) {
            return;
        }

        const readSelectedSql = (target: any) => {
            const selection = target.getSelection?.();
            const model = target.getModel?.();
            if (!selection || !model) {
                return '';
            }
            return model.getValueInRange(selection) || '';
        };
        const readFullSql = (target: any) => target.getModel?.()?.getValue?.() ?? '';

        const runSelected = editor.addAction?.({
            id: 'gobi.run-selected-sql',
            label: '运行选中 SQL',
            contextMenuGroupId: '9_cutcopypaste',
            contextMenuOrder: 10,
            precondition: 'editorHasSelection',
            run: (target: any) => {
                const text = readSelectedSql(target);
                if (!text.trim()) {
                    return;
                }
                onRunSqlRef.current?.({ mode: 'selection', sql: text, target: 'inline' });
            },
        });
        const runFull = editor.addAction?.({
            id: 'gobi.run-full-sql',
            label: '运行整段 SQL',
            contextMenuGroupId: '9_cutcopypaste',
            contextMenuOrder: 11,
            run: (target: any) => {
                const text = readFullSql(target);
                if (!text.trim()) {
                    return;
                }
                onRunSqlRef.current?.({ mode: 'full', sql: text, target: 'inline' });
            },
        });
        const openWorkspace = editor.addAction?.({
            id: 'gobi.open-sql-workspace',
            label: '在查询工作台打开',
            contextMenuGroupId: '9_cutcopypaste',
            contextMenuOrder: 12,
            run: (target: any) => {
                const text = readFullSql(target);
                if (!text.trim()) {
                    return;
                }
                onRunSqlRef.current?.({ mode: 'full', sql: text, target: 'workspace' });
            },
        });

        return () => {
            runSelected?.dispose?.();
            runFull?.dispose?.();
            openWorkspace?.dispose?.();
        };
    }, [editorReady, runSqlEnabled]);

    React.useEffect(() => {
        const editor = editorRef.current;
        if (!editor || isComposingRef.current) {
            return;
        }

        const currentValue = editor.getValue?.() ?? '';
        if (currentValue === sql || currentValue === lastEmittedValueRef.current) {
            return;
        }

        const model = editor.getModel?.();
        if (!model) {
            editor.setValue?.(sql);
            return;
        }

        const selection = editor.getSelection?.();
        // Monaco 只读模式下 editor.executeEdits() 会被拒绝(返回 false,内容不变),
        // 而「可执行 SQL」视图正是只读的,会导致切到该视图后编辑区仍停留在模板内容。
        // 因此绕过 editor 层,直接通过 model 替换全文。
        model.pushEditOperations(
            [],
            [{ range: model.getFullModelRange(), text: sql, forceMoveMarkers: true }],
            () => null,
        );
        if (selection) {
            editor.setSelection?.(selection);
        }
    }, [sql]);

    const handleChange = React.useCallback(
        (value?: string) => {
            const nextValue = value || '';
            lastEmittedValueRef.current = nextValue;
            setSql(nextValue);
        },
        [setSql],
    );

    return {
        EditorComponent,
        containerRef,
        handleChange,
        handleMount,
    };
};
