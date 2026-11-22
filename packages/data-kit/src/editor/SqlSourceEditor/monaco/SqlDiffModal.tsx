import { Modal, Spin } from 'antd';
import React from 'react';
import { loadMonacoEditor } from './monacoRuntime';
import { defineUbuntuInkTheme } from '../sqlCodeEditorParts/theme';

type MonacoDiffEditorComponent = (typeof import('@monaco-editor/react'))['DiffEditor'];

interface SqlDiffModalProps {
    compiledSql: string;
    isZh: boolean;
    onClose: () => void;
    open: boolean;
    templateSql: string;
}

const legendRowStyle: React.CSSProperties = {
    alignItems: 'center',
    display: 'flex',
    fontSize: 12,
    fontWeight: 600,
    marginBottom: 6,
};

// monaco DiffEditor 惰性加载:首次打开对照弹窗时才加载 diff 编辑器组件
const SqlDiffEditorBody: React.FC<{ compiledSql: string; isZh: boolean; templateSql: string }> = ({
    compiledSql,
    isZh,
    templateSql,
}) => {
    const [DiffEditorComponent, setDiffEditorComponent] = React.useState<MonacoDiffEditorComponent | null>(null);

    React.useEffect(() => {
        let alive = true;
        void loadMonacoEditor().then(({ DiffEditorComponent: LoadedDiffEditor, monaco }) => {
            defineUbuntuInkTheme(monaco);
            if (alive) {
                setDiffEditorComponent(() => LoadedDiffEditor);
            }
        });
        return () => {
            alive = false;
        };
    }, []);

    if (!DiffEditorComponent) {
        return (
            <div style={{ alignItems: 'center', display: 'flex', height: '100%', justifyContent: 'center' }}>
                <Spin />
            </div>
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            <div style={legendRowStyle}>
                <span style={{ color: '#b45309', flex: 1, minWidth: 0 }}>
                    {isZh ? '模板（含参数占位）' : 'Template (with params)'}
                </span>
                <span style={{ color: '#0e837a', flex: 1, minWidth: 0, paddingLeft: 12 }}>
                    {isZh ? '可执行 SQL（参数已替换）' : 'Executable SQL (params replaced)'}
                </span>
            </div>
            <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
                <DiffEditorComponent
                    height="100%"
                    language="mysql"
                    modified={compiledSql}
                    original={templateSql}
                    theme="ubuntu-ink-theme"
                    options={{
                        automaticLayout: true,
                        fontSize: 13,
                        minimap: { enabled: false },
                        readOnly: true,
                        renderSideBySide: true,
                        scrollBeyondLastLine: false,
                        wordWrap: 'on',
                    }}
                />
            </div>
        </div>
    );
};

/**
 * 「模板 ⇄ 可执行 SQL」对照弹窗(monaco DiffEditor)
 * 左侧为带 ${param} 占位的模板,右侧为参数替换后的可执行 SQL,均只读。
 */
export const SqlDiffModal: React.FC<SqlDiffModalProps> = ({ compiledSql, isZh, onClose, open, templateSql }) => (
    <Modal
        footer={null}
        onCancel={onClose}
        open={open}
        title={isZh ? '模板 ⇄ 可执行 SQL 对照' : 'Template ⇄ Executable SQL'}
        width="92vw"
        styles={{
            body: {
                height: '72vh',
                minHeight: 480,
                overflow: 'hidden',
                paddingBlockStart: 12,
            },
        }}
    >
        <SqlDiffEditorBody compiledSql={compiledSql} isZh={isZh} templateSql={templateSql} />
    </Modal>
);
