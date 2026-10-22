import React from 'react';
import { Drawer } from 'antd';
import { SqlVersionView } from './SqlVersionView';

export interface SqlVersionDrawerProps {
    open: boolean;
    sqlId?: number | string;
    sqlName?: string;
    onClose: () => void;
    /** 应用版本成功后回调（供宿主刷新） */
    onAfterRollback?: () => void;
}

/**
 * 版本抽屉（SQLs 管理页等"列表页"使用）：外层 antd Drawer，内容为 SqlVersionView。
 * 在编辑器等"本身已是抽屉"的场景，请直接内嵌 SqlVersionView，避免抽屉套抽屉。
 */
export const SqlVersionDrawer: React.FC<SqlVersionDrawerProps> = ({
    open,
    sqlId,
    sqlName,
    onClose,
    onAfterRollback,
}) => (
    <Drawer
        open={open}
        onClose={onClose}
        closable={false}
        size="80%"
        styles={{
            header: { display: 'none' },
            body: {
                display: 'flex',
                flexDirection: 'column',
                flex: 1,
                minHeight: 0,
            },
        }}
    >
        {open ? (
            <SqlVersionView sqlId={sqlId} sqlName={sqlName} onClose={onClose} onAfterRollback={onAfterRollback} />
        ) : null}
    </Drawer>
);

export { SqlVersionView } from './SqlVersionView';
export type { SqlVersionViewProps } from './SqlVersionView';
