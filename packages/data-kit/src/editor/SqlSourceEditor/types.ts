import type React from 'react';
import type {
    SqlSourceColumnConfig,
    SqlSourceDraft,
    SqlSourceKind,
    SqlSourceSaveOptions,
    SqlSourceTopicOption,
} from '../../core/sqlSource';

export interface SqlSourceEditorConfig {
    /** 覆盖数据源抽屉宽度（CSS 尺寸，如 '92vw'/'1440px'）；缺省见 SQL_EDITOR_DRAWER_DEFAULT_WIDTH。 */
    drawerWidth?: number | string;
    controlKind?: string;
    defaultResultHeight?: number;
    defaultConfigHint?: React.ReactNode;
    defaultConfigText?: string;
    kind: SqlSourceKind;
    /** 覆盖详情页里展示的组件类型文案（独立接口页可传「数据接口」）。 */
    kindLabel?: string;
    lockApiRoute?: boolean;
    /**
     * 值的产生方式，缺省 'sql'。
     * 'builtin-ui'：控件值由自带 UI（内置日历/固定下拉）在前端产生，SQL 不参与运行时，
     * 编辑器据此封闭「数据」页签与运行/预览入口，只保留展示配置与事件。
     * 仅日期/时间类屏级参数控件（date_picker、month_picker、week_picker、year_select、
     * month_select）应声明此值；indicator/chart/table 等 SQL 驱动组件不受影响。
     */
    valueOrigin?: 'sql' | 'builtin-ui';
    tableColumns?: SqlSourceColumnConfig[];
    title?: React.ReactNode;
}

export interface SqlSourceEditorProps {
    visible: boolean;
    onClose: () => void;
    onSave: (draft: SqlSourceDraft, options?: SqlSourceSaveOptions) => Promise<boolean>;
    datasources: Array<{ id: number; name: string }>;
    topicOptions: SqlSourceTopicOption[];
    initialSourceDraft: SqlSourceDraft;
    params?: Record<string, any>;
    editorConfig?: SqlSourceEditorConfig;
    sourceKey?: string;
}

export type SqlSourceEditorMode = 'drawer' | 'page';
