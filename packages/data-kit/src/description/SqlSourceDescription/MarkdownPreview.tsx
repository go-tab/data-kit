import React from 'react';
import { renderInlineMarkdown } from './markdownPreviewParts/renderInline';
import {
    parseMarkdownBlocks,
    type MarkdownBlock,
} from './markdownPreviewParts/parseBlocks';

interface MarkdownPreviewProps {
    markdown: string;
}

// Markdown previews are used inside data-source editors, so the renderer keeps
// a very small supported subset and delegates parsing/render helpers outward.
export const MarkdownPreview: React.FC<MarkdownPreviewProps> = ({ markdown }) => {
    const blocks = React.useMemo<MarkdownBlock[]>(() => parseMarkdownBlocks(markdown || ''), [markdown]);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, color: '#1f2937', lineHeight: 1.7 }}>
            {blocks.map((block, blockIndex) => {
                if (block.type === 'heading') {
                    const size = Math.max(14, 20 - (block.level - 1) * 2);
                    return (
                        <div key={`heading-${blockIndex}`} style={{ fontSize: size, fontWeight: 700, color: '#0f172a' }}>
                            {renderInlineMarkdown(block.text, `heading-${blockIndex}`)}
                        </div>
                    );
                }

                if (block.type === 'ul') {
                    return (
                        <ul key={`ul-${blockIndex}`} style={{ margin: 0, paddingLeft: 18 }}>
                            {block.items.map((item, itemIndex) => (
                                <li key={`ul-${blockIndex}-${itemIndex}`}>
                                    {renderInlineMarkdown(item, `ul-${blockIndex}-${itemIndex}`)}
                                </li>
                            ))}
                        </ul>
                    );
                }

                if (block.type === 'ol') {
                    return (
                        <ol key={`ol-${blockIndex}`} style={{ margin: 0, paddingLeft: 18 }}>
                            {block.items.map((item, itemIndex) => (
                                <li key={`ol-${blockIndex}-${itemIndex}`}>
                                    {renderInlineMarkdown(item, `ol-${blockIndex}-${itemIndex}`)}
                                </li>
                            ))}
                        </ol>
                    );
                }

                if (block.type === 'code') {
                    return (
                        <pre
                            key={`code-${blockIndex}`}
                            style={{
                                margin: 0,
                                padding: '10px 12px',
                                borderRadius: 5,
                                background: '#0f172a',
                                color: '#dbeafe',
                                fontSize: 12,
                                overflowX: 'auto',
                            }}
                        >
                            <code>{block.code}</code>
                        </pre>
                    );
                }

                return (
                    <div key={`paragraph-${blockIndex}`} style={{ color: '#475569' }}>
                        {block.lines.map((line, lineIndex) => (
                            <React.Fragment key={`paragraph-${blockIndex}-${lineIndex}`}>
                                {lineIndex > 0 ? <br /> : null}
                                {renderInlineMarkdown(line, `paragraph-${blockIndex}-${lineIndex}`)}
                            </React.Fragment>
                        ))}
                    </div>
                );
            })}
        </div>
    );
};
