import React from 'react';
import { Modal, Table } from 'antd';

interface ResultPreviewModalProps {
    columns: any[];
    isZh: boolean;
    mode: 'table' | 'json' | null;
    onClose: () => void;
    open: boolean;
    orderedJsonData: any[];
    tableData: any[];
}

export const ResultPreviewModal: React.FC<ResultPreviewModalProps> = ({
    columns,
    isZh,
    mode,
    onClose,
    open,
    orderedJsonData,
    tableData,
}) => {
    const title = React.useMemo(() => {
        if (mode === 'table') {
            return isZh ? '放大查看结果表格' : 'Expanded Result Table';
        }
        if (mode === 'json') {
            return isZh ? '放大查看结果 JSON' : 'Expanded Result JSON';
        }
        return '';
    }, [isZh, mode]);

    return (
        <Modal
            open={open}
            title={title}
            onCancel={onClose}
            footer={null}
            width="92vw"
            styles={{
                body: {
                    height: '72vh',
                    minHeight: 480,
                    overflow: 'hidden',
                    paddingBlockStart: 12,
                },
            }}
        >
            {mode === 'table' ? (
                <Table
                    className="sql-editor-results-scroll"
                    dataSource={tableData}
                    columns={columns}
                    size="small"
                    scroll={{ x: 'max-content', y: 'calc(72vh - 96px)' }}
                    pagination={false}
                    rowKey="__sqlRowKey"
                    bordered
                />
            ) : (
                <div
                    style={{
                        height: '100%',
                        overflow: 'auto',
                        border: '1px solid #e5e7eb',
                        borderRadius: 5,
                        background: '#fafcff',
                        padding: 16,
                    }}
                >
                    <pre
                        className="sql-editor-results-json"
                        style={{
                            margin: 0,
                            minHeight: '100%',
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                        }}
                    >
                        {JSON.stringify(orderedJsonData, null, 2)}
                    </pre>
                </div>
            )}
        </Modal>
    );
};
