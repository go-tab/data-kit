import React from 'react';
import { defineUbuntuInkTheme } from '../sqlCodeEditorParts/theme';
import { useSqlCodeEditorLifecycle } from '../sqlCodeEditorParts/useSqlCodeEditorLifecycle';
import type { SqlEditorRunRequest } from '../types';

interface SqlCodeEditorProps {
    active: boolean;
    sql: string;
    setSql: (value: string) => void;
    language?: string;
    options?: any;
    readOnly?: boolean;
    onAttemptReadOnlyEdit?: () => void;
    onMount?: (editor: any, monaco: any) => void;
    onSelectionChange?: (hasSelection: boolean) => void;
    /**
     * 提供后编辑器右键菜单出现「运行选中 SQL / 运行整段 SQL / 在查询工作台打开」；
     * 只有持有可执行 SQL（非模板）的宿主才传入。
     */
    onRunSql?: (payload: SqlEditorRunRequest) => void;
}

export const SqlCodeEditor: React.FC<SqlCodeEditorProps> = ({
    active,
    sql,
    setSql,
    language = 'mysql',
    options = {},
    readOnly = false,
    onAttemptReadOnlyEdit,
    onMount,
    onRunSql,
    onSelectionChange,
}) => {
    const { EditorComponent, containerRef, handleChange, handleMount } = useSqlCodeEditorLifecycle({
        active,
        onAttemptReadOnlyEdit,
        onMount,
        onRunSql,
        onSelectionChange,
        sql,
        setSql,
    });

    return (
        <div
            ref={containerRef}
            style={{
                height: '100%',
                minHeight: 0,
                minWidth: 0,
                overflow: 'hidden',
                position: 'relative',
            }}
        >
            {EditorComponent ? (
                <EditorComponent
                    height="100%"
                    beforeMount={defineUbuntuInkTheme}
                    defaultLanguage={language}
                    language={language}
                    theme="ubuntu-ink-theme"
                    defaultValue={sql}
                    onChange={handleChange}
                    onMount={handleMount}
                    loading={
                        <div style={{ padding: 20, color: '#888', textAlign: 'center' }}>正在加载编辑器核心组件...</div>
                    }
                    options={{
                        // 用右侧 minimap 代替主要依赖滚动条的长文定位：鼠标悬停即可拖动视口
                        minimap: {
                            enabled: true,
                            side: 'right',
                            size: 'proportional',
                            showSlider: 'mouseover',
                            renderCharacters: false,
                            maxColumn: 120,
                        },
                        scrollBeyondLastLine: false,
                        mouseWheelScrollSensitivity: 1,
                        scrollbar: {
                            vertical: 'auto',
                            horizontal: 'auto',
                            handleMouseWheel: true,
                            alwaysConsumeMouseWheel: false,
                            verticalScrollbarSize: 8,
                            horizontalScrollbarSize: 8,
                            useShadows: false,
                        },
                        fontSize: 14,
                        wordWrap: 'on',
                        automaticLayout: true,
                        selectOnLineNumbers: true,
                        lineNumbersMinChars: 3,
                        glyphMargin: false,
                        readOnly,
                        ...options,
                    }}
                />
            ) : (
                <div style={{ padding: 20, color: '#888', textAlign: 'center' }}>正在初始化编辑器...</div>
            )}
        </div>
    );
};
