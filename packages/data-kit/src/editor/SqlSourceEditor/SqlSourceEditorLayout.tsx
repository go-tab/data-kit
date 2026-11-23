import React from 'react';
import type { SqlSourceSaveOptions } from '../../core/sqlSource';
import { SqlEditorDrawerLayout } from '../SqlEditorDrawerLayout';
import { HeaderTitle } from './header/HeaderTitle';
import type { SqlSourceSectionKey } from './tabs/SectionTabs';
import type { SqlSourceEditorConfig, SqlSourceEditorMode } from './types';

interface SqlSourceEditorLayoutProps {
    activeSection: SqlSourceSectionKey;
    blockedEditTick: number;
    cancelLabel: string;
    content: React.ReactNode;
    defaultResultHeight: number;
    editShortcutHint: string;
    editUnlocked: boolean;
    editorConfig?: SqlSourceEditorConfig;
    /** 标题栏内联观测 chip（新鲜度条），由宿主注入语言与路由上下文 */
    freshness?: React.ReactNode;
    hasSelection: boolean;
    /** 值由控件内置 UI 产生（日期/时间类屏级参数控件）：封闭数据页签与运行/预览入口 */
    builtinValueUi: boolean;
    mode?: SqlSourceEditorMode;
    onClose: () => void;
    onSave: () => void;
    onSaveAsVersion?: (note: string) => Promise<boolean>;
    onSectionChange: (key: SqlSourceSectionKey) => void;
    onToggleEdit: () => void;
    onOpenVersions?: () => void;
    showVersions?: boolean;
    overlay?: React.ReactNode;
    overlayTitle?: React.ReactNode;
    overlayOwnChrome?: boolean;
    open: boolean;
    results: React.ReactNode;
    saveLabel: string;
    saveShortcutHint: string;
    title: React.ReactNode;
    width: number | string;
    editorState: {
        apiRoute: string;
        compiling: boolean;
        datasourceId?: number;
        description: string;
        handleOk: (options?: SqlSourceSaveOptions) => Promise<boolean>;
        handlePreview: () => Promise<void>;
        handleRun: () => Promise<void>;
        mainTable: string;
        name: string;
        running: boolean;
        setApiRoute: (value: string) => void;
        setDatasourceId: (value: number | undefined) => void;
        setDescription: (value: string) => void;
        setMainTable: (value: string) => void;
        setName: (value: string) => void;
        setSql: (value: string) => void;
        setTopicId: (value: number | null | undefined) => void;
        topicId?: number | null;
        updateMeta: (meta: Record<string, any>) => void;
        usedParamKeys: string[];
        meta?: {
            config?: Record<string, any>;
        };
    };
}

export const SqlSourceEditorLayout: React.FC<SqlSourceEditorLayoutProps> = ({
    activeSection,
    blockedEditTick,
    cancelLabel,
    content,
    defaultResultHeight,
    editShortcutHint,
    editUnlocked,
    editorConfig,
    editorState,
    freshness,
    hasSelection,
    builtinValueUi,
    mode = 'drawer',
    onClose,
    onSave,
    onSaveAsVersion,
    onSectionChange,
    onToggleEdit,
    onOpenVersions,
    showVersions,
    overlay,
    overlayTitle,
    overlayOwnChrome,
    open,
    results,
    saveLabel,
    saveShortcutHint,
    title,
    width,
}) => (
    <SqlEditorDrawerLayout
        title={
            <HeaderTitle
                activeKey={activeSection}
                blockedEditTick={blockedEditTick}
                compiling={editorState.compiling}
                editShortcutHint={editShortcutHint}
                editUnlocked={editUnlocked}
                freshness={freshness}
                hasSelection={hasSelection}
                dataTabDisabled={builtinValueUi}
                onChange={onSectionChange}
                onCompile={editorState.handlePreview}
                onToggleEdit={onToggleEdit}
                onRun={editorState.handleRun}
                onSave={onSave}
                onSaveAsVersion={onSaveAsVersion}
                onOpenVersions={onOpenVersions}
                showVersions={showVersions}
                running={editorState.running}
                title={title}
            />
        }
        open={open}
        onClose={onClose}
        onSave={onSave}
        overlay={overlay}
        overlayTitle={overlayTitle}
        overlayOwnChrome={overlayOwnChrome}
        cancelLabel={cancelLabel}
        saveLabel={saveLabel}
        saveShortcutHint={saveShortcutHint}
        defaultResultHeight={defaultResultHeight}
        width={width}
        mode={mode}
        controls={null}
        editor={content}
        results={results}
    />
);
