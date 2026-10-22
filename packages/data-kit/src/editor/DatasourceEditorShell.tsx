import { Dropdown, type MenuProps } from 'antd';
import { EyeOutlined, ReloadOutlined, SyncOutlined } from '@ant-design/icons';
import React from 'react';
import { getDataSourceAppMessage } from '../adapters/context';
import {
    getPageRefreshTargetCount,
    isPageRefreshRunning,
    runPageRefreshQueue,
} from '../core/pageRefreshQueue';
import type { SqlSourceSectionKey } from './SqlSourceEditor/SectionTabs';
import {
    buildSqlSourceEditorHashValue,
    claimSqlSourceEditorHash,
    isSqlSourceEditorHashForSource,
    writeSqlSourceEditorHash,
} from './SqlSourceEditor/deepLink';

export interface DatasourceEditorShellProps {
    children: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
    defaultSourceTab?: SqlSourceSectionKey;
    enableMacEditorHotkey?: boolean;
    editingEnabled?: boolean;
    extraMenuItems?: MenuProps['items'];
    isZh?: boolean;
    onEdit: () => void;
    onMenuClick?: MenuProps['onClick'];
    sourceKey?: string;
}

const isApplePlatform = () => {
    if (typeof window === 'undefined') {
        return false;
    }

    const navigatorData = window.navigator as Navigator & {
        userAgentData?: {
            platform?: string;
        };
    };
    const platform = navigatorData.userAgentData?.platform || window.navigator.userAgent || '';
    return /Mac|iPhone|iPad|iPod/i.test(platform);
};

const isDatasourceEditorHotkey = (event: React.KeyboardEvent<HTMLElement>) =>
    isApplePlatform() &&
    event.metaKey &&
    event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === 'e';

const isDatasourceEditorWindowHotkey = (event: KeyboardEvent) =>
    isApplePlatform() &&
    event.metaKey &&
    event.shiftKey &&
    !event.altKey &&
    event.key.toLowerCase() === 'e';

let activeEditorRequest: (() => void) | null = null;

const decorateExtraMenuItems = (items: MenuProps['items'] = []): MenuProps['items'] =>
    items.map((item) => {
        if (!item || typeof item !== 'object' || Array.isArray(item) || !('key' in item)) {
            return item;
        }
        if (item.key !== 'refresh') {
            return item;
        }
        return { icon: <ReloadOutlined />, ...item };
    });

const buildMenuItems = (isZh: boolean, extraMenuItems: MenuProps['items'] = []): MenuProps['items'] => [
    {
        key: 'edit',
        icon: <EyeOutlined />,
        label: isZh ? '查看数据' : 'View Data',
    },
    ...decorateExtraMenuItems(extraMenuItems),
    {
        key: 'refresh-page',
        icon: <SyncOutlined />,
        label: isZh ? '刷新页面' : 'Refresh Page',
    },
];

// 全页刷新:队列串行执行页面上所有已登记取数组件的强制刷新,
// 不并发、两条查询间隔 0.5s、前一个成功后才启动下一个;失败即中断。
const runWholePageRefresh = async (isZh: boolean) => {
    if (isPageRefreshRunning()) {
        getDataSourceAppMessage().info(isZh ? '刷新页面正在进行中,请稍候' : 'Page refresh is already running');
        return;
    }

    const total = getPageRefreshTargetCount();
    if (total === 0) {
        getDataSourceAppMessage().warning(isZh ? '当前页面没有可刷新的数据组件' : 'No refreshable data components on this page');
        return;
    }

    getDataSourceAppMessage().info(
        isZh ? `开始刷新页面:共 ${total} 个查询,将逐个执行` : `Refreshing page: ${total} queries, one by one`,
    );
    const result = await runPageRefreshQueue();
    if (result.failedLabel !== undefined || result.error !== undefined) {
        getDataSourceAppMessage().error(
            isZh
                ? `刷新页面中断:第 ${result.succeeded + 1}/${result.total} 个查询(${result.failedLabel})失败,后续查询未执行`
                : `Page refresh aborted: query ${result.succeeded + 1}/${result.total} (${result.failedLabel}) failed`,
        );
        return;
    }

    getDataSourceAppMessage().success(
        isZh ? `刷新页面完成:${result.succeeded}/${result.total} 个查询成功` : `Page refresh done: ${result.succeeded}/${result.total}`,
    );
};

export const DatasourceEditorShell: React.FC<DatasourceEditorShellProps> = ({
    children,
    defaultSourceTab = 'data',
    enableMacEditorHotkey = false,
    editingEnabled = false,
    extraMenuItems,
    isZh = true,
    onEdit,
    onMenuClick,
    sourceKey,
}) => {
    const menuItems = React.useMemo(() => buildMenuItems(isZh, extraMenuItems), [extraMenuItems, isZh]);
    const openedFromDeepLinkRef = React.useRef(false);
    const openEditor = React.useCallback(() => {
        if (sourceKey) {
            openedFromDeepLinkRef.current = true;
            // 先认领即将写入的 hash,再触发广播:
            // 避免页面上其他同 sourceKey 的 shell 响应 hashchange 重复打开编辑器
            claimSqlSourceEditorHash(buildSqlSourceEditorHashValue(sourceKey, defaultSourceTab));
            writeSqlSourceEditorHash(sourceKey, defaultSourceTab);
        }
        onEdit();
    }, [defaultSourceTab, onEdit, sourceKey]);
    const handleMenuClick: MenuProps['onClick'] = React.useCallback(
        (event) => {
            if (event.key === 'edit') {
                openEditor();
                return;
            }

            if (event.key === 'refresh-page') {
                void runWholePageRefresh(isZh);
                return;
            }

            onMenuClick?.(event);
        },
        [isZh, onMenuClick, openEditor],
    );

    React.useEffect(() => {
        if (!editingEnabled || !sourceKey) {
            openedFromDeepLinkRef.current = false;
            return;
        }

        const handleHashChange = () => {
            if (!isSqlSourceEditorHashForSource(sourceKey)) {
                openedFromDeepLinkRef.current = false;
                return;
            }
            if (openedFromDeepLinkRef.current) {
                return;
            }
            // 认领失败 = 已有其他同 sourceKey 的 shell 响应过这次深链,跳过
            if (!claimSqlSourceEditorHash()) {
                return;
            }
            openedFromDeepLinkRef.current = true;
            onEdit();
        };

        handleHashChange();
        window.addEventListener('hashchange', handleHashChange);
        return () => window.removeEventListener('hashchange', handleHashChange);
    }, [editingEnabled, onEdit, sourceKey]);

    const childNode = React.useMemo(() => {
        if (!editingEnabled || !enableMacEditorHotkey) {
            return children;
        }

        const activateCurrentEditor = () => {
            activeEditorRequest = openEditor;
        };
        const originalContextMenuCapture = children.props.onContextMenuCapture as React.MouseEventHandler<HTMLElement> | undefined;
        const originalFocusCapture = children.props.onFocusCapture as React.FocusEventHandler<HTMLElement> | undefined;
        const originalMouseDown = children.props.onMouseDown as React.MouseEventHandler<HTMLElement> | undefined;
        const originalMouseDownCapture = children.props.onMouseDownCapture as React.MouseEventHandler<HTMLElement> | undefined;
        const originalKeyDown = children.props.onKeyDown as React.KeyboardEventHandler<HTMLElement> | undefined;

        return React.cloneElement(children, {
            onContextMenuCapture: (event: React.MouseEvent<HTMLElement>) => {
                originalContextMenuCapture?.(event);
                activateCurrentEditor();
            },
            onFocusCapture: (event: React.FocusEvent<HTMLElement>) => {
                originalFocusCapture?.(event);
                activateCurrentEditor();
            },
            onMouseDown: (event: React.MouseEvent<HTMLElement>) => {
                originalMouseDown?.(event);
                event.currentTarget.focus();
            },
            onMouseDownCapture: (event: React.MouseEvent<HTMLElement>) => {
                originalMouseDownCapture?.(event);
                activateCurrentEditor();
            },
            onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
                originalKeyDown?.(event);
                if (event.defaultPrevented || !isDatasourceEditorHotkey(event)) {
                    return;
                }

                event.preventDefault();
                event.stopPropagation();
                openEditor();
            },
            tabIndex: children.props.tabIndex ?? 0,
        });
    }, [children, editingEnabled, enableMacEditorHotkey, openEditor]);

    React.useEffect(() => {
        if (!editingEnabled || !enableMacEditorHotkey) {
            return;
        }

        const onWindowKeyDown = (event: KeyboardEvent) => {
            if (activeEditorRequest !== openEditor || !isDatasourceEditorWindowHotkey(event)) {
                return;
            }

            event.preventDefault();
            openEditor();
        };

        window.addEventListener('keydown', onWindowKeyDown);
        return () => {
            window.removeEventListener('keydown', onWindowKeyDown);
            if (activeEditorRequest === openEditor) {
                activeEditorRequest = null;
            }
        };
    }, [editingEnabled, enableMacEditorHotkey, openEditor]);

    if (!editingEnabled) {
        return childNode;
    }

    return (
        <Dropdown menu={{ items: menuItems, onClick: handleMenuClick }} trigger={['contextMenu']}>
            {childNode}
        </Dropdown>
    );
};
