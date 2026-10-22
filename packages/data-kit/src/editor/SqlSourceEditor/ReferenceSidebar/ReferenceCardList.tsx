import { CopyOutlined } from '@ant-design/icons';
import { Button, Card, Space, Tag, Typography } from 'antd';
import React from 'react';
import { copyReferenceText } from './copyReferenceText';
import type { SqlSourceReferenceCardItem } from './types';

interface ReferenceCardListProps {
    cards: SqlSourceReferenceCardItem[];
    readOnly?: boolean;
}

export const ReferenceCardList: React.FC<ReferenceCardListProps> = ({ cards, readOnly = false }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {cards.map((card) => {
            const copyText = card.copyText || card.code;
            return (
                <Card
                    key={card.id}
                    size="small"
                    title={card.title}
                    extra={
                        <Space size={4}>
                            {card.recommended ? <Tag color="green">推荐</Tag> : null}
                            {card.onApply ? (
                                <Button type="link" size="small" disabled={readOnly} onClick={card.onApply}>
                                    填入
                                </Button>
                            ) : null}
                            {copyText ? (
                                <Button type="link" size="small" icon={<CopyOutlined />} onClick={() => void copyReferenceText(copyText)}>
                                    复制
                                </Button>
                            ) : null}
                        </Space>
                    }
                >
                    <Typography.Paragraph type="secondary" style={{ marginBottom: card.code ? 8 : 0, fontSize: 13 }}>
                        {card.description}
                    </Typography.Paragraph>
                    {card.code ? (
                        <div
                            style={{
                                background: '#f5f5f5',
                                padding: 8,
                                borderRadius: 4,
                                overflowX: 'auto',
                                maxHeight: 220,
                                overflowY: 'auto',
                            }}
                        >
                            <pre style={{ margin: 0, fontSize: 12, fontFamily: 'Consolas, monospace' }}>{card.code}</pre>
                        </div>
                    ) : null}
                </Card>
            );
        })}
    </div>
);
