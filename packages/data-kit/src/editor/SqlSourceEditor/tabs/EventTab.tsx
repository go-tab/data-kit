import { Alert, Input, Typography } from 'antd';
import React from 'react';
import type { SqlSourceKind } from '../../../core/sqlSource';
import { SqlSourceThreePaneLayout } from '../ReferenceSidebar';
import { EventReferenceWiki } from '../ReferenceSidebar/EventReferenceWiki';

interface EventTabProps {
    kind?: SqlSourceKind;
    value: string;
    error?: string | null;
    onChange: (value: string) => void;
    onSelectionChange?: (hasSelection: boolean) => void;
    readOnly?: boolean;
}

export const EventTab: React.FC<EventTabProps> = ({
    kind,
    value,
    error,
    onChange,
    onSelectionChange,
    readOnly = false,
}) => {
    const selectedCategory: SqlSourceKind = kind || 'indicator';
    const referenceBody = React.useMemo(
        () => <EventReferenceWiki kind={selectedCategory} onApplyTemplate={onChange} readOnly={readOnly} />,
        [onChange, readOnly, selectedCategory],
    );

    return (
        <div
            style={{
                padding: 16,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                background: '#fff',
                overflow: 'hidden',
                minHeight: 0,
            }}
        >
            {error ? <Alert type="error" showIcon title={error} /> : null}
            <SqlSourceThreePaneLayout
                leftTitle="Event Script"
                leftPane={
                    <div style={{ height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
                        <Typography.Text type="secondary">
                            {
                                'Available fields: `context.phase / context.kind / context.payload / context.params / context.error`'
                            }
                        </Typography.Text>
                        <Typography.Text type="secondary">
                            {
                                'Board API: `board.getParam / board.getParams / board.setParam / board.setParams / board.removeParams`'
                            }
                        </Typography.Text>
                        <Typography.Text type="secondary">
                            {
                                "Example: `if (context.phase === 'click') { board.setParam('qm2_category_height', 420); }`"
                            }
                        </Typography.Text>
                        <Input.TextArea
                            value={value}
                            readOnly={readOnly}
                            onChange={(event) => onChange(event.target.value)}
                            onSelect={(event) => {
                                const target = event.target as HTMLTextAreaElement;
                                onSelectionChange?.(target.selectionStart !== target.selectionEnd);
                            }}
                            onMouseUp={(event) => {
                                const target = event.target as HTMLTextAreaElement;
                                onSelectionChange?.(target.selectionStart !== target.selectionEnd);
                            }}
                            onKeyUp={(event) => {
                                const target = event.target as HTMLTextAreaElement;
                                onSelectionChange?.(target.selectionStart !== target.selectionEnd);
                            }}
                            autoSize={false}
                            spellCheck={false}
                            placeholder="// Write JS event script"
                            style={{
                                flex: 1,
                                minHeight: 0,
                                height: '100%',
                                overflowY: 'auto',
                                resize: 'none',
                                fontFamily: 'Consolas, Monaco, monospace',
                                fontSize: 12,
                            }}
                        />
                    </div>
                }
                readOnly={readOnly}
                referenceBody={referenceBody}
                referenceCards={[]}
                referenceTitle="事件 Wiki"
                selectedCategory={selectedCategory}
            />
        </div>
    );
};
