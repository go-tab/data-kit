import React, { useMemo, useState } from 'react';
import { Button, Modal, Space, Tag } from 'antd';
import { CodeOutlined, CopyOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useDataSourceAppMessage } from '../adapters';

interface SqlParamViewerProps {
    params?: Record<string, any>;
    activeKeys?: string[];
}

const fallbackCopy = async (text: string) => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
};

export const SqlParamViewer: React.FC<SqlParamViewerProps> = ({ params, activeKeys }) => {
    const { t } = useTranslation();
    const message = useDataSourceAppMessage();
    const [jsonVisible, setJsonVisible] = useState(false);
    const jsonText = useMemo(() => JSON.stringify(params ?? {}, null, 2), [params]);
    const activeKeySet = useMemo(() => new Set(activeKeys || []), [activeKeys]);
    const hasActiveFilter = Array.isArray(activeKeys);
    const orderedParams = useMemo(() => {
        if (!params) {
            return [];
        }

        return Object.entries(params)
            .map(([key, value], index) => ({
                index,
                isInactive: hasActiveFilter && !activeKeySet.has(key),
                key,
                value,
            }))
            .sort((left, right) => {
                if (left.isInactive === right.isInactive) {
                    return left.index - right.index;
                }
                return left.isInactive ? 1 : -1;
            });
    }, [activeKeySet, hasActiveFilter, params]);

    const handleCopy = async () => {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(jsonText);
            } else {
                await fallbackCopy(jsonText);
            }
            message.success(t('common.copy'));
        } catch (error) {
            console.error('Failed to copy SQL params:', error);
            message.error(t('common.error'));
        }
    };

    if (!params || Object.keys(params).length === 0) {
        return null;
    }

    return (
        <>
            <div
                style={{
                    fontSize: 12,
                    color: '#666',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    paddingBottom: 4,
                    minWidth: 0,
                }}
            >
                <strong style={{ flexShrink: 0 }}>{t('indicator.sql_params')}:</strong>
                <Space size={4} style={{ flexShrink: 0 }}>
                    <Button size="small" icon={<CodeOutlined />} onClick={() => setJsonVisible(true)}>
                        JSON
                    </Button>
                    <Button size="small" icon={<CopyOutlined />} onClick={handleCopy}>
                        {t('common.copy')}
                    </Button>
                </Space>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        overflowX: 'auto',
                        flexWrap: 'nowrap',
                        minWidth: 0,
                        flex: 1,
                        whiteSpace: 'nowrap',
                    }}
                >
                    {orderedParams.map(({ key, value, isInactive }) => {
                        const activeTextColor = '#166534';

                        return (
                            <Tag
                                key={key}
                                color={isInactive ? 'default' : undefined}
                                style={{
                                    margin: 0,
                                    opacity: isInactive ? 0.5 : 1,
                                    background: isInactive ? '#fafafa' : '#f0fdf4',
                                    borderColor: isInactive ? undefined : '#86efac',
                                    color: isInactive ? undefined : activeTextColor,
                                    borderRadius: 5,
                                }}
                            >
                                {key}:{' '}
                                <span style={{ fontWeight: 'bold', color: isInactive ? '#999' : activeTextColor }}>
                                    {String(value)}
                                </span>
                            </Tag>
                        );
                    })}
                </div>
            </div>

            {jsonVisible ? (
                <Modal
                    title={`${t('indicator.sql_params')} JSON`}
                    open
                    onCancel={() => setJsonVisible(false)}
                    width={720}
                    destroyOnHidden
                    footer={[
                        <Button key="copy" icon={<CopyOutlined />} onClick={handleCopy}>
                            {t('common.copy')}
                        </Button>,
                        <Button key="close" type="primary" onClick={() => setJsonVisible(false)}>
                            {t('common.cancel')}
                        </Button>,
                    ]}
                >
                    <pre
                        style={{
                            margin: 0,
                            padding: 12,
                            background: '#fafafa',
                            border: '1px solid #f0f0f0',
                            borderRadius: 5,
                            fontSize: 12,
                            lineHeight: 1.6,
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                            maxHeight: 420,
                            overflow: 'auto',
                        }}
                    >
                        {jsonText}
                    </pre>
                </Modal>
            ) : null}
        </>
    );
};
