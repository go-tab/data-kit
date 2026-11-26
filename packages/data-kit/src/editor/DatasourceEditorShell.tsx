import { CopyOutlined, ExperimentOutlined, EyeOutlined, ReloadOutlined, SyncOutlined } from '@ant-design/icons';
import { Dropdown, Tag, type MenuProps } from 'antd';
import React from 'react';
import { getDataSourceAppMessage, useDataSourcePageScope, useDataSourceSourceOutputVariables } from '../adapters/context';
import type { DataSourceSourceOutputVariable } from '../adapters/types';
import {
    getPageRefreshTargetCount,
    isPageRefreshRunning,
    runPageRefreshQueue,
} from '../core/pageRefreshQueue';
import type { SqlSourceSectionKey } from './SqlSourceEditor/tabs/SectionTabs';
import { copyTextToClipboard } from './SqlSourceEditor/SqlResultsPanel/helpers';
import { getEmbedLabOpener } from './embedLabRegistry';
import {
    buildSqlSourceEditorHashValue,
    claimSqlSourceEditorHash,
    isSqlSourceEditorHashForSource,
    isSqlSourceEditorOpen,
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
    // 嵌入测试台入口：宿主注入打开器后才渲染（仅开发态），点击跳伴随开发服务调参
    ...(getEmbedLabOpener()
        ? [
              {
                  key: EMBED_LAB_MENU_KEY,
                  icon: <ExperimentOutlined />,
                  label: isZh ? '嵌入测试' : 'Embed Test',
              },
          ]
        : []),
];

/**
 * 产出变量菜单项的 key 前缀；点击时只复制变量名，不透传给宿主的 onMenuClick。
 */
const OUTPUT_VAR_KEY_PREFIX = 'output-var:';
const COPY_SOURCE_ROUTE_KEY = 'copy-source-route';
const EMBED_LAB_MENU_KEY = 'embed-lab';

/** 组件标识缩略：boards/quality-v2/qm2/category-table → qm2/category-table */
const trimSourceKey = (sourceKey?: string) => {
    const segments = (sourceKey || '')
        .trim()
        .replace(/^\/+|\/+$/g, '')
        .split('/')
        .filter(Boolean);
    const scoped = segments[0] === 'boards' ? segments.slice(1) : segments;
    // 去掉 quality-v2 这类版本段，只留业务前缀，便于与 SQL 路由尾段对上号
    const trimmed = scoped[0] && /-v\d+$/i.test(scoped[0]) ? scoped.slice(1) : scoped;
    return trimmed.join('/');
};

/** 产出变量当前值摘要：对象压缩成单行，过长截断 */
const formatOutputValue = (value: unknown, isZh: boolean) => {
    if (value === undefined) {
        return isZh ? '待产生' : 'pending';
    }
    if (value === null) {
        return 'null';
    }
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        const text = String(value);
        return text.length > 28 ? `${text.slice(0, 28)}…` : text;
    }
    try {
        const text = JSON.stringify(value);
        return text && text.length > 28 ? `${text.slice(0, 28)}…` : text || '—';
    } catch {
        return String(value);
    }
};

const monoStyle: React.CSSProperties = {
    fontFamily: 'Consolas, Monaco, monospace',
    fontSize: 12,
};

/**
 * 菜单末尾的「产出变量」分组：先给出组件标识（sourceKey 缩略），
 * 再列出该组件登记的导出变量，让「哪个组件产出了哪些变量」在右键处就能对上号。
 */
const buildOutputVariableGroup = (
    isZh: boolean,
    sourceKey: string | undefined,
    variables: DataSourceSourceOutputVariable[],
): NonNullable<MenuProps['items']>[number] => {
    const shortKey = trimSourceKey(sourceKey);
    const children: MenuProps['items'] =
        variables.length > 0
            ? variables.map((variable) => ({
                  key: `${OUTPUT_VAR_KEY_PREFIX}${variable.key}`,
                  title: isZh ? '点击复制变量名' : 'Click to copy variable name',
                  label: (
                      <div style={{ alignItems: 'center', display: 'flex', gap: 8, minWidth: 0 }}>
                          <code
                              style={{
                                  ...monoStyle,
                                  maxWidth: 260,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                              }}
                          >
                              {variable.key}
                          </code>
                          <span
                              style={{
                                  color: 'rgba(128,128,128,0.9)',
                                  flex: 1,
                                  fontSize: 11,
                                  overflow: 'hidden',
                                  textAlign: 'right',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                              }}
                          >
                              {formatOutputValue(variable.value, isZh)}
                          </span>
                          {variable.scope === 'shared' ? (
                              <Tag color="blue" style={{ fontSize: 10, lineHeight: '16px', marginInlineEnd: 0 }}>
                                  {isZh ? '共享' : 'shared'}
                              </Tag>
                          ) : null}
                      </div>
                  ),
              }))
            : [
                  {
                      key: 'output-var-empty',
                      disabled: true,
                      label: isZh ? '未登记导出变量' : 'No exported variables',
                  },
              ];

    return {
        type: 'group',
        key: 'output-variables',
        label: (
            <div style={{ alignItems: 'center', display: 'flex', gap: 6, minWidth: 0 }}>
                <span style={{ fontSize: 12, fontWeight: 600 }}>{isZh ? '产出变量' : 'Outputs'}</span>
                <Tag style={{ fontSize: 10, lineHeight: '16px', marginInlineEnd: 0 }}>
                    {variables.length}
                </Tag>
                {shortKey ? (
                    <code
                        title={sourceKey}
                        style={{
                            ...monoStyle,
                            color: 'rgba(128,128,128,0.95)',
                            fontSize: 11,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        {shortKey}
                    </code>
                ) : null}
            </div>
        ),
        children,
    };
};

const buildSourceRouteItem = (isZh: boolean, sourceKey: string | undefined): MenuProps['items'] =>
    sourceKey
        ? [
              {
                  key: COPY_SOURCE_ROUTE_KEY,
                  icon: <CopyOutlined />,
                  label: isZh ? '复制数据源路由' : 'Copy Source Route',
              },
          ]
        : [];

// 全页刷新:队列串行执行本面板已登记取数组件的强制刷新,
// 不并发、两条查询间隔 0.5s、前一个成功后才启动下一个;失败即中断。
// scopeKey 限定当前面板:多标签保活时不误刷隐藏看板(无作用域时保持全局语义)。
const runWholePageRefresh = async (isZh: boolean, scopeKey?: string) => {
    if (isPageRefreshRunning(scopeKey)) {
        getDataSourceAppMessage().info(isZh ? '刷新页面正在进行中,请稍候' : 'Page refresh is already running');
        return;
    }

    const total = getPageRefreshTargetCount(scopeKey);
    if (total === 0) {
        getDataSourceAppMessage().warning(isZh ? '当前页面没有可刷新的数据组件' : 'No refreshable data components on this page');
        return;
    }

    getDataSourceAppMessage().info(
        isZh ? `开始刷新页面:共 ${total} 个查询,将逐个执行` : `Refreshing page: ${total} queries, one by one`,
    );
    const result = await runPageRefreshQueue({ scopeKey });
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
    // 仅编辑态才会渲染右键菜单；这里无条件调用（hook 顺序稳定），未注入适配器时返回空数组。
    const outputVariables = useDataSourceSourceOutputVariables(sourceKey);
    const pageScope = useDataSourcePageScope();
    const menuItems = React.useMemo(
        () => [
            ...buildMenuItems(isZh, extraMenuItems),
            { type: 'divider' as const, key: 'output-variables-divider' },
            ...buildSourceRouteItem(isZh, sourceKey),
            // 产出变量放在菜单最下方：操作项优先，变量列表作为末尾的参考信息
            buildOutputVariableGroup(isZh, sourceKey, outputVariables),
        ],
        [extraMenuItems, isZh, outputVariables, sourceKey],
    );
    const openedFromDeepLinkRef = React.useRef(false);
    const copyToClipboard = React.useCallback(
        async (text: string, successText: string) => {
            try {
                await copyTextToClipboard(text);
                getDataSourceAppMessage().success(successText);
            } catch {
                getDataSourceAppMessage().error(isZh ? '复制失败' : 'Copy failed');
            }
        },
        [isZh],
    );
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
                void runWholePageRefresh(isZh, pageScope);
                return;
            }

            if (event.key === EMBED_LAB_MENU_KEY) {
                getEmbedLabOpener()?.({ sourceKey });
                return;
            }

            if (event.key.startsWith(OUTPUT_VAR_KEY_PREFIX)) {
                const variableName = event.key.slice(OUTPUT_VAR_KEY_PREFIX.length);
                void copyToClipboard(variableName, isZh ? `已复制变量名：${variableName}` : `Copied: ${variableName}`);
                return;
            }

            if (event.key === COPY_SOURCE_ROUTE_KEY && sourceKey) {
                void copyToClipboard(sourceKey, isZh ? '已复制数据源路由' : 'Source route copied');
                return;
            }

            onMenuClick?.(event);
        },
        [copyToClipboard, isZh, onMenuClick, openEditor, pageScope, sourceKey],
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
            // 同 source 已有编辑器在屏：这次 hashchange 只是它切页签/视图时的更新广播,
            // 不是新的深链打开请求(认领只对相同 hash 值去重,页签一变就拦不住),跳过。
            if (isSqlSourceEditorOpen(sourceKey)) {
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
        <Dropdown
            menu={{ items: menuItems, onClick: handleMenuClick, style: { maxHeight: 420, overflowY: 'auto' } }}
            trigger={['contextMenu']}
        >
            {childNode}
        </Dropdown>
    );
};
