import { CopyOutlined } from '@ant-design/icons';
import { Button, Divider, Space, Tag, Typography } from 'antd';
import React from 'react';
import { copyReferenceText } from './copyReferenceText';

const { Paragraph, Text, Title } = Typography;

export interface ReferenceWikiSection {
    id: string;
    title: string;
    description: string;
    code?: string;
    recommended?: boolean;
    onApply?: () => void;
}

interface ReferenceWikiArticleProps {
    title: string;
    summary: string;
    bullets?: string[];
    sections: ReferenceWikiSection[];
    wikiHref?: string;
    wikiLabel?: string;
    topExtra?: React.ReactNode;
    readOnly?: boolean;
}

const containerStyle: React.CSSProperties = {
    border: '1px solid #d9d9d9',
    borderRadius: 5,
    background: '#fff',
    padding: 16,
};

const codeStyle: React.CSSProperties = {
    margin: 0,
    padding: 12,
    borderRadius: 5,
    background: '#fafafa',
    overflowX: 'auto',
    fontSize: 12,
    lineHeight: 1.6,
    fontFamily: 'Consolas, Monaco, monospace',
};

export const ReferenceWikiArticle: React.FC<ReferenceWikiArticleProps> = ({
    title,
    summary,
    bullets = [],
    sections,
    wikiHref,
    wikiLabel = '打开完整 Wiki',
    topExtra,
    readOnly = false,
}) => (
    <article style={containerStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
            <div style={{ minWidth: 0 }}>
                <Title level={5} style={{ marginTop: 0, marginBottom: 8 }}>
                    {title}
                </Title>
                <Paragraph type="secondary" style={{ marginBottom: bullets.length ? 12 : 0 }}>
                    {summary}
                </Paragraph>
            </div>
            <Space size={8} wrap style={{ justifyContent: 'flex-end' }}>
                {topExtra}
                {wikiHref ? (
                    <Button type="link" size="small" href={wikiHref} target="_blank" rel="noreferrer">
                        {wikiLabel}
                    </Button>
                ) : null}
            </Space>
        </div>

        {bullets.length ? (
            <ul style={{ marginTop: 0, marginBottom: 16, paddingInlineStart: 18 }}>
                {bullets.map((bullet) => (
                    <li key={bullet} style={{ marginBottom: 6 }}>
                        <Text>{bullet}</Text>
                    </li>
                ))}
            </ul>
        ) : null}

        {sections.map((section, index) => (
            <React.Fragment key={section.id}>
                {index > 0 ? <Divider style={{ margin: '16px 0' }} /> : null}
                <section>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', marginBottom: 8 }}>
                        <Space size={8} wrap>
                            <Text strong>{section.title}</Text>
                            {section.recommended ? <Tag color="green">推荐</Tag> : null}
                        </Space>
                        <Space size={4} wrap>
                            {section.onApply ? (
                                <Button type="link" size="small" disabled={readOnly} onClick={section.onApply}>
                                    填入左侧
                                </Button>
                            ) : null}
                            {section.code ? (
                                <Button
                                    type="link"
                                    size="small"
                                    icon={<CopyOutlined />}
                                    onClick={() => void copyReferenceText(section.code || '')}
                                >
                                    复制
                                </Button>
                            ) : null}
                        </Space>
                    </div>
                    <Paragraph type="secondary" style={{ marginBottom: section.code ? 8 : 0 }}>
                        {section.description}
                    </Paragraph>
                    {section.code ? <pre style={codeStyle}>{section.code}</pre> : null}
                </section>
            </React.Fragment>
        ))}
    </article>
);
