import React from 'react';
import { EditOutlined, EyeOutlined } from '@ant-design/icons';
import { Button, Modal, Typography } from 'antd';
import { SqlCodeEditor } from '../../editor/SqlSourceEditor/monaco/SqlCodeEditor';

interface DescriptionFieldProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    readOnly?: boolean;
}

export const DescriptionField: React.FC<DescriptionFieldProps> = ({
    value,
    onChange,
    placeholder = '点击编辑说明',
    readOnly = false,
}) => {
    const [open, setOpen] = React.useState(false);
    const [draft, setDraft] = React.useState(value);

    React.useEffect(() => {
        if (!open) {
            setDraft(value);
        }
    }, [open, value]);

    const displayText = value.trim() || placeholder;

    return (
        <>
            <div className="sql-source-description-field">
                <div className="sql-source-description-field__preview" style={{ minHeight: 88 }}>
                    <Typography.Paragraph
                        ellipsis={{ rows: 4, tooltip: false }}
                        style={{
                            marginBottom: 0,
                            width: '100%',
                            color: value.trim() ? '#1f1f1f' : '#8c8c8c',
                        }}
                    >
                        {displayText}
                    </Typography.Paragraph>
                </div>

                <Button
                    className="sql-source-description-field__edit"
                    icon={readOnly ? <EyeOutlined /> : <EditOutlined />}
                    size="small"
                    onClick={() => setOpen(true)}
                >
                    {readOnly ? '查看' : '编辑'}
                </Button>
            </div>

            <Modal
                title={readOnly ? '查看说明' : '编辑说明'}
                open={open}
                onCancel={() => {
                    setDraft(value);
                    setOpen(false);
                }}
                onOk={
                    readOnly
                        ? undefined
                        : () => {
                              onChange(draft);
                              setOpen(false);
                          }
                }
                footer={readOnly ? null : undefined}
                width={880}
                destroyOnHidden
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <Typography.Text type="secondary">
                        支持 Markdown。这里写的内容会在组件标题区通过悬浮说明展示，不会遮挡主体内容。
                    </Typography.Text>
                    <div style={{ height: 420, minHeight: 420 }}>
                        <SqlCodeEditor
                            active={open}
                            sql={draft}
                            setSql={setDraft}
                            readOnly={readOnly}
                            language="markdown"
                            options={{
                                lineNumbers: 'on',
                                wordWrap: 'on',
                            }}
                        />
                    </div>
                </div>
            </Modal>
        </>
    );
};
