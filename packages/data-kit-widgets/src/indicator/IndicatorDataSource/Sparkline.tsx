import React from 'react';

/**
 * 迷你趋势线：内联 SVG（平滑曲线 + 渐变面积），不引图表依赖。
 * 观感对齐板级 KpiCard 的 ECharts sparkline：smooth 曲线、线下渐变淡出。
 */
export const Sparkline: React.FC<{
    values: number[];
    color: string;
    width?: number;
    height?: number;
}> = ({ values, color, width = 74, height = 26 }) => {
    const gradientId = `dk-spark-${React.useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min;
    // viewBox 固定 100x26，上下留 2px 边距；全等值时画水平中线
    const points = values.map((value, index) => ({
        x: values.length === 1 ? 50 : (index / (values.length - 1)) * 100,
        y: span === 0 ? 13 : 24 - ((value - min) / span) * 22,
    }));
    // 每段三次贝塞尔：控制点取相邻点水平中点，得到平滑且过数据点的曲线
    let linePath = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
    for (let i = 1; i < points.length; i += 1) {
        const prev = points[i - 1];
        const curr = points[i];
        const midX = ((prev.x + curr.x) / 2).toFixed(2);
        linePath += ` C ${midX} ${prev.y.toFixed(2)}, ${midX} ${curr.y.toFixed(2)}, ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
    }
    const areaPath = `${linePath} L 100 26 L 0 26 Z`;

    return (
        <svg
            width={width}
            height={height}
            viewBox="0 0 100 26"
            preserveAspectRatio="none"
            aria-hidden="true"
            style={{ display: 'block', flex: 'none' }}
        >
            <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={color} stopOpacity="0.4" />
                    <stop offset="100%" stopColor={color} stopOpacity="0" />
                </linearGradient>
            </defs>
            <path d={areaPath} fill={`url(#${gradientId})`} />
            <path
                d={linePath}
                fill="none"
                stroke={color}
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
            />
        </svg>
    );
};