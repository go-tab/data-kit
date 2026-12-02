import type React from 'react';
import type { SqlSnippetBinding, SqlSourceMeta } from '@go-tab/data-kit';

/** 指标卡行集：SQL 返回的任意键值行，字段映射由配置决定 */
export type IndicatorRow = Record<string, unknown>;

export interface IndicatorDataSourceProps {
    binding: SqlSnippetBinding;
    defaultMeta?: SqlSourceMeta;
    defaultSql?: string;
    params: Record<string, any>;
    /**
     * SQL 空行时的兜底行（板传 mock 派生值）。语义：真实行优先、空行回退；
     * rowFilter 配置后未命中不回退 rows[0]，也不回退 fallbackRow（显示空态）。
     */
    fallbackRow?: IndicatorRow;
    /** 板级装饰图标（数据/文案/颜色全走配置，图标保留板级传入） */
    icon?: React.ReactNode;
    /** 板级装饰类名（如 cb-kpi）：容器特效/hover 由板 CSS 负责 */
    className?: string;
    /** 板级容器样式（如 --cb-tone 自定义属性、紧凑 padding）；显式配置键优先于此 */
    style?: React.CSSProperties;
}