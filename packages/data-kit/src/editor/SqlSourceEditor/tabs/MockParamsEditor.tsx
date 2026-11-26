import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Input, Tooltip } from 'antd';
import React from 'react';

interface MockParamsEditorProps {
    /** SQL 模板引用但参数列表尚未覆盖的键（“按占位符补齐”按钮消费） */
    missingKeys?: string[];
    onChange: (next: Record<string, any>) => void;
    /** 一键补齐：把 missingKeys 以空串写入参数列表 */
    onFillMissing?: () => void;
    isZh: boolean;
    readOnly?: boolean;
    /** 当前 SQL 用到的键，命中行绿色高亮（与只读参数面板口径一致） */
    usedKeys?: string[];
    value: Record<string, any>;
}

const panelStyle: React.CSSProperties = {
    border: '1px solid #d9d9d9',
    borderRadius: 5,
    background: '#fff',
    overflow: 'hidden',
    minHeight: 120,
};

const stringifyValue = (value: unknown) => {
    if (value == null) {
        return '';
    }
    if (typeof value === 'string') {
        return value;
    }
    try {
        return JSON.stringify(value);
    } catch {
        return String(value);
    }
};

/**
 * 管理端「参数列表」编辑器（持久化在 sql_snippets.params）。
 * 数据 API 视角（未挂载看板页面）下，用它给 ${para.*} 模板预设测试值；
 * 真实页面参数由看板页面的全局参数组件提供，运行时可在面板顶部切换取值来源。
 * 支持预设 __* 授权保留键（开发态预览“以某部门/角色看数”）；
 * 发布态运行时服务端会以真实登录与授权结果覆盖这些模拟值。
 */
export const MockParamsEditor: React.FC<MockParamsEditorProps> = ({
    isZh,
    missingKeys = [],
    onChange,
    onFillMissing,
    readOnly = false,
    usedKeys = [],
    value,
}) => {
    const usedSet = React.useMemo(() => new Set(usedKeys), [usedKeys]);
    const entries = React.useMemo(() => Object.entries(value || {}), [value]);
    const missingSet = React.useMemo(() => new Set(missingKeys), [missingKeys]);
    const hasSubjectKeys = React.useMemo(() => entries.some(([key]) => key.startsWith('__')), [entries]);

    const emit = React.useCallback(
        (rows: Array<[string, any]>) => {
            const next: Record<string, any> = {};
            rows.forEach(([key, item]) => {
                const trimmed = key.trim();
                if (trimmed) {
                    next[trimmed] = item;
                }
            });
            onChange(next);
        },
        [onChange],
    );

    const updateRow = (index: number, nextKey: string, nextValue: any) => {
        const rows = entries.map(([key, item], position) => (position === index ? ([nextKey, nextValue] as [string, any]) : ([key, item] as [string, any])));
        emit(rows);
    };

    const removeRow = (index: number) => {
        emit(entries.filter((_, position) => position !== index).map(([key, item]) => [key, item] as [string, any]));
    };

    const addRow = () => {
        emit([...entries.map(([key, item]) => [key, item] as [string, any]), ['', '']]);
    };

    return (
        <div style={panelStyle}>
            {hasSubjectKeys ? (
                <div
                    style={{
                        background: '#eff6ff',
                        borderBottom: '1px solid #bfdbfe',
                        color: '#1e40af',
                        fontSize: 12,
                        lineHeight: 1.6,
                        padding: '4px 10px',
                    }}
                >
                    {isZh
                        ? '身份变量（__*）仅供开发态预览“以某部门/角色看数”；发布态运行时服务端会注入真实身份并无条件覆盖这里的模拟值。'
                        : 'Identity keys (__*) are dev-preview only: at runtime the server injects the real identity and overrides these mock values.'}
                </div>
            ) : null}
            {entries.length === 0 ? (
                <div style={{ color: '#8c8c8c', fontSize: 13, padding: '14px 12px', textAlign: 'center' }}>
                    {isZh ? '暂无参数，可点击下方按钮按 SQL 占位符一键补齐' : 'No params yet; fill them from SQL placeholders below'}
                </div>
            ) : (
                entries.map(([key, item], index) => {
                    const isUsed = usedSet.has(key);
                    const isMissing = missingSet.has(key);
                    const isSubjectKey = key.startsWith('__');
                    return (
                        <div
                            key={`${key || 'empty'}-${index}`}
                            style={{
                                alignItems: 'center',
                                background: isSubjectKey ? '#eff6ff' : isUsed ? '#f0fdf4' : isMissing ? '#fff7ed' : '#fff',
                                borderBottom: index === entries.length - 1 ? 'none' : '1px solid #f0f0f0',
                                display: 'grid',
                                gap: 8,
                                gridTemplateColumns: 'minmax(0, 116px) minmax(0, 1fr) 28px',
                                padding: '8px 10px',
                            }}
                        >
                            <Tooltip
                                title={
                                    isSubjectKey
                                        ? isZh
                                            ? '身份保留键：发布态由服务端注入真实身份并覆盖此模拟值'
                                            : 'Reserved identity key: overridden by the real server-side identity at runtime'
                                        : ''
                                }
                            >
                                <Input
                                    disabled={readOnly}
                                    placeholder={isZh ? '参数名' : 'param key'}
                                    size="small"
                                    status={key && !isUsed ? undefined : key ? undefined : 'error'}
                                    value={key}
                                    onChange={(event) => updateRow(index, event.target.value, item)}
                                />
                            </Tooltip>
                            <Input
                                disabled={readOnly}
                                placeholder={isZh ? '模拟值（测试期预设）' : 'mock value'}
                                size="small"
                                value={stringifyValue(item)}
                                onChange={(event) => updateRow(index, key, event.target.value)}
                            />
                            <Button
                                aria-label={isZh ? '删除参数' : 'Remove param'}
                                disabled={readOnly}
                                icon={<DeleteOutlined />}
                                size="small"
                                type="text"
                                onClick={() => removeRow(index)}
                            />
                        </div>
                    );
                })
            )}
            {!readOnly ? (
                <div style={{ borderTop: entries.length > 0 ? '1px solid #f0f0f0' : 'none', display: 'flex', gap: 8, padding: 8 }}>

                    <Button disabled={entries.some(([key]) => !key.trim())} icon={<PlusOutlined />} size="small" onClick={addRow}>
                        {isZh ? '添加参数' : 'Add param'}
                    </Button>
                    <Tooltip title={isZh ? '把 SQL 模板里 ${para.*} 引用、但参数列表缺失的键一次性补进列表' : 'Add every ${para.*} key used by the SQL but missing from the param list'}>
                        <Button disabled={missingKeys.length === 0} size="small" type={missingKeys.length > 0 ? 'primary' : 'default'} onClick={() => onFillMissing?.()}>
                            {isZh ? `按占位符补齐(${missingKeys.length})` : `Fill from placeholders(${missingKeys.length})`}
                        </Button>
                    </Tooltip>
                    <Tooltip title={isZh ? '改动即刻生效于「运行/预览」；写入数据库需在头部解锁编辑后点「保存」' : 'Edits apply to Run/Preview immediately; persisting needs header unlock + Save'}>
                        <span style={{ color: '#94a3b8', cursor: 'help', fontSize: 12, lineHeight: '24px', marginLeft: 'auto', whiteSpace: 'nowrap' }}>
                            {isZh ? '运行即时生效 · 入库需保存' : 'Live on Run · Save to persist'}
                        </span>
                    </Tooltip>
                </div>
            ) : null}
        </div>
    );
};

export default MockParamsEditor;
