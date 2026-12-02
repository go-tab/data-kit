import { IndicatorSqlEditor } from './SqlEditor';
import { Sparkline } from './Sparkline';
import type { IndicatorDataSourceProps, IndicatorRow } from './types';
import {
    buildDefaultSqlSourceMeta,
    DatasourceEditorShell,
    runSqlSourceEvent,
    useDataSourceAdapters,
    useDataSourceBoardRuntimeMode,
    useSqlSourceRows,
    type SqlSourceConfigData,
} from '@go-tab/data-kit';
import { type MenuProps } from 'antd';
import React from 'react';
import { useTranslation } from 'react-i18next';

/** 行选择：空行回退 fallbackRow；rowFilter 命中首条匹配行，未命中显示空态（不回退 rows[0]）；缺省 rows[0] */
const selectIndicatorRow = (
    rows: IndicatorRow[],
    config: SqlSourceConfigData,
    fallbackRow?: IndicatorRow,
): IndicatorRow | null => {
    if (rows.length === 0) {
        return fallbackRow ?? null;
    }
    const filter = config.rowFilter;
    if (filter?.field) {
        return rows.find((row) => String(row[filter.field as string]) === String(filter.value)) ?? null;
    }
    return rows[0];
};

const readRowText = (row: IndicatorRow | null, field: string): string => {
    const value = row?.[field];
    return value === undefined || value === null ? '' : String(value);
};

const toFiniteNumber = (raw: unknown): number | null => {
    if (raw === undefined || raw === null || raw === '') {
        return null;
    }
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
};

/** 趋势值：接受数组或 JSON 数组字符串；解析失败/不足 2 个有限数字不渲染 */
const parseTrendValues = (raw: unknown): number[] | null => {
    let list: unknown = raw;
    if (typeof raw === 'string') {
        try {
            list = JSON.parse(raw);
        } catch {
            return null;
        }
    }
    if (!Array.isArray(list)) {
        return null;
    }
    const values = list.map(toFiniteNumber).filter((value): value is number => value !== null);
    return values.length >= 2 ? values : null;
};

/** 字号键：数字按 px，字符串原样（CSS 尺寸） */
const toCssSize = (value: number | string | undefined, fallback: number): number | string => {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === 'string' && value.trim()) {
        return value;
    }
    return fallback;
};

/**
 * IndicatorDataSource：标准指标卡引擎（契约对齐 TableDataSource）。
 * 内部取数（kind=indicator）+ 编辑壳/刷新壳/developer-release 门控与表格组件同款；
 * 数据/文案/颜色全走配置，板级只保留装饰（icon/className/style）与空行兜底（fallbackRow）。
 */
export function IndicatorDataSource({
    binding,
    defaultMeta,
    defaultSql,
    params,
    fallbackRow,
    icon,
    className,
    style,
}: IndicatorDataSourceProps) {
    const { t, i18n } = useTranslation();
    const adapters = useDataSourceAdapters();
    const { editingEnabled } = useDataSourceBoardRuntimeMode();
    const [modalVisible, setModalVisible] = React.useState(false);
    const isZh = i18n.resolvedLanguage?.startsWith('zh') ?? true;
    const builtInMeta = React.useMemo(() => buildDefaultSqlSourceMeta('indicator'), []);
    const resolvedDefaultMeta = React.useMemo(
        () => ({
            ...builtInMeta,
            ...(defaultMeta || {}),
            config: {
                ...(builtInMeta.config || {}),
                ...((defaultMeta as any)?.config || {}),
            },
        }),
        [builtInMeta, defaultMeta],
    );
    const {
        rows,
        loading,
        loadError,
        datasources,
        topicOptions,
        sourceDraft,
        fetchRows,
        handleSaveSource,
        reloadDatasources,
    } = useSqlSourceRows<IndicatorRow>({
        binding,
        defaultSql,
        defaultMeta: resolvedDefaultMeta,
        kind: 'indicator',
        params,
    });

    React.useEffect(() => {
        if (rows.length > 0) {
            void runSqlSourceEvent(
                sourceDraft.meta?.event,
                {
                    kind: 'indicator',
                    phase: 'dataLoaded',
                    payload: { rows },
                    params,
                },
                adapters,
            );
        }
    }, [adapters, params, rows, sourceDraft.meta?.event]);

    React.useEffect(() => {
        if (loadError) {
            void runSqlSourceEvent(
                sourceDraft.meta?.event,
                {
                    kind: 'indicator',
                    phase: 'loadError',
                    error: loadError,
                    params,
                },
                adapters,
            );
        }
    }, [adapters, loadError, params, sourceDraft.meta?.event]);

    const openEditor = React.useCallback(() => {
        reloadDatasources();
        setModalVisible(true);
    }, [reloadDatasources]);

    const handleMenuClick: MenuProps['onClick'] = (event) => {
        if (event.key === 'refresh') {
            fetchRows(true);
        }
    };
    const extraMenuItems: MenuProps['items'] = [{ key: 'refresh', label: t('indicator.refresh_data') }];

    const config: SqlSourceConfigData = sourceDraft.meta?.config || {};
    const row = selectIndicatorRow(rows, config, fallbackRow);
    const title = (typeof config.title === 'string' && config.title.trim())
        || readRowText(row, config.titleField || 'indicator_title')
        || binding.name;
    const valueText = row ? readRowText(row, config.valueField || 'indicator_value') : '';
    const unitText = readRowText(row, config.unitField || 'indicator_unit');
    const yoy = toFiniteNumber(row?.[config.yoyField || 'indicator_yoy']);
    const trendValues = parseTrendValues(row?.[config.trendField || 'indicator_trend']);
    const displayValue = loading && !row ? '…' : (valueText || (row ? '—' : (config.emptyText || '暂无数据')));

    // 视觉兜底浅色；深色板由 defaultMeta.config 给默认值。显式配置键优先于板级 style。
    const cardBgColor = config.cardBgColor || '#ffffff';
    const labelColor = config.labelColor || '#6b7280';
    const valueColor = config.valueColor || '#111827';
    const unitColor = config.unitColor || '#6b7280';
    const yoyUpColor = config.yoyUpColor || '#16a34a';
    const yoyDownColor = config.yoyDownColor || '#dc2626';
    const sparkColor = config.sparkColor || '#2f54eb';
    const labelFontSize = toCssSize(config.labelFontSize, 12);
    const valueFontSize = toCssSize(config.valueFontSize, 26);
    const unitFontSize = toCssSize(config.unitFontSize, 12);
    // valueColor 传渐变字符串时渲染渐变文字（对齐板级 KpiCard 观感）
    const valueStyle: React.CSSProperties = valueColor.includes('gradient')
        ? {
            backgroundImage: valueColor,
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            WebkitTextFillColor: 'transparent',
        }
        : { color: valueColor };
    const containerStyle: React.CSSProperties = {
        position: 'relative',
        borderRadius: 12,
        padding: '15px 16px 11px',
        border: '1px solid rgba(148, 163, 184, 0.35)',
        background: '#ffffff',
        ...style,
        ...(config.cardBgColor ? { background: config.cardBgColor } : {}),
    };

    const cardNode = (
        <div className={['dk-indicator-card', className].filter(Boolean).join(' ')} style={containerStyle}>
            <div
                className="dk-indicator-label"
                style={{ display: 'flex', alignItems: 'center', gap: 7, color: labelColor, fontSize: labelFontSize, letterSpacing: '.5px' }}
            >
                {icon ? <span className="dk-indicator-icon" style={{ display: 'inline-flex', fontSize: 13 }}>{icon}</span> : null}
                <span>{title}</span>
            </div>
            <div className="dk-indicator-value-row" style={{ display: 'flex', alignItems: 'baseline', marginTop: 7 }}>
                <span
                    className="dk-indicator-value"
                    style={{ fontSize: valueFontSize, fontWeight: 700, lineHeight: 1.1, fontVariantNumeric: 'tabular-nums', ...valueStyle }}
                >
                    {displayValue}
                </span>
                {row && unitText ? (
                    <span className="dk-indicator-unit" style={{ fontSize: unitFontSize, fontWeight: 500, color: unitColor, marginLeft: 5 }}>
                        {unitText}
                    </span>
                ) : null}
            </div>
            <div
                className="dk-indicator-foot"
                style={{ marginTop: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, height: 26 }}
            >
                <span style={{ display: 'inline-flex', alignItems: 'baseline', minWidth: 0 }}>
                    {yoy !== null ? (
                        <span
                            className="dk-indicator-yoy"
                            style={{ fontSize: 11, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: yoy >= 0 ? yoyUpColor : yoyDownColor }}
                        >
                            {yoy >= 0 ? '▲' : '▼'} {Number(Math.abs(yoy).toFixed(2))}%
                        </span>
                    ) : null}
                    <span className="dk-indicator-hint" style={{ fontSize: 10, color: unitColor, marginLeft: 6 }}>
                        {config.yoyLabel || '同比'}
                    </span>
                </span>
                {trendValues ? (
                    <Sparkline
                        values={trendValues}
                        color={sparkColor}
                        width={config.sparkWidth ?? 74}
                        height={config.sparkHeight ?? 26}
                    />
                ) : null}
            </div>
            {loadError ? (
                <div
                    className="dk-indicator-error"
                    title={loadError}
                    style={{ marginTop: 4, fontSize: 10, color: '#dc2626', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                >
                    {loadError}
                </div>
            ) : null}
        </div>
    );

    return (
        <>
            <DatasourceEditorShell
                enableMacEditorHotkey={true}
                editingEnabled={editingEnabled}
                isZh={isZh}
                onEdit={openEditor}
                extraMenuItems={extraMenuItems}
                onMenuClick={handleMenuClick}
                sourceKey={sourceDraft.apiRoute || binding.apiRoute}
            >
                {cardNode}
            </DatasourceEditorShell>

            {editingEnabled ? (
                <IndicatorSqlEditor
                    visible={modalVisible}
                    onClose={() => setModalVisible(false)}
                    onSave={handleSaveSource}
                    datasources={datasources}
                    topicOptions={topicOptions}
                    initialSourceDraft={sourceDraft}
                    params={params}
                />
            ) : null}
        </>
    );
}