import React from 'react';
import { Typography } from 'antd';

// Inline markdown is intentionally limited to a few safe patterns so the
// preview stays lightweight and predictable inside config editors.
export const renderInlineMarkdown = (text: string, keyPrefix: string) => {
    const nodes: React.ReactNode[] = [];
    let remaining = text;
    let index = 0;

    while (remaining.length > 0) {
        const match = remaining.match(/(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`)/);
        if (!match || match.index === undefined) {
            nodes.push(<React.Fragment key={`${keyPrefix}-text-${index}`}>{remaining}</React.Fragment>);
            break;
        }

        const start = match.index;
        if (start > 0) {
            nodes.push(
                <React.Fragment key={`${keyPrefix}-text-${index}`}>
                    {remaining.slice(0, start)}
                </React.Fragment>,
            );
            index += 1;
        }

        if (match[2] && match[3]) {
            nodes.push(
                <Typography.Link
                    key={`${keyPrefix}-link-${index}`}
                    href={match[3]}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    {match[2]}
                </Typography.Link>,
            );
        } else if (match[4]) {
            nodes.push(<strong key={`${keyPrefix}-strong-${index}`}>{match[4]}</strong>);
        } else if (match[5]) {
            nodes.push(
                <code
                    key={`${keyPrefix}-code-${index}`}
                    style={{
                        padding: '1px 6px',
                        borderRadius: 5,
                        background: 'rgba(15, 23, 42, 0.08)',
                        fontFamily: 'Consolas, Monaco, monospace',
                        fontSize: '0.92em',
                    }}
                >
                    {match[5]}
                </code>,
            );
        }

        remaining = remaining.slice(start + match[0].length);
        index += 1;
    }

    return nodes;
};
