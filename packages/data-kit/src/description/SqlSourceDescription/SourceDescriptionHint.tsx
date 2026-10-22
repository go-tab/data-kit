import React from 'react';
import { InfoCircleOutlined } from '@ant-design/icons';
import { Popover, Typography, type PopoverProps } from 'antd';
import { MarkdownPreview } from './MarkdownPreview';

interface SourceDescriptionHintProps {
    description?: string;
    placement?: PopoverProps['placement'];
}

export const SourceDescriptionHint: React.FC<SourceDescriptionHintProps> = ({
    description,
    placement,
}) => {
    const trimmed = description?.trim();
    const resolvedPlacement: NonNullable<PopoverProps['placement']> = placement ?? 'topRight';

    if (!trimmed) {
        return null;
    }

    return (
        <Popover
            trigger="hover"
            placement={resolvedPlacement}
            mouseEnterDelay={0.2}
            overlayStyle={{ maxWidth: 380 }}
            content={
                <div style={{ maxWidth: 340 }}>
                    <Typography.Text
                        style={{
                            display: 'block',
                            marginBottom: 8,
                            color: '#0f172a',
                            fontSize: 12,
                            fontWeight: 700,
                            letterSpacing: '0.04em',
                            textTransform: 'uppercase',
                        }}
                    >
                        说明
                    </Typography.Text>
                    <MarkdownPreview markdown={trimmed} />
                </div>
            }
        >
            <button
                type="button"
                aria-label="查看说明"
                style={{
                    width: 24,
                    height: 24,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: 0,
                    borderRadius: 999,
                    background: 'rgba(15, 23, 42, 0.04)',
                    color: '#64748b',
                    cursor: 'pointer',
                    flexShrink: 0,
                }}
            >
                <InfoCircleOutlined />
            </button>
        </Popover>
    );
};
