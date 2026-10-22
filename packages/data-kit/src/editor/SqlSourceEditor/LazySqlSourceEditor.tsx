import { ConfigProvider, theme as antdTheme } from 'antd';
import React from 'react';
import { useDataSourceBoardRuntimeMode } from '../../adapters';
import type { SqlSourceEditorProps } from './types';

const SqlSourceEditorLazy = React.lazy(async () => {
    const module = await import('./');
    return {
        default: module.SqlSourceEditor,
    };
});

export const LazySqlSourceEditor: React.FC<SqlSourceEditorProps> = (props) => {
    const { editingEnabled } = useDataSourceBoardRuntimeMode();

    if (!editingEnabled || !props.visible) {
        return null;
    }

    return (
        <React.Suspense fallback={null}>
            {/* 编辑器抽屉本体是固定浅色设计（布局内硬编码 #fff 表面）；宿主控件可能包着
                dark ConfigProvider（如研发板截止日期控件）。注意嵌套 Provider 的主题是"合并"
                语义——只换 algorithm 的话，外层显式覆写的 colorBgElevated/colorText/colorPrimary
                等暗色 token 仍会渗透进来，因此必须 inherit:false 切断继承，
                保证任何入口打开的抽屉 title/整体色调完全一致。 */}
            <ConfigProvider theme={{ algorithm: antdTheme.defaultAlgorithm, inherit: false }}>
                <SqlSourceEditorLazy {...props} />
            </ConfigProvider>
        </React.Suspense>
    );
};
