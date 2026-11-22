import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Button, Empty, Input, Modal, Popover, Segmented, Select, Spin, Tooltip, Typography, message } from 'antd';
import { ArrowLeftOutlined, CloseOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useDataSourceServices } from '../../adapters';
import { loadMonacoEditor } from '../SqlSourceEditor/monaco/monacoRuntime';
import { defineUbuntuInkTheme } from '../SqlSourceEditor/sqlCodeEditorParts/theme';

type MonacoDiffEditorComponent = (typeof import('@monaco-editor/react'))['DiffEditor'];
type VersionScope = 'sql' | 'meta';

// 工作区不是真实版本，用 0 作为下拉框哨兵值。
const WORKING_VERSION = 0;

interface VersionSummary {
    id: number;
    version_no: number;
    change_type: string;
    source: string;
    source_version?: number | null;
    change_note?: string;
    created_by?: number | null;
    created_by_name?: string;
    created_at?: string;
}

const CHANGE_TYPE_LABELS: Record<string, string> = {
    create: '新建',
    update: '修改',
    rollback: '应用版本',
    delete: '删除',
    system: '系统',
    backfill: '基线',
    catchup: '对账',
    manual: '手动保存',
    working: '工作区',
};

function formatTime(value?: string) {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

function versionTextOf(scope: VersionScope, detail: any) {
    if (!detail) return '';
    if (scope === 'sql') {
        return String(detail.sql_text ?? '');
    }
    const value = detail.config_text ?? detail.meta;
    if (typeof value === 'string') return value;
    if (value == null) return '';
    try {
        return JSON.stringify(value, null, 2);
    } catch {
        return String(value);
    }
}

export interface SqlVersionViewProps {
    sqlId?: number | string;
    sqlName?: string;
    /** 工作区是否有未保存修改：有则禁用创建版本/应用版本，避免快照或覆盖错内容。 */
    dirty?: boolean;
    /** 传入时显示「返回编辑」按钮（用于在编辑器抽屉内嵌切换视图） */
    onBack?: () => void;
    /** 传入时在标题栏右侧显示关闭按钮（由宿主接管抽屉关闭） */
    onClose?: () => void;
    /** 应用版本成功后回调（供宿主刷新） */
    onAfterRollback?: () => void;
}

/**
 * 版本对照面板（不含抽屉外壳，可内嵌进任意容器）。
 *
 * 普通保存不会产生版本；用户在这里显式「创建版本」才会得到新快照。
 * 标题栏：返回编辑 + 名称 + scope 切换 + 创建版本 + 关闭；
 * 主体：左右两块各自的版本选择器 + Monaco DiffEditor，默认「最新版本 vs 工作区」。
 */
export const SqlVersionView: React.FC<SqlVersionViewProps> = ({ sqlId, sqlName, dirty = false, onBack, onClose, onAfterRollback }) => {
    const services = useDataSourceServices();
    const listVersions = services.listSQLVersions;
    const getVersion = services.getSQLVersion;
    const rollback = services.rollbackSQL;
    const createVersion = services.createSQLVersion;
    const updateVersionNote = services.updateSQLVersionNote;
    const getSQL = services.getSQL;
    const supported = typeof listVersions === 'function' && typeof getVersion === 'function';

    const [DiffEditorComponent, setDiffEditorComponent] = React.useState<MonacoDiffEditorComponent | null>(null);
    const [scope, setScope] = useState<VersionScope>('sql');
    const [enabled, setEnabled] = useState(true);
    const [items, setItems] = useState<VersionSummary[]>([]);
    const [currentVersion, setCurrentVersion] = useState(0);
    const [versionA, setVersionA] = useState<number | undefined>();
    const [versionB, setVersionB] = useState<number | undefined>();
    const [detailA, setDetailA] = useState<any>(null);
    const [detailB, setDetailB] = useState<any>(null);
    const [workingDetail, setWorkingDetail] = useState<any>(null);
    const [applying, setApplying] = useState(false);
    const [creating, setCreating] = useState(false);
    const [createOpen, setCreateOpen] = useState(false);
    const [createNote, setCreateNote] = useState('');
    const [noteEditing, setNoteEditing] = useState<{ versionNo: number; note: string } | null>(null);
    const [savingNote, setSavingNote] = useState(false);

    // 惰性加载 monaco DiffEditor
    React.useEffect(() => {
        if (DiffEditorComponent || !supported) {
            return;
        }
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
    }, [DiffEditorComponent, supported]);

    const fetchWorkingDetail = useCallback(async () => {
        if (sqlId == null || typeof getSQL !== 'function') {
            return null;
        }
        try {
            const data = await getSQL(sqlId);
            if (!data) return null;
            return {
                change_type: 'working',
                sql_text: data.sql_text,
                meta: data.meta,
                config_text: data.config_text,
            };
        } catch {
            return null;
        }
    }, [sqlId, getSQL]);

    const load = useCallback(async () => {
        if (sqlId == null || !supported || !listVersions) return;
        try {
            const [res, working] = await Promise.all([
                listVersions(sqlId, scope, 1, 200),
                fetchWorkingDetail(),
            ]);
            setEnabled(res?.enabled !== false);
            setCurrentVersion(res?.current_version || 0);
            const list: VersionSummary[] = res?.items || [];
            setItems(list);
            setWorkingDetail(working);
            const latest = list.length ? list[0].version_no : undefined;
            setVersionA(latest);
            setVersionB(working ? WORKING_VERSION : latest);
        } catch (e) {
            message.error('加载版本失败');
        }
    }, [sqlId, scope, supported, listVersions, fetchWorkingDetail]);

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        if (versionA == null) {
            setDetailA(null);
            return;
        }
        if (versionA === WORKING_VERSION) {
            setDetailA(workingDetail);
            return;
        }
        if (sqlId == null || !getVersion) {
            setDetailA(null);
            return;
        }
        let alive = true;
        getVersion(sqlId, versionA, scope)
            .then((detail: any) => {
                if (alive) setDetailA(detail);
            })
            .catch(() => {
                if (alive) setDetailA(null);
            });
        return () => {
            alive = false;
        };
    }, [sqlId, versionA, scope, getVersion, workingDetail]);

    useEffect(() => {
        if (versionB == null) {
            setDetailB(null);
            return;
        }
        if (versionB === WORKING_VERSION) {
            setDetailB(workingDetail);
            return;
        }
        if (sqlId == null || !getVersion) {
            setDetailB(null);
            return;
        }
        let alive = true;
        getVersion(sqlId, versionB, scope)
            .then((detail: any) => {
                if (alive) setDetailB(detail);
            })
            .catch(() => {
                if (alive) setDetailB(null);
            });
        return () => {
            alive = false;
        };
    }, [sqlId, versionB, scope, getVersion, workingDetail]);

    const applyVersion = useCallback(
        async (versionNo?: number) => {
            if (sqlId == null || versionNo == null || versionNo === WORKING_VERSION || !rollback) return;
            setApplying(true);
            try {
                const res = await rollback(sqlId, { scope, version: versionNo });
                if (res?.version && res.version !== versionNo) {
                    message.success(`已应用 v${versionNo}，生成 v${res.version}`);
                } else {
                    message.info(`当前内容已与 v${versionNo} 一致，无需应用`);
                }
                await load();
                onAfterRollback?.();
            } catch (e) {
                message.error('应用版本失败');
            } finally {
                setApplying(false);
            }
        },
        [sqlId, scope, rollback, load, onAfterRollback],
    );

    const confirmApplyVersion = useCallback(
        (versionNo?: number) => {
            if (versionNo == null || versionNo === WORKING_VERSION) return;
            Modal.confirm({
                title: `应用 v${versionNo}？`,
                content: '会把该版本内容写回当前数据源，并生成一个新版本；历史版本不会被删除。',
                okText: '应用',
                cancelText: '取消',
                onOk: () => applyVersion(versionNo),
            });
        },
        [applyVersion],
    );

    const doCreateVersion = useCallback(async () => {
        if (sqlId == null || !createVersion) return;
        setCreating(true);
        try {
            const note = createNote.trim();
            const res = await createVersion(sqlId, { scope, note: note || undefined });
            if (res?.created === false) {
                message.info(`工作区内容与 v${res.version} 一致，无需创建`);
            } else {
                message.success(`已创建 v${res?.version ?? currentVersion + 1}`);
            }
            setCreateOpen(false);
            setCreateNote('');
            await load();
        } catch (e) {
            message.error('创建版本失败');
        } finally {
            setCreating(false);
        }
    }, [sqlId, createVersion, scope, createNote, currentVersion, load]);

    const saveNote = useCallback(async () => {
        if (sqlId == null || !noteEditing || !updateVersionNote) return;
        setSavingNote(true);
        try {
            await updateVersionNote(sqlId, noteEditing.versionNo, { scope, note: noteEditing.note.trim() });
            message.success('版本名称已更新');
            setNoteEditing(null);
            await load();
        } catch (e) {
            message.error('更新版本名称失败');
        } finally {
            setSavingNote(false);
        }
    }, [sqlId, noteEditing, updateVersionNote, scope, load]);

    const options = useMemo(
        () => [
            ...items.map((item) => {
                const typeLabel = CHANGE_TYPE_LABELS[item.change_type] || item.change_type;
                const name = (item.change_note || '').trim();
                return {
                    value: item.version_no,
                    label: [
                        `v${item.version_no}`,
                        name && name !== typeLabel ? name : '',
                        typeLabel,
                        item.version_no === currentVersion ? '最新' : '',
                        formatTime(item.created_at),
                    ]
                        .filter(Boolean)
                        .join(' · '),
                };
            }),
            ...(workingDetail ? [{ value: WORKING_VERSION, label: '工作区（未建版本）' }] : []),
        ],
        [currentVersion, items, workingDetail],
    );

    const renderPaneHeader = (side: '左侧' | '右侧', versionNo: number | undefined, detail: any) => {
        const isWorking = versionNo === WORKING_VERSION;
        const setVersion = side === '左侧' ? setVersionA : setVersionB;
        return (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, padding: '6px 4px' }}>
                <Typography.Text type="secondary" style={{ flexShrink: 0 }}>
                    {side}
                </Typography.Text>
                <Select
                    size="small"
                    style={{ flex: 1, minWidth: 120 }}
                    value={versionNo}
                    options={options}
                    placeholder="选择版本"
                    showSearch
                    optionFilterProp="label"
                    onChange={(value) => setVersion(value as number)}
                />
                {!isWorking && detail?.change_note ? (
                    <Typography.Text type="secondary" ellipsis style={{ maxWidth: 160 }}>
                        {detail.change_note}
                    </Typography.Text>
                ) : null}
                {!isWorking && versionNo != null && updateVersionNote ? (
                    <Tooltip title="编辑版本名称">
                        <Button
                            size="small"
                            type="text"
                            icon={<EditOutlined />}
                            aria-label="编辑版本名称"
                            onClick={() => setNoteEditing({ versionNo, note: detail?.change_note || '' })}
                        />
                    </Tooltip>
                ) : null}
                {!isWorking ? (
                    <Tooltip title={dirty ? '有未保存修改，应用版本会覆盖当前草稿；请先保存' : '应用该版本'}>
                        <Button
                            size="small"
                            disabled={!rollback || versionNo == null || dirty}
                            loading={applying}
                            onClick={() => confirmApplyVersion(versionNo)}
                        >
                            应用
                        </Button>
                    </Tooltip>
                ) : null}
            </div>
        );
    };

    const createPopover = createVersion ? (
        <Popover
            open={createOpen}
            onOpenChange={(open) => {
                setCreateOpen(open);
                if (!open) setCreateNote('');
            }}
            trigger="click"
            placement="bottomLeft"
            content={
                <div style={{ width: 280 }}>
                    <Typography.Text type="secondary">
                        把工作区当前内容保存为 v{currentVersion + 1}
                    </Typography.Text>
                    <Input
                        autoFocus
                        placeholder="版本名称（可选，例如：合同口径修复）"
                        value={createNote}
                        maxLength={40}
                        showCount
                        onChange={(e) => setCreateNote(e.target.value)}
                        onPressEnter={() => void doCreateVersion()}
                        style={{ marginTop: 8 }}
                    />
                    <Typography.Text type="secondary" style={{ display: 'block', marginTop: 6, fontSize: 12 }}>
                        用于版本列表快速筛选；留空时记为「手动保存」。
                    </Typography.Text>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
                        <Button size="small" onClick={() => setCreateOpen(false)}>
                            取消
                        </Button>
                        <Button size="small" type="primary" loading={creating} onClick={() => void doCreateVersion()}>
                            创建
                        </Button>
                    </div>
                </div>
            }
        >
            <Button size="small" icon={<PlusOutlined />}>
                创建版本
            </Button>
        </Popover>
    ) : null;

    const createVersionControl = !createVersion ? null : dirty ? (
        <Tooltip title="有未保存修改，请先保存后再创建版本">
            <span style={{ display: 'inline-flex' }}>
                <Button size="small" icon={<PlusOutlined />} disabled>
                    创建版本
                </Button>
            </span>
        </Tooltip>
    ) : (
        createPopover
    );

    const header = (
        <div
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                flexShrink: 0,
                minWidth: 0,
                padding: '10px 20px',
                borderBottom: '1px solid #f0f0f0',
            }}
        >
            {onBack ? (
                <Tooltip title="返回编辑">
                    <Button type="text" icon={<ArrowLeftOutlined />} aria-label="返回编辑" onClick={onBack} />
                </Tooltip>
            ) : null}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0, flexShrink: 1 }}>
                <Typography.Text strong style={{ fontSize: 16, whiteSpace: 'nowrap' }}>
                    版本对照
                </Typography.Text>
                {sqlName || sqlId ? (
                    <Typography.Text type="secondary" ellipsis style={{ maxWidth: 360 }}>
                        {sqlName || `SQL #${sqlId}`}
                    </Typography.Text>
                ) : null}
            </div>
            <Segmented
                size="small"
                value={scope}
                options={[
                    { label: 'SQL 正文', value: 'sql' },
                    { label: '配置 / 事件', value: 'meta' },
                ]}
                onChange={(key) => setScope(key as VersionScope)}
            />
            {enabled ? createVersionControl : null}
            <span style={{ flex: 1 }} />
            {onClose ? (
                <Tooltip title="关闭">
                    <Button type="text" icon={<CloseOutlined />} aria-label="关闭" onClick={onClose} />
                </Tooltip>
            ) : null}
        </div>
    );

    let body: React.ReactNode;
    if (!supported) {
        body = (
            <Alert
                type="info"
                showIcon
                title="当前环境未接入版本管理"
                description="需要宿主注入 services.listSQLVersions / getSQLVersion / rollbackSQL（应用版本）适配器方法。"
            />
        );
    } else if (!enabled) {
        body = (
            <Alert
                type="info"
                showIcon
                title="当前环境尚未启用版本管理"
                description="需先执行数据库结构迁移（make migrate-schema APPLY=1）建好版本表，之后才能手动创建版本。"
            />
        );
    } else if (items.length === 0) {
        body = <Empty description={createVersion ? '暂无版本记录，点击上方「创建版本」保存当前内容' : '暂无版本记录'} />;
    } else {
        body = (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 12 }}>
                    {renderPaneHeader('左侧', versionA, detailA)}
                    {renderPaneHeader('右侧', versionB, detailB)}
                </div>
                <div style={{ flex: 1, minHeight: 0, border: '1px solid #eef0f3', borderRadius: 4, overflow: 'hidden' }}>
                    {!DiffEditorComponent ? (
                        <div style={{ display: 'flex', alignItems: 'center', height: '100%', justifyContent: 'center' }}>
                            <Spin />
                        </div>
                    ) : (
                        <DiffEditorComponent
                            height="100%"
                            language={scope === 'sql' ? 'sql' : 'json'}
                            modified={versionTextOf(scope, detailB)}
                            options={{
                                readOnly: true,
                                originalEditable: false,
                                renderSideBySide: true,
                                minimap: { enabled: false },
                                scrollBeyondLastLine: false,
                                fontSize: 12,
                                wordWrap: 'on',
                                automaticLayout: true,
                                renderOverviewRuler: false,
                            }}
                            original={versionTextOf(scope, detailA)}
                            theme="ubuntu-ink-theme"
                        />
                    )}
                </div>
            </div>
        );
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            {header}
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: '8px 20px 16px' }}>
                {dirty ? (
                    <Alert
                        action={onBack ? <Button size="small" onClick={onBack}>返回编辑</Button> : undefined}
                        description="版本快照只包含已保存内容。请返回编辑保存后再创建版本；应用版本也已暂时禁用。"
                        showIcon
                        style={{ marginBottom: 8 }}
                        title="当前有未保存修改"
                        type="warning"
                    />
                ) : null}
                {body}
            </div>
            <Modal
                open={noteEditing != null}
                title={noteEditing ? `编辑 v${noteEditing.versionNo} 版本名称` : '编辑版本名称'}
                okText="保存"
                cancelText="取消"
                confirmLoading={savingNote}
                onOk={() => void saveNote()}
                onCancel={() => setNoteEditing(null)}
                destroyOnHidden
            >
                <Input
                    value={noteEditing?.note ?? ''}
                    maxLength={40}
                    showCount
                    placeholder="版本名称（可选，例如：合同口径修复）"
                    onChange={(e) =>
                        setNoteEditing((current) => (current ? { ...current, note: e.target.value } : current))
                    }
                />
            </Modal>
        </div>
    );
};
