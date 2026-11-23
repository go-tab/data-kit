import {
    AppstoreOutlined,
    CaretRightFilled,
    DatabaseOutlined,
    DownOutlined,
    EditOutlined,
    HistoryOutlined,
    LockOutlined,
    EyeOutlined,
    SettingOutlined,
    ThunderboltOutlined,
} from '@ant-design/icons';
import { Button, Dropdown, Input, Modal, Space, Tooltip, Typography, theme } from 'antd';
import React from 'react';
import type { SqlSourceSectionKey } from '../tabs/SectionTabs';

// 经典软盘轮廓:上方写保护口 + 下方标签,与工具栏其它线性图标保持一致。
const FloppySaveIcon: React.FC = () => (
    <svg
        viewBox="0 0 24 24"
        width="1em"
        height="1em"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
    >
        <path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
        <path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7" />
        <path d="M7 3v4a1 1 0 0 0 1 1h7" />
    </svg>
);

// 内置 UI 值来源控件（日期/时间类屏级参数）封闭数据页签时的置灰提示：
// 采用「可见的否定」而非直接隐藏——tab 还在但明确告知原因，避免新人误以为功能缺失。
const DATA_TAB_DISABLED_HINT = '值由控件内置 UI 在前端产生，SQL 不参与运行时——本控件不提供 SQL 数据区';

interface HeaderTitleProps {
    activeKey: SqlSourceSectionKey;
    blockedEditTick?: number;
    editShortcutHint?: string;
    compiling: boolean;
    editUnlocked: boolean;
    /** 标题栏内联观测 chip（新鲜度条）：标题与页签导航之间，余量内省略不挤导航 */
    freshness?: React.ReactNode;
    hasSelection: boolean;
    /** 数据页签置灰不可点（值由控件内置 UI 产生的日期/时间类控件）；运行/预览入口同时隐藏 */
    dataTabDisabled?: boolean;
    onChange: (key: SqlSourceSectionKey) => void;
    onCompile: () => void;
    onRun: () => void;
    onSave: () => void;
    onSaveAsVersion?: (note: string) => Promise<boolean>;
    onToggleEdit: () => void;
    onOpenVersions?: () => void;
    showVersions?: boolean;
    running: boolean;
    title: React.ReactNode;
}

export const HeaderTitle: React.FC<HeaderTitleProps> = ({
    activeKey,
    blockedEditTick = 0,
    editShortcutHint,
    compiling,
    editUnlocked,
    freshness,
    hasSelection,
    dataTabDisabled,
    onChange,
    onCompile,
    onRun,
    onSave,
    onSaveAsVersion,
    onToggleEdit,
    onOpenVersions,
    showVersions,
    running,
    title,
}) => {
    const { token } = theme.useToken();
    const editButtonRef = React.useRef<HTMLButtonElement | HTMLAnchorElement | null>(null);
    const editPulseRef = React.useRef<Animation | null>(null);
    const [editTooltipOpen, setEditTooltipOpen] = React.useState(false);
    const [editHintOpen, setEditHintOpen] = React.useState(false);
    const [saveVersionOpen, setSaveVersionOpen] = React.useState(false);
    const [saveVersionNote, setSaveVersionNote] = React.useState('');
    const [savingVersion, setSavingVersion] = React.useState(false);

    const handleSaveAsVersion = React.useCallback(async () => {
        if (!onSaveAsVersion) return;
        setSavingVersion(true);
        try {
            const saved = await onSaveAsVersion(saveVersionNote);
            if (saved) {
                setSaveVersionOpen(false);
                setSaveVersionNote('');
            }
        } finally {
            setSavingVersion(false);
        }
    }, [onSaveAsVersion, saveVersionNote]);

    // 只读编辑器被输入时：编辑开关连亮两次，并短暂弹出「点击解锁编辑」，
    // 让用户既收到反馈，也知道该点哪里。
    React.useEffect(() => {
        if (!blockedEditTick) return;
        setEditHintOpen(true);
        const timer = window.setTimeout(() => setEditHintOpen(false), 1800);
        const node = editButtonRef.current as HTMLElement | null;
        if (node && typeof node.animate === 'function') {
            const pulseColor = token.colorPrimary;
            editPulseRef.current?.cancel();
            editPulseRef.current = node.animate(
                [
                    { backgroundColor: 'transparent', boxShadow: `0 0 0 0 ${pulseColor}00`, color: '#334155', offset: 0 },
                    { backgroundColor: `${pulseColor}22`, boxShadow: `0 0 0 4px ${pulseColor}33`, color: pulseColor, transform: 'scale(1.06)', offset: 0.12 },
                    { backgroundColor: 'transparent', boxShadow: `0 0 0 0 ${pulseColor}00`, color: '#334155', transform: 'scale(1)', offset: 0.3 },
                    { backgroundColor: `${pulseColor}22`, boxShadow: `0 0 0 4px ${pulseColor}33`, color: pulseColor, transform: 'scale(1.06)', offset: 0.52 },
                    { backgroundColor: 'transparent', boxShadow: `0 0 0 0 ${pulseColor}00`, color: '#334155', transform: 'scale(1)', offset: 0.7 },
                    { backgroundColor: 'transparent', boxShadow: `0 0 0 0 ${pulseColor}00`, color: '#334155', transform: 'scale(1)', offset: 1 },
                ],
                { duration: 1400, easing: 'ease-in-out' },
            );
        }
        return () => window.clearTimeout(timer);
    }, [blockedEditTick, token.colorPrimary]);

    React.useEffect(() => {
        if (!editUnlocked) return;
        setEditHintOpen(false);
        editPulseRef.current?.cancel();
    }, [editUnlocked]);

    const topRowStyle: React.CSSProperties = {
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        minWidth: 0,
        width: '100%',
        flexWrap: 'nowrap',
    };
    const actionGroupStyle: React.CSSProperties = {
        flexWrap: 'nowrap',
        justifyContent: 'flex-start',
        flexShrink: 0,
    };
    const sectionNavStyle: React.CSSProperties = {
        marginLeft: 'auto',
        flexShrink: 0,
    };
    const settingsDividerStyle: React.CSSProperties = {
        width: 1,
        height: 18,
        margin: '0 6px',
        background: 'rgba(15, 23, 42, 0.12)',
        flexShrink: 0,
    };
    const actionButtonStyle: React.CSSProperties = {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 32,
        height: 32,
        padding: 0,
        border: 'none',
        borderRadius: 5,
        background: 'transparent',
        boxShadow: 'none',
        color: '#334155',
        fontSize: 15,
        transition: 'color 0.18s ease, background-color 0.18s ease',
    };
    const activeActionButtonStyle: React.CSSProperties = {
        ...actionButtonStyle,
        color: token.colorPrimary,
        background: 'rgba(22, 119, 255, 0.08)',
    };
    const primaryActionButtonStyle: React.CSSProperties = {
        ...actionButtonStyle,
        color: token.colorPrimary,
        background: 'rgba(22, 119, 255, 0.12)',
    };
    const hoverActionBackground = 'rgba(22, 119, 255, 0.08)';
    const primaryHoverActionBackground = 'rgba(22, 119, 255, 0.14)';

    // disabledHint 非空时渲染置灰不可点态：tooltip 说明封闭原因，hover 不再高亮
    const renderNavButton = (
        key: SqlSourceSectionKey,
        icon: React.ReactNode,
        label: string,
        disabledHint?: string,
    ) => {
        const active = activeKey === key;
        const disabled = Boolean(disabledHint);
        return (
            <Tooltip
                key={key}
                title={disabled ? disabledHint : label}
                placement="bottom"
                mouseEnterDelay={0.3}
                trigger={['hover', 'focus']}
            >
                <span style={{ display: 'inline-flex', cursor: disabled ? 'not-allowed' : undefined }}>
                    <Button
                        type="text"
                        icon={icon}
                        disabled={disabled}
                        onClick={() => onChange(key)}
                        aria-label={label}
                        aria-current={active ? 'page' : undefined}
                        style={
                            disabled
                                ? { ...actionButtonStyle, color: '#b0b8c4' }
                                : active
                                ? activeActionButtonStyle
                                : actionButtonStyle
                        }
                        onMouseEnter={(event) => {
                            if (disabled) return;
                            event.currentTarget.style.color = token.colorPrimary;
                            event.currentTarget.style.background = hoverActionBackground;
                        }}
                        onMouseLeave={(event) => {
                            if (disabled) return;
                            event.currentTarget.style.color = active ? token.colorPrimary : '#334155';
                            event.currentTarget.style.background = active ? hoverActionBackground : 'transparent';
                        }}
                    />
                </span>
            </Tooltip>
        );
    };

    return (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                minWidth: 0,
                width: '100%',
                overflow: 'hidden',
            }}
        >
            <div style={topRowStyle}>
                <Space size={6} style={actionGroupStyle}>
                    <Tooltip
                        title={
                            editHintOpen && !editUnlocked
                                ? '点击解锁编辑'
                                : editUnlocked
                                ? `退出编辑${editShortcutHint ? `（${editShortcutHint}）` : ''}`
                                : `编辑${editShortcutHint ? `（${editShortcutHint}）` : ''}`
                        }
                        open={editTooltipOpen || editHintOpen}
                        onOpenChange={setEditTooltipOpen}
                        placement="bottom"
                        mouseEnterDelay={0.3}
                        trigger={['hover', 'focus']}
                    >
                        <span style={{ display: 'inline-flex' }}>
                            <Button
                                ref={editButtonRef}
                                type="text"
                                onClick={onToggleEdit}
                                aria-label={editUnlocked ? '退出编辑' : '编辑'}
                                icon={
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                        {editUnlocked ? (
                                            <span
                                                aria-hidden
                                                style={{
                                                    width: 6,
                                                    height: 6,
                                                    borderRadius: '50%',
                                                    background: token.colorPrimary,
                                                    flexShrink: 0,
                                                }}
                                            />
                                        ) : null}
                                        {editUnlocked ? <LockOutlined /> : <EditOutlined />}
                                    </span>
                                }
                                style={editUnlocked ? activeActionButtonStyle : actionButtonStyle}
                                onMouseEnter={(event) => {
                                    event.currentTarget.style.color = token.colorPrimary;
                                    event.currentTarget.style.background = hoverActionBackground;
                                }}
                                onMouseLeave={(event) => {
                                    event.currentTarget.style.color = editUnlocked ? token.colorPrimary : '#334155';
                                    event.currentTarget.style.background = editUnlocked ? hoverActionBackground : 'transparent';
                                }}
                            />
                        </span>
                    </Tooltip>
                    <span style={{ display: 'inline-flex' }}>
                        <Tooltip
                            title={editUnlocked ? '保存（不创建版本）' : '保存（先点击编辑解锁）'}
                            placement="bottom"
                            mouseEnterDelay={0.3}
                            trigger={['hover', 'focus']}
                        >
                            <Button
                                type="text"
                                icon={<FloppySaveIcon />}
                                onClick={onSave}
                                disabled={!editUnlocked}
                                aria-label="保存"
                                style={{
                                    ...actionButtonStyle,
                                    borderTopRightRadius: editUnlocked && onSaveAsVersion ? 0 : 5,
                                    borderBottomRightRadius: editUnlocked && onSaveAsVersion ? 0 : 5,
                                }}
                                onMouseEnter={(event) => {
                                    event.currentTarget.style.color = token.colorPrimary;
                                    event.currentTarget.style.background = hoverActionBackground;
                                }}
                                onMouseLeave={(event) => {
                                    event.currentTarget.style.color = '#334155';
                                    event.currentTarget.style.background = 'transparent';
                                }}
                            />
                        </Tooltip>
                        {editUnlocked && onSaveAsVersion ? (
                            <Dropdown
                                menu={{
                                    items: [{ key: 'save-version', label: '保存并创建版本…' }],
                                    onClick: ({ key }) => {
                                        if (key === 'save-version') {
                                            setSaveVersionNote('');
                                            setSaveVersionOpen(true);
                                        }
                                    },
                                }}
                                placement="bottomRight"
                                trigger={['click']}
                            >
                                <Button
                                    aria-label="更多保存操作"
                                    icon={<DownOutlined style={{ fontSize: 10 }} />}
                                    style={{
                                        ...actionButtonStyle,
                                        width: 18,
                                        padding: 0,
                                        color: '#64748b',
                                        borderTopLeftRadius: 0,
                                        borderBottomLeftRadius: 0,
                                    }}
                                    type="text"
                                />
                            </Dropdown>
                        ) : null}
                    </span>
                    {!dataTabDisabled ? (
                        <>
                            <Tooltip title="运行" placement="bottom" mouseEnterDelay={0.3} trigger={['hover', 'focus']}>
                                <span style={{ display: 'inline-flex' }}>
                                    <Button
                                        type="text"
                                        icon={<CaretRightFilled />}
                                        onClick={onRun}
                                        loading={running}
                                        aria-label="运行"
                                        style={primaryActionButtonStyle}
                                        onMouseEnter={(event) => {
                                            event.currentTarget.style.color = token.colorPrimary;
                                            event.currentTarget.style.background = primaryHoverActionBackground;
                                        }}
                                        onMouseLeave={(event) => {
                                            event.currentTarget.style.color = token.colorPrimary;
                                            event.currentTarget.style.background = 'rgba(22, 119, 255, 0.12)';
                                        }}
                                    />
                                </span>
                            </Tooltip>
                            {activeKey !== 'config' ? (
                                <Tooltip
                                    title="预览"
                                    placement="bottom"
                                    mouseEnterDelay={0.3}
                                    trigger={['hover', 'focus']}
                                >
                                    <span style={{ display: 'inline-flex' }}>
                                        <Button
                                            type="text"
                                            icon={<EyeOutlined />}
                                            onClick={onCompile}
                                            loading={compiling}
                                            aria-label="预览"
                                            style={actionButtonStyle}
                                            onMouseEnter={(event) => {
                                                event.currentTarget.style.color = token.colorPrimary;
                                                event.currentTarget.style.background = hoverActionBackground;
                                            }}
                                            onMouseLeave={(event) => {
                                                event.currentTarget.style.color = '#334155';
                                                event.currentTarget.style.background = 'transparent';
                                            }}
                                        />
                                    </span>
                                </Tooltip>
                            ) : null}
                        </>
                    ) : null}
                    {showVersions ? (
                        <Tooltip title="版本（查看 / 对比 / 创建 / 应用）" placement="bottom" mouseEnterDelay={0.3} trigger={['hover', 'focus']}>
                            <span style={{ display: 'inline-flex' }}>
                                <Button
                                    type="text"
                                    icon={<HistoryOutlined />}
                                    onClick={onOpenVersions}
                                    aria-label="历史版本"
                                    style={actionButtonStyle}
                                    onMouseEnter={(event) => {
                                        event.currentTarget.style.color = token.colorPrimary;
                                        event.currentTarget.style.background = hoverActionBackground;
                                    }}
                                    onMouseLeave={(event) => {
                                        event.currentTarget.style.color = '#334155';
                                        event.currentTarget.style.background = 'transparent';
                                    }}
                                />
                            </span>
                        </Tooltip>
                    ) : null}
                </Space>
                {/* 标题渲染在功能键组之后：按钮位置锚定最左、不受标题长度影响，
                    宿主传入超长标题时只在余量内省略号截断，防止布局被挤动（防误传设计）。 */}
                {title ? (
                    <span
                        style={{
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            fontSize: 16,
                            color: '#1f1f1f',
                            flexShrink: 1,
                            minWidth: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                        }}
                    >
                        {title}
                    </span>
                ) : null}
                {freshness ? (
                    <span style={{ display: 'inline-flex', flexShrink: 1, minWidth: 0, overflow: 'hidden' }}>
                        {freshness}
                    </span>
                ) : null}
                <Space size={2} style={sectionNavStyle}>
                    {renderNavButton(
                        'data',
                        <DatabaseOutlined />,
                        '数据',
                        dataTabDisabled ? DATA_TAB_DISABLED_HINT : undefined,
                    )}
                    {renderNavButton('config', <AppstoreOutlined />, '展示')}
                    {renderNavButton('event', <ThunderboltOutlined />, '事件')}
                </Space>
                <span aria-hidden style={settingsDividerStyle} />
                {renderNavButton('details', <SettingOutlined />, '详情与设置')}
            </div>
            {onSaveAsVersion ? (
                <Modal
                    cancelText="取消"
                    confirmLoading={savingVersion}
                    destroyOnHidden
                    okText="保存并创建"
                    width={460}
                    onCancel={() => {
                        if (savingVersion) return;
                        setSaveVersionOpen(false);
                        setSaveVersionNote('');
                    }}
                    onOk={() => void handleSaveAsVersion()}
                    open={saveVersionOpen}
                    title="保存并创建版本"
                >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <div
                            style={{
                                padding: '10px 12px',
                                border: '1px solid #e2e8f0',
                                borderRadius: 6,
                                background: '#f8fafc',
                                color: '#64748b',
                                fontSize: 12,
                                lineHeight: 1.7,
                            }}
                        >
                            将保存当前修改，并为「SQL 正文」和「配置 / 事件」各创建一个版本快照，保存后立即生效。
                        </div>
                        <div>
                            <div style={{ marginBottom: 6, color: '#334155', fontWeight: 600 }}>版本名称</div>
                            <Input
                                autoFocus
                                maxLength={40}
                                onChange={(event) => setSaveVersionNote(event.target.value)}
                                onPressEnter={() => void handleSaveAsVersion()}
                                placeholder="例如：合同口径修复 / A-B 对比方案"
                                showCount
                                value={saveVersionNote}
                            />
                            <Typography.Text type="secondary" style={{ display: 'block', marginTop: 6, fontSize: 12 }}>
                                用于版本列表快速筛选；留空时记为「手动保存」。
                            </Typography.Text>
                        </div>
                    </div>
                </Modal>
            ) : null}
        </div>
    );
};
