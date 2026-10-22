import type { SqlExecutionInfoProps } from './types';
import { Alert } from 'antd';
import React from 'react';
import { useTranslation } from 'react-i18next';

export const SqlExecutionInfo: React.FC<SqlExecutionInfoProps> = ({
    datasourceId,
    executionTime,
    resultCount,
    runError,
    runErrorDetails,
}) => {
    const { t } = useTranslation();

    return (
        <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p>
                <strong>{t('indicator.status')}:</strong> {runError ? t('indicator.failed') : t('indicator.success')}
            </p>
            <p>
                <strong>{t('indicator.rows_returned')}:</strong> {resultCount}
            </p>
            <p>
                <strong>{t('indicator.execution_time')}:</strong> {executionTime} {t('indicator.ms')}
            </p>
            <p>
                <strong>{t('indicator.datasource_id')}:</strong> {datasourceId}
            </p>
            {runErrorDetails ? (
                <Alert
                    type="error"
                    showIcon
                    title={runError || t('indicator.run_failed', { error: t('indicator.unknown_error') })}
                    description={
                        <pre
                            style={{
                                margin: 0,
                                whiteSpace: 'pre-wrap',
                                wordBreak: 'break-word',
                                fontSize: 12,
                                lineHeight: 1.5,
                                maxHeight: 260,
                                overflow: 'auto',
                            }}
                        >
                            {runErrorDetails}
                        </pre>
                    }
                />
            ) : null}
        </div>
    );
};
